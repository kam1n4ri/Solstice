import { PhotoAdjustmentParams, PhotoDocument, PhotoLayerTransform } from '@shared/types/photo';
import {
  ADJUST_FRAG,
  BLEND_MODE_INDEX,
  BLUR_FRAG,
  COMPOSITE_FRAG,
  FULLSCREEN_VERT,
  LAYER_VERT,
  PRESENT_FRAG,
} from './photoShaders';
import { buildCombinedCurvesRgba } from './photoCurvesLut';
import {
  buildNdcToDocMatrix,
  buildTileToNdcMatrix,
  parseHexColor,
  PhotoCamera,
} from './photoMatrixUtils';
import { PhotoGpuTileCache } from './PhotoGpuTiles';
import { computeDynamicLayerKey, rasterizeDynamicLayer } from './photoDynamicRaster';
import { hasActiveEffects } from '../state/photoLayerOps';
import { getEffectiveGpuAdjustments } from '../state/photoEffectOps';
import {
  computeHistogramFromRgba,
  createFbo,
  createProgram,
  FboTarget,
  getDocBackgroundRgba,
  getEffectiveLayersBottomUp,
  makeQuadVao,
  PhotoHistogramData,
} from './photoGpuHelpers';

export type { PhotoHistogramData };

/**
 * WebGL2 viewport-windowed GPU compositor.
 * Renders full-resolution tiled assets directly at display pixel density with zero downscaled blur.
 */
export class PhotoGpuRenderer {
  public readonly gl: WebGL2RenderingContext;
  public readonly tiles: PhotoGpuTileCache;

  private compositeProg: WebGLProgram;
  private adjustProg: WebGLProgram;
  private blurProg: WebGLProgram;
  private presentProg: WebGLProgram;
  private fullVao: WebGLVertexArrayObject;
  private unitVao: WebGLVertexArrayObject;
  private curvesTex: WebGLTexture;
  private dummyTex: WebGLTexture;
  private fboA: FboTarget | null = null;
  private fboB: FboTarget | null = null;
  private layerFboA: FboTarget | null = null;
  private layerFboB: FboTarget | null = null;
  private lastNearest = false;
  public fontTick = 0;
  public hiddenLayerId: string | null = null;

  constructor(canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: false,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    if (!gl) throw new Error('WebGL2 is unavailable on this system');
    this.gl = gl;
    this.tiles = new PhotoGpuTileCache(gl);

    this.compositeProg = createProgram(gl, LAYER_VERT, COMPOSITE_FRAG);
    this.adjustProg = createProgram(gl, FULLSCREEN_VERT, ADJUST_FRAG);
    this.blurProg = createProgram(gl, FULLSCREEN_VERT, BLUR_FRAG);
    this.presentProg = createProgram(gl, FULLSCREEN_VERT, PRESENT_FRAG);
    this.fullVao = makeQuadVao(gl, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]));
    this.unitVao = makeQuadVao(gl, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]));

    this.curvesTex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.curvesTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    this.dummyTex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.dummyTex);
    gl.texImage2D(
      gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE,
      new Uint8Array([255, 255, 255, 255])
    );
    gl.bindTexture(gl.TEXTURE_2D, null);
  }

  private ensureFbos(width: number, height: number): [FboTarget, FboTarget] {
    const w = Math.max(1, Math.round(width));
    const h = Math.max(1, Math.round(height));
    if (this.fboA && this.fboB && this.fboA.width === w && this.fboA.height === h) {
      return [this.fboA, this.fboB];
    }
    this.disposeFbos();
    this.fboA = createFbo(this.gl, w, h);
    this.fboB = createFbo(this.gl, w, h);
    return [this.fboA, this.fboB];
  }

  private ensureLayerFbos(width: number, height: number): [FboTarget, FboTarget] {
    const w = Math.max(1, Math.round(width));
    const h = Math.max(1, Math.round(height));
    if (this.layerFboA && this.layerFboB && this.layerFboA.width === w && this.layerFboA.height === h) {
      return [this.layerFboA, this.layerFboB];
    }
    const gl = this.gl;
    if (this.layerFboA) {
      gl.deleteFramebuffer(this.layerFboA.fbo);
      gl.deleteTexture(this.layerFboA.tex);
    }
    if (this.layerFboB) {
      gl.deleteFramebuffer(this.layerFboB.fbo);
      gl.deleteTexture(this.layerFboB.tex);
    }
    this.layerFboA = createFbo(gl, w, h);
    this.layerFboB = createFbo(gl, w, h);
    return [this.layerFboA, this.layerFboB];
  }

  private disposeFbos(): void {
    const gl = this.gl;
    for (const fbo of [this.fboA, this.fboB, this.layerFboA, this.layerFboB]) {
      if (fbo) {
        gl.deleteFramebuffer(fbo.fbo);
        gl.deleteTexture(fbo.tex);
      }
    }
    this.fboA = null;
    this.fboB = null;
    this.layerFboA = null;
    this.layerFboB = null;
  }

  private runAdjustmentPass(
    srcFbo: FboTarget,
    dstFbo: FboTarget,
    adj: PhotoAdjustmentParams,
    opacity: number,
    targetW: number,
    targetH: number,
    viewCssW: number,
    cam: PhotoCamera,
    ndcToDoc: Float32Array
  ): [FboTarget, FboTarget] {
    const gl = this.gl;
    let read = srcFbo;
    let write = dstFbo;
    const swap = () => {
      const tmp = read;
      read = write;
      write = tmp;
    };

    const lut = buildCombinedCurvesRgba(adj.curves);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.curvesTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, lut);

    gl.bindFramebuffer(gl.FRAMEBUFFER, write.fbo);
    gl.useProgram(this.adjustProg);
    gl.bindVertexArray(this.fullVao);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, read.tex);
    gl.uniform1i(gl.getUniformLocation(this.adjustProg, 'u_dst'), 0);
    gl.uniform1i(gl.getUniformLocation(this.adjustProg, 'u_curvesLut'), 2);
    gl.uniform2f(gl.getUniformLocation(this.adjustProg, 'u_texelSize'), 1 / targetW, 1 / targetH);
    gl.uniformMatrix3fv(gl.getUniformLocation(this.adjustProg, 'u_ndcToDoc'), false, ndcToDoc);
    gl.uniform1f(gl.getUniformLocation(this.adjustProg, 'u_opacity'), opacity);
    gl.uniform1f(gl.getUniformLocation(this.adjustProg, 'u_exposure'), adj.exposure);
    gl.uniform1f(gl.getUniformLocation(this.adjustProg, 'u_brightness'), adj.brightness);
    gl.uniform1f(gl.getUniformLocation(this.adjustProg, 'u_contrast'), adj.contrast);
    gl.uniform1f(gl.getUniformLocation(this.adjustProg, 'u_highlights'), adj.highlights);
    gl.uniform1f(gl.getUniformLocation(this.adjustProg, 'u_shadows'), adj.shadows);
    gl.uniform3f(gl.getUniformLocation(this.adjustProg, 'u_levels'), adj.levelsBlack / 255, adj.levelsGamma, adj.levelsWhite / 255);
    gl.uniform1f(gl.getUniformLocation(this.adjustProg, 'u_temperature'), adj.temperature);
    gl.uniform1f(gl.getUniformLocation(this.adjustProg, 'u_tint'), adj.tint);
    gl.uniform1f(gl.getUniformLocation(this.adjustProg, 'u_vibrance'), adj.vibrance);
    gl.uniform1f(gl.getUniformLocation(this.adjustProg, 'u_saturation'), adj.saturation);
    gl.uniform1f(gl.getUniformLocation(this.adjustProg, 'u_hue'), adj.hue);
    gl.uniform1i(gl.getUniformLocation(this.adjustProg, 'u_bw'), adj.blackAndWhite ? 1 : 0);
    gl.uniform1f(gl.getUniformLocation(this.adjustProg, 'u_sharpen'), adj.sharpen);
    gl.uniform1f(gl.getUniformLocation(this.adjustProg, 'u_vignette'), adj.vignette);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    swap();

    if (adj.blur > 0.1) {
      const scaledRadius = adj.blur * (targetW / Math.max(1, viewCssW)) * cam.zoom;
      for (const dir of [[1 / targetW, 0], [0, 1 / targetH]] as const) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, write.fbo);
        gl.useProgram(this.blurProg);
        gl.bindVertexArray(this.fullVao);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, read.tex);
        gl.uniform1i(gl.getUniformLocation(this.blurProg, 'u_dst'), 0);
        gl.uniform2f(gl.getUniformLocation(this.blurProg, 'u_dir'), dir[0], dir[1]);
        gl.uniform1f(gl.getUniformLocation(this.blurProg, 'u_radius'), scaledRadius);
        gl.uniform1f(gl.getUniformLocation(this.blurProg, 'u_opacity'), opacity);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        swap();
      }
    }

    return [read, write];
  }

  private compositePipeline(
    doc: PhotoDocument,
    cam: PhotoCamera,
    viewCssW: number,
    viewCssH: number,
    targetW: number,
    targetH: number
  ): FboTarget {
    const gl = this.gl;
    let [readFbo, writeFbo] = this.ensureFbos(targetW, targetH);
    const swap = () => {
      const tmp = readFbo;
      readFbo = writeFbo;
      writeFbo = tmp;
    };

    const nearest = cam.zoom >= 3.99;
    if (nearest !== this.lastNearest) {
      this.tiles.setSamplingMode(nearest);
      this.lastNearest = nearest;
    }

    const bg = getDocBackgroundRgba(doc);
    gl.viewport(0, 0, targetW, targetH);
    gl.bindFramebuffer(gl.FRAMEBUFFER, readFbo.fbo);
    gl.clearColor(bg[0], bg[1], bg[2], bg[3]);
    gl.clear(gl.COLOR_BUFFER_BIT);

    const ndcToDoc = buildNdcToDocMatrix(cam, viewCssW, viewCssH, doc.width, doc.height);
    const stack = getEffectiveLayersBottomUp(doc.layers);

    for (const layer of stack) {
      if (this.hiddenLayerId && layer.id === this.hiddenLayerId) continue;
      if (
        layer.kind === 'image' ||
        layer.kind === 'solid' ||
        layer.kind === 'text' ||
        layer.kind === 'shape' ||
        layer.kind === 'gradient'
      ) {
        const mask = layer.mask && layer.mask.enabled ? layer.mask : null;
        const maskTex = mask?.shape === 'painted' ? this.tiles.getMaskTexture(mask.assetId) : null;
        const maskMode = !mask
          ? 0
          : mask.shape === 'painted'
            ? maskTex
              ? 5
              : 0
            : mask.shape === 'full'
              ? 1
              : mask.shape === 'rect'
                ? 2
                : mask.shape === 'ellipse'
                  ? 3
                  : 4;
        const effectiveLayerAdj = getEffectiveGpuAdjustments(layer);
        const hasLayerAdj = Boolean(effectiveLayerAdj);

        // If this layer has its own per-layer adjustments, isolate it into layerFbo first so ONLY this layer is adjusted
        let activeRead = readFbo;
        let activeWrite = writeFbo;
        const swapActive = () => {
          const tmp = activeRead;
          activeRead = activeWrite;
          activeWrite = tmp;
        };

        if (hasLayerAdj) {
          const [lA, lB] = this.ensureLayerFbos(targetW, targetH);
          activeRead = lA;
          activeWrite = lB;
          gl.bindFramebuffer(gl.FRAMEBUFFER, activeRead.fbo);
          gl.clearColor(0, 0, 0, 0);
          gl.clear(gl.COLOR_BUFFER_BIT);
        }

        const drawQuadOn = (
          rFbo: FboTarget,
          wFbo: FboTarget,
          srcTex: WebGLTexture,
          isSolid: boolean,
          isPremultiplied: boolean,
          solidRgba: [number, number, number, number],
          mat: Float32Array,
          opacityVal: number,
          blendVal: number,
          applyMask: boolean
        ) => {
          gl.bindFramebuffer(gl.READ_FRAMEBUFFER, rFbo.fbo);
          gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, wFbo.fbo);
          gl.blitFramebuffer(0, 0, targetW, targetH, 0, 0, targetW, targetH, gl.COLOR_BUFFER_BIT, gl.NEAREST);
          gl.bindFramebuffer(gl.FRAMEBUFFER, wFbo.fbo);

          gl.useProgram(this.compositeProg);
          gl.bindVertexArray(this.unitVao);
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, srcTex);
          gl.uniform1i(gl.getUniformLocation(this.compositeProg, 'u_src'), 0);
          gl.activeTexture(gl.TEXTURE1);
          gl.bindTexture(gl.TEXTURE_2D, rFbo.tex);
          gl.uniform1i(gl.getUniformLocation(this.compositeProg, 'u_dst'), 1);
          gl.activeTexture(gl.TEXTURE3);
          gl.bindTexture(gl.TEXTURE_2D, maskTex || this.dummyTex);
          gl.uniform1i(gl.getUniformLocation(this.compositeProg, 'u_maskTex'), 3);

          gl.uniformMatrix3fv(gl.getUniformLocation(this.compositeProg, 'u_matrix'), false, mat);
          gl.uniformMatrix3fv(gl.getUniformLocation(this.compositeProg, 'u_ndcToDoc'), false, ndcToDoc);
          gl.uniform1i(gl.getUniformLocation(this.compositeProg, 'u_isSolid'), isSolid ? 1 : 0);
          gl.uniform1i(gl.getUniformLocation(this.compositeProg, 'u_isPremultiplied'), isPremultiplied ? 1 : 0);
          gl.uniform4fv(gl.getUniformLocation(this.compositeProg, 'u_solidColor'), solidRgba);
          gl.uniform1f(gl.getUniformLocation(this.compositeProg, 'u_opacity'), opacityVal);
          gl.uniform1i(gl.getUniformLocation(this.compositeProg, 'u_blendMode'), blendVal);
          gl.uniform1i(gl.getUniformLocation(this.compositeProg, 'u_maskMode'), applyMask ? maskMode : 0);
          gl.uniform1i(gl.getUniformLocation(this.compositeProg, 'u_maskInvert'), mask?.inverted ? 1 : 0);
          gl.uniform4f(gl.getUniformLocation(this.compositeProg, 'u_maskRect'), mask?.x ?? 0, mask?.y ?? 0, mask?.width ?? 1, mask?.height ?? 1);
          gl.uniform1f(gl.getUniformLocation(this.compositeProg, 'u_maskFeather'), mask?.feather ?? 0);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        };

        const drawQuad = (
          srcTex: WebGLTexture,
          isSolid: boolean,
          solidRgba: [number, number, number, number],
          mat: Float32Array,
          opacityOverride?: number,
          blendOverride?: number
        ) => {
          drawQuadOn(
            activeRead,
            activeWrite,
            srcTex,
            isSolid,
            !isSolid,
            solidRgba,
            mat,
            hasLayerAdj ? (opacityOverride ?? 1) : (opacityOverride ?? layer.opacity / 100),
            hasLayerAdj ? (blendOverride ?? 0) : (blendOverride ?? (BLEND_MODE_INDEX[layer.blendMode] ?? 0)),
            !hasLayerAdj
          );
          swapActive();
        };

        const usesDynamicRaster =
          layer.kind === 'text' ||
          layer.kind === 'shape' ||
          layer.kind === 'gradient' ||
          (layer.kind === 'solid' && hasActiveEffects(layer));

        if (usesDynamicRaster) {
          const key = computeDynamicLayerKey(layer, this.fontTick);
          let dyn = this.tiles.getDynamic(layer.id);
          if (!dyn || dyn.key !== key) {
            const maxTex = Math.min(4096, (gl.getParameter(gl.MAX_TEXTURE_SIZE) as number) || 4096);
            const raster = rasterizeDynamicLayer(layer, maxTex);
            if (raster) {
              dyn = this.tiles.setDynamic(
                layer.id,
                key,
                raster.canvas,
                raster.padDocX,
                raster.padDocY,
                raster.thumbnailUrl
              );
            }
          }
          if (dyn) {
            const paddedTransform: PhotoLayerTransform = {
              ...layer.transform,
              x: layer.transform.x - dyn.padDocX,
              y: layer.transform.y - dyn.padDocY,
              width: layer.transform.width + dyn.padDocX * 2,
              height: layer.transform.height + dyn.padDocY * 2,
            };
            const mat = buildTileToNdcMatrix(paddedTransform, 0, 0, 1, 1, 1, 1, cam, viewCssW, viewCssH);
            drawQuad(dyn.texture, false, [1, 1, 1, 1], mat);
          }
        } else if (layer.kind === 'solid') {
          const mat = buildTileToNdcMatrix(layer.transform, 0, 0, 1, 1, 1, 1, cam, viewCssW, viewCssH);
          drawQuad(this.dummyTex, true, parseHexColor(layer.fillColor || '#ffffff'), mat);
        } else if (layer.assetId) {
          const entry = this.tiles.get(layer.assetId);
          if (!entry) continue;
          // Support Drop Shadow / Outer Glow / Stroke fx on image layers
          const fx = layer.effects;
          if (fx?.outerGlow?.enabled) {
            const pad = fx.outerGlow.blur;
            const glowT: PhotoLayerTransform = {
              ...layer.transform,
              x: layer.transform.x - pad * 0.45,
              y: layer.transform.y - pad * 0.45,
              width: layer.transform.width + pad * 0.9,
              height: layer.transform.height + pad * 0.9,
            };
            const gCol = parseHexColor(fx.outerGlow.color);
            const mat = buildTileToNdcMatrix(glowT, 0, 0, 1, 1, 1, 1, cam, viewCssW, viewCssH);
            drawQuad(this.dummyTex, true, [gCol[0], gCol[1], gCol[2], 1], mat, (fx.outerGlow.opacity / 100) * 0.45, 2);
          }
          if (fx?.dropShadow?.enabled) {
            const shT: PhotoLayerTransform = {
              ...layer.transform,
              x: layer.transform.x + fx.dropShadow.offsetX,
              y: layer.transform.y + fx.dropShadow.offsetY,
            };
            const sCol = parseHexColor(fx.dropShadow.color);
            const mat = buildTileToNdcMatrix(shT, 0, 0, 1, 1, 1, 1, cam, viewCssW, viewCssH);
            drawQuad(this.dummyTex, true, [sCol[0], sCol[1], sCol[2], 1], mat, (fx.dropShadow.opacity / 100) * 0.65, 0);
          }
          if (fx?.stroke?.enabled && fx.stroke.width > 0) {
            const sw = fx.stroke.width;
            const stT: PhotoLayerTransform = {
              ...layer.transform,
              x: layer.transform.x - sw,
              y: layer.transform.y - sw,
              width: layer.transform.width + sw * 2,
              height: layer.transform.height + sw * 2,
            };
            const stCol = parseHexColor(fx.stroke.color);
            const mat = buildTileToNdcMatrix(stT, 0, 0, 1, 1, 1, 1, cam, viewCssW, viewCssH);
            drawQuad(this.dummyTex, true, [stCol[0], stCol[1], stCol[2], 1], mat, fx.stroke.opacity / 100, 0);
          }
          for (const tile of entry.tiles) {
            const mat = buildTileToNdcMatrix(
              layer.transform, tile.x, tile.y, tile.width, tile.height,
              entry.width, entry.height, cam, viewCssW, viewCssH
            );
            drawQuad(tile.texture, false, [1, 1, 1, 1], mat);
          }
        }

        if (hasLayerAdj && effectiveLayerAdj) {
          const [adjustedLayerFbo] = this.runAdjustmentPass(
            activeRead,
            activeWrite,
            effectiveLayerAdj,
            1,
            targetW,
            targetH,
            viewCssW,
            cam,
            ndcToDoc
          );
          const fullFboMat = new Float32Array([2, 0, 0, 0, 2, 0, -1, -1, 1]);
          drawQuadOn(
            readFbo,
            writeFbo,
            adjustedLayerFbo.tex,
            false,
            false,
            [1, 1, 1, 1],
            fullFboMat,
            layer.opacity / 100,
            BLEND_MODE_INDEX[layer.blendMode] ?? 0,
            true
          );
          swap();
        } else {
          readFbo = activeRead;
          writeFbo = activeWrite;
        }
      } else if (layer.kind === 'adjustment') {
        const effectiveGlobalAdj = getEffectiveGpuAdjustments(layer);
        if (effectiveGlobalAdj) {
          [readFbo, writeFbo] = this.runAdjustmentPass(
            readFbo,
            writeFbo,
            effectiveGlobalAdj,
            layer.opacity / 100,
            targetW,
            targetH,
            viewCssW,
            cam,
            ndcToDoc
          );
        }
      }
    }
    return readFbo;
  }

  public renderViewport(doc: PhotoDocument, cam: PhotoCamera, viewCssW: number, viewCssH: number): void {
    const gl = this.gl;
    const targetW = gl.canvas.width;
    const targetH = gl.canvas.height;
    if (targetW < 1 || targetH < 1) return;

    const finalFbo = this.compositePipeline(doc, cam, viewCssW, viewCssH, targetW, targetH);
    const ndcToDoc = buildNdcToDocMatrix(cam, viewCssW, viewCssH, doc.width, doc.height);
    const bg = getDocBackgroundRgba(doc);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, targetW, targetH);
    gl.useProgram(this.presentProg);
    gl.bindVertexArray(this.fullVao);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, finalFbo.tex);
    gl.uniform1i(gl.getUniformLocation(this.presentProg, 'u_comp'), 0);
    gl.uniformMatrix3fv(gl.getUniformLocation(this.presentProg, 'u_ndcToDoc'), false, ndcToDoc);
    gl.uniform2f(gl.getUniformLocation(this.presentProg, 'u_docSize'), doc.width, doc.height);
    gl.uniform1f(gl.getUniformLocation(this.presentProg, 'u_zoom'), cam.zoom);
    gl.uniform4fv(gl.getUniformLocation(this.presentProg, 'u_canvasBg'), bg);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  public renderFullResolutionRgba(doc: PhotoDocument): Uint8Array {
    const prevHidden = this.hiddenLayerId;
    this.hiddenLayerId = null;
    try {
      const gl = this.gl;
      const W = Math.max(1, Math.round(doc.width));
      const H = Math.max(1, Math.round(doc.height));
      const maxTile = Math.min(2048, (gl.getParameter(gl.MAX_TEXTURE_SIZE) as number) || 2048);
      const out = new Uint8Array(W * H * 4);

      for (let ty = 0; ty < H; ty += maxTile) {
        const th = Math.min(maxTile, H - ty);
        for (let tx = 0; tx < W; tx += maxTile) {
          const tw = Math.min(maxTile, W - tx);
          const fbo = this.compositePipeline(doc, { panX: -tx, panY: -ty, zoom: 1 }, tw, th, tw, th);
          const chunk = new Uint8Array(tw * th * 4);
          gl.bindFramebuffer(gl.FRAMEBUFFER, fbo.fbo);
          gl.readPixels(0, 0, tw, th, gl.RGBA, gl.UNSIGNED_BYTE, chunk);
          gl.bindFramebuffer(gl.FRAMEBUFFER, null);
          for (let row = 0; row < th; row++) {
            out.set(chunk.subarray((th - 1 - row) * tw * 4, (th - row) * tw * 4), ((ty + row) * W + tx) * 4);
          }
        }
      }
      return out;
    } finally {
      this.hiddenLayerId = prevHidden;
    }
  }

  public renderPreviewJpegBase64(doc: PhotoDocument, maxDim = 480): string {
    const scale = Math.min(1, maxDim / Math.max(1, doc.width, doc.height));
    const w = Math.max(1, Math.round(doc.width * scale));
    const h = Math.max(1, Math.round(doc.height * scale));
    const fbo = this.compositePipeline(doc, { panX: 0, panY: 0, zoom: scale }, w, h, w, h);
    const px = new Uint8Array(w * h * 4);
    this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, fbo.fbo);
    this.gl.readPixels(0, 0, w, h, this.gl.RGBA, this.gl.UNSIGNED_BYTE, px);
    this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, null);

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';
    const imgData = ctx.createImageData(w, h);
    for (let y = 0; y < h; y++) {
      imgData.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
    }
    ctx.putImageData(imgData, 0, 0);
    return canvas.toDataURL('image/jpeg', 0.85);
  }

  public computeHistogram(doc: PhotoDocument): PhotoHistogramData {
    const w = 160;
    const h = Math.max(1, Math.round((doc.height / Math.max(1, doc.width)) * w));
    const fbo = this.compositePipeline(doc, { panX: 0, panY: 0, zoom: w / Math.max(1, doc.width) }, w, h, w, h);
    const px = new Uint8Array(w * h * 4);
    this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, fbo.fbo);
    this.gl.readPixels(0, 0, w, h, this.gl.RGBA, this.gl.UNSIGNED_BYTE, px);
    this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, null);
    return computeHistogramFromRgba(px);
  }

  /** Renders a top-down RGBA snapshot of the current composite for Magic Wand flood-fill. */
  public readCompositeRgba(
    doc: PhotoDocument,
    maxDim = 1024
  ): { rgba: Uint8Array; width: number; height: number } {
    const scale = Math.min(1, maxDim / Math.max(1, doc.width, doc.height));
    const w = Math.max(1, Math.round(doc.width * scale));
    const h = Math.max(1, Math.round(doc.height * scale));
    const fbo = this.compositePipeline(doc, { panX: 0, panY: 0, zoom: scale }, w, h, w, h);
    const glFlipped = new Uint8Array(w * h * 4);
    this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, fbo.fbo);
    this.gl.readPixels(0, 0, w, h, this.gl.RGBA, this.gl.UNSIGNED_BYTE, glFlipped);
    this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, null);
    const out = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++) {
      out.set(glFlipped.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
    }
    return { rgba: out, width: w, height: h };
  }

  public samplePixel(cssX: number, cssY: number): [number, number, number] | null {
    const gl = this.gl;
    const canvas = gl.canvas as HTMLCanvasElement;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const pxX = Math.floor((cssX / rect.width) * canvas.width);
    const pxY = Math.floor((1 - cssY / rect.height) * canvas.height);
    if (pxX < 0 || pxY < 0 || pxX >= canvas.width || pxY >= canvas.height) return null;
    const out = new Uint8Array(4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.readPixels(pxX, pxY, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, out);
    return [out[0], out[1], out[2]];
  }

  public dispose(): void {
    this.disposeFbos();
    this.tiles.disposeAll();
    this.gl.deleteTexture(this.curvesTex);
    this.gl.deleteTexture(this.dummyTex);
    this.gl.deleteProgram(this.compositeProg);
    this.gl.deleteProgram(this.adjustProg);
    this.gl.deleteProgram(this.blurProg);
    this.gl.deleteProgram(this.presentProg);
  }
}
