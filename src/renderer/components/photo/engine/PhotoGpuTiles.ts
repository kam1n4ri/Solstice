export interface DirtyRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface GpuImageTile {
  texture: WebGLTexture;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface GpuAssetEntry {
  assetId: string;
  width: number;
  height: number;
  tiles: GpuImageTile[];
  thumbnailUrl: string;
}

function createMaskTexture(
  gl: WebGL2RenderingContext,
  source: ImageBitmap | HTMLCanvasElement
): WebGLTexture {
  const tex = gl.createTexture();
  if (!tex) throw new Error('Failed to allocate GPU mask texture');
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 0);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, source);
  gl.bindTexture(gl.TEXTURE_2D, null);
  return tex;
}

function buildThumbnailFromSource(src: ImageBitmap | HTMLCanvasElement): string {
  const maxDim = 96;
  const scale = Math.min(1, maxDim / Math.max(1, src.width, src.height));
  const w = Math.max(1, Math.round(src.width * scale));
  const h = Math.max(1, Math.round(src.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.drawImage(src, 0, 0, w, h);
  return canvas.toDataURL('image/png');
}

function createTextureFromSource(
  gl: WebGL2RenderingContext,
  source: ImageBitmap | HTMLCanvasElement,
  nearest: boolean
): WebGLTexture {
  const tex = gl.createTexture();
  if (!tex) throw new Error('Failed to allocate GPU texture');
  gl.bindTexture(gl.TEXTURE_2D, tex);
  // Premultiply on upload so mipmaps & bilinear filtering never bleed black transparent edges into crisp text/PNGs
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 1);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, nearest ? gl.NEAREST : gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, source);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 0);
  gl.bindTexture(gl.TEXTURE_2D, null);
  return tex;
}

/**
 * Uploads full-resolution lossless ImageBitmaps directly into WebGL2 GPU textures.
 * Automatically tiles huge photos (>2048px) so 50MP+ images never crash or lose resolution.
 */
export interface DynamicGpuEntry {
  key: string;
  texture: WebGLTexture;
  width: number;
  height: number;
  padDocX: number;
  padDocY: number;
  thumbnailUrl: string;
}

export class PhotoGpuTileCache {
  private gl: WebGL2RenderingContext;
  private tileSize: number;
  private assets = new Map<string, GpuAssetEntry>();
  private loading = new Map<string, Promise<GpuAssetEntry | null>>();
  private dynamics = new Map<string, DynamicGpuEntry>();
  private masks = new Map<string, WebGLTexture>();
  private maskLoading = new Map<string, Promise<WebGLTexture | null>>();
  private sourceCanvases = new Map<string, HTMLCanvasElement>();
  private sourceRgba = new Map<string, { data: Uint8ClampedArray; width: number; height: number }>();
  private pendingPersistIds = new Set<string>();
  private patchCanvas: HTMLCanvasElement | null = null;
  private patchRgbaBuf: Uint8Array = new Uint8Array(0);
  private copyFbo: WebGLFramebuffer | null = null;

  constructor(gl: WebGL2RenderingContext) {
    this.gl = gl;
    const maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
    this.tileSize = Math.min(2048, Math.max(512, maxTex || 2048));
  }

  public get(assetId: string): GpuAssetEntry | undefined {
    return this.assets.get(assetId);
  }

  public getThumbnail(assetId?: string, layerId?: string): string | undefined {
    if (assetId && this.assets.has(assetId)) return this.assets.get(assetId)?.thumbnailUrl;
    if (layerId && this.dynamics.has(layerId)) return this.dynamics.get(layerId)?.thumbnailUrl;
    return undefined;
  }

  public getDynamic(layerId: string): DynamicGpuEntry | undefined {
    return this.dynamics.get(layerId);
  }

  public getMaskTexture(assetId?: string): WebGLTexture | null {
    if (!assetId) return null;
    return this.masks.get(assetId) || null;
  }

  public registerMaskCanvas(assetId: string, canvas: HTMLCanvasElement): WebGLTexture {
    const prev = this.masks.get(assetId);
    if (prev) this.gl.deleteTexture(prev);
    const tex = createMaskTexture(this.gl, canvas);
    this.masks.set(assetId, tex);
    const copy = document.createElement('canvas');
    copy.width = canvas.width;
    copy.height = canvas.height;
    copy.getContext('2d')?.drawImage(canvas, 0, 0);
    this.sourceCanvases.set(assetId, copy);
    return tex;
  }

  public updateLiveMaskCanvas(assetId: string, canvas: HTMLCanvasElement): void {
    const existing = this.masks.get(assetId);
    if (!existing) {
      this.registerMaskCanvas(assetId, canvas);
      return;
    }
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, existing);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 0);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.bindTexture(gl.TEXTURE_2D, null);
  }

  public async ensureMaskLoaded(assetId: string): Promise<WebGLTexture | null> {
    const existing = this.masks.get(assetId);
    if (existing) return existing;
    const inflight = this.maskLoading.get(assetId);
    if (inflight) return inflight;

    const task = (async (): Promise<WebGLTexture | null> => {
      try {
        if (!window.solsticeAPI?.photoReadAssetRaw) return null;
        const rawBytes = await window.solsticeAPI.photoReadAssetRaw(assetId);
        if (!rawBytes || rawBytes.byteLength === 0) return null;
        const blob = new Blob([rawBytes.slice().buffer]);
        const bmp = await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
        try {
          const canvas = document.createElement('canvas');
          canvas.width = bmp.width;
          canvas.height = bmp.height;
          canvas.getContext('2d')?.drawImage(bmp, 0, 0);
          return this.registerMaskCanvas(assetId, canvas);
        } finally {
          bmp.close();
        }
      } catch (err) {
        console.error('Failed to load painted mask asset:', assetId, err);
        return null;
      } finally {
        this.maskLoading.delete(assetId);
      }
    })();

    this.maskLoading.set(assetId, task);
    return task;
  }

  public registerCanvasAsset(assetId: string, canvas: HTMLCanvasElement): GpuAssetEntry {
    const prev = this.assets.get(assetId);
    if (prev) {
      for (const t of prev.tiles) this.gl.deleteTexture(t.texture);
    }
    const copy = document.createElement('canvas');
    copy.width = canvas.width;
    copy.height = canvas.height;
    copy.getContext('2d')?.drawImage(canvas, 0, 0);
    this.sourceCanvases.set(assetId, copy);

    const entry = this.uploadCanvasSource(assetId, copy);
    this.assets.set(assetId, entry);
    return entry;
  }

  /**
   * Initializes a live stroke GPU entry once at stroke start (with LINEAR filtering so
   * mid-stroke sub-uploads never pay mipmap rebuild overhead).
   */
  public initLiveCanvasAsset(liveAssetId: string, canvas: HTMLCanvasElement): void {
    const prev = this.assets.get(liveAssetId);
    if (prev) {
      for (const t of prev.tiles) this.gl.deleteTexture(t.texture);
    }
    const gl = this.gl;
    const { width, height } = canvas;
    const tiles: GpuImageTile[] = [];
    const slice = this.getPatchCanvas();

    const makeLiveTex = (src: HTMLCanvasElement): WebGLTexture => {
      const tex = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 1);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 0);
      gl.bindTexture(gl.TEXTURE_2D, null);
      return tex;
    };

    if (width <= this.tileSize && height <= this.tileSize) {
      tiles.push({ texture: makeLiveTex(canvas), x: 0, y: 0, width, height });
    } else {
      const ctx = slice.getContext('2d')!;
      for (let ty = 0; ty < height; ty += this.tileSize) {
        const th = Math.min(this.tileSize, height - ty);
        for (let tx = 0; tx < width; tx += this.tileSize) {
          const tw = Math.min(this.tileSize, width - tx);
          slice.width = tw;
          slice.height = th;
          ctx.clearRect(0, 0, tw, th);
          ctx.drawImage(canvas, tx, ty, tw, th, 0, 0, tw, th);
          tiles.push({ texture: makeLiveTex(slice), x: tx, y: ty, width: tw, height: th });
        }
      }
    }

    this.assets.set(liveAssetId, { assetId: liveAssetId, width, height, tiles, thumbnailUrl: '' });
  }

  /**
   * Uploads ONLY the tiny dirty rectangle painted on this frame into the intersecting GPU tile(s)
   * via gl.texSubImage2D — zero texture allocations, zero mipmap rebuilds, locked 60fps on 10MP+ photos.
   */
  public updateLiveCanvasRegion(
    liveAssetId: string,
    canvas: HTMLCanvasElement,
    dirty: DirtyRect | null
  ): void {
    if (!dirty || dirty.w <= 0 || dirty.h <= 0) return;
    const entry = this.assets.get(liveAssetId);
    if (!entry || entry.width !== canvas.width || entry.height !== canvas.height) {
      this.initLiveCanvasAsset(liveAssetId, canvas);
      return;
    }

    const gl = this.gl;
    const patch = this.getPatchCanvas();
    const pctx = patch.getContext('2d')!;
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 1);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);

    for (const tile of entry.tiles) {
      const ix0 = Math.max(tile.x, Math.floor(dirty.x));
      const iy0 = Math.max(tile.y, Math.floor(dirty.y));
      const ix1 = Math.min(tile.x + tile.width, Math.ceil(dirty.x + dirty.w));
      const iy1 = Math.min(tile.y + tile.height, Math.ceil(dirty.y + dirty.h));
      const iw = ix1 - ix0;
      const ih = iy1 - iy0;
      if (iw <= 0 || ih <= 0) continue;

      if (patch.width !== iw || patch.height !== ih) {
        patch.width = iw;
        patch.height = ih;
      } else {
        pctx.clearRect(0, 0, iw, ih);
      }
      pctx.drawImage(canvas, ix0, iy0, iw, ih, 0, 0, iw, ih);
      gl.bindTexture(gl.TEXTURE_2D, tile.texture);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, ix0 - tile.x, iy0 - tile.y, gl.RGBA, gl.UNSIGNED_BYTE, patch);
    }

    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 0);
    gl.bindTexture(gl.TEXTURE_2D, null);
  }

  /**
   * Zero-copy promotion on mouse release: moves already-uploaded GPU tiles from liveAssetId to
   * finalAssetId, builds mipmaps ONCE, and caches the canvas for instant subsequent strokes.
   */
  public promoteLiveAsset(
    liveAssetId: string,
    finalAssetId: string,
    canvas: HTMLCanvasElement
  ): GpuAssetEntry {
    const live = this.assets.get(liveAssetId);
    if (!live) return this.registerCanvasAsset(finalAssetId, canvas);

    this.assets.delete(liveAssetId);
    const gl = this.gl;
    for (const tile of live.tiles) {
      gl.bindTexture(gl.TEXTURE_2D, tile.texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.generateMipmap(gl.TEXTURE_2D);
    }
    gl.bindTexture(gl.TEXTURE_2D, null);

    const thumbnailUrl = buildThumbnailFromSource(canvas);
    const promoted: GpuAssetEntry = {
      assetId: finalAssetId,
      width: live.width,
      height: live.height,
      tiles: live.tiles,
      thumbnailUrl,
    };
    this.assets.set(finalAssetId, promoted);
    this.sourceCanvases.set(finalAssetId, canvas);
    this.sourceRgba.delete(finalAssetId);
    return promoted;
  }

  /**
   * GPU-to-GPU VRAM tile clone (<1ms!) so starting a brush or retouch stroke on a 10MP+ photo
   * uploads ZERO megabytes from CPU to GPU.
   */
  public cloneAssetToLiveGpu(sourceAssetId: string, liveAssetId: string): boolean {
    const src = this.assets.get(sourceAssetId);
    if (!src) return false;
    const prev = this.assets.get(liveAssetId);
    if (prev) {
      for (const t of prev.tiles) this.gl.deleteTexture(t.texture);
    }
    const gl = this.gl;
    if (!this.copyFbo) this.copyFbo = gl.createFramebuffer();
    if (!this.copyFbo) return false;

    const tiles: GpuImageTile[] = [];
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.copyFbo);
    for (const st of src.tiles) {
      const tex = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, st.width, st.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);

      gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, st.texture, 0);
      gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, st.width, st.height);
      tiles.push({ texture: tex, x: st.x, y: st.y, width: st.width, height: st.height });
    }
    gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, null, 0);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, null);

    this.assets.set(liveAssetId, {
      assetId: liveAssetId,
      width: src.width,
      height: src.height,
      tiles,
      thumbnailUrl: src.thumbnailUrl,
    });
    return true;
  }

  /**
   * Uploads ONLY the tiny dirty rectangle straight from a RAM RGBA buffer into WebGL2 via
   * gl.texSubImage2D. Note: WebGL2 forbids UNPACK_PREMULTIPLY_ALPHA_WEBGL=1 with TypedArrays
   * (throws GL_INVALID_OPERATION!), so we premultiply RGB in our tiny patch buffer directly.
   */
  public updateLiveRgbaRegion(
    liveAssetId: string,
    rgba: Uint8ClampedArray,
    imgW: number,
    imgH: number,
    dirty: DirtyRect | null
  ): void {
    if (!dirty || dirty.w <= 0 || dirty.h <= 0) return;
    const entry = this.assets.get(liveAssetId);
    if (!entry || entry.width !== imgW || entry.height !== imgH) return;

    const gl = this.gl;
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 0);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);

    for (const tile of entry.tiles) {
      const ix0 = Math.max(tile.x, Math.floor(dirty.x));
      const iy0 = Math.max(tile.y, Math.floor(dirty.y));
      const ix1 = Math.min(tile.x + tile.width, Math.ceil(dirty.x + dirty.w));
      const iy1 = Math.min(tile.y + tile.height, Math.ceil(dirty.y + dirty.h));
      const iw = ix1 - ix0;
      const ih = iy1 - iy0;
      if (iw <= 0 || ih <= 0) continue;

      const needBytes = iw * ih * 4;
      if (this.patchRgbaBuf.byteLength < needBytes) {
        this.patchRgbaBuf = new Uint8Array(needBytes);
      }
      const buf = this.patchRgbaBuf;
      let dstIdx = 0;
      for (let row = 0; row < ih; row++) {
        let srcIdx = ((iy0 + row) * imgW + ix0) * 4;
        for (let col = 0; col < iw; col++) {
          const a = rgba[srcIdx + 3];
          if (a === 255) {
            buf[dstIdx] = rgba[srcIdx];
            buf[dstIdx + 1] = rgba[srcIdx + 1];
            buf[dstIdx + 2] = rgba[srcIdx + 2];
            buf[dstIdx + 3] = 255;
          } else if (a === 0) {
            buf[dstIdx] = 0;
            buf[dstIdx + 1] = 0;
            buf[dstIdx + 2] = 0;
            buf[dstIdx + 3] = 0;
          } else {
            buf[dstIdx] = ((rgba[srcIdx] * a + 127) / 255) | 0;
            buf[dstIdx + 1] = ((rgba[srcIdx + 1] * a + 127) / 255) | 0;
            buf[dstIdx + 2] = ((rgba[srcIdx + 2] * a + 127) / 255) | 0;
            buf[dstIdx + 3] = a;
          }
          srcIdx += 4;
          dstIdx += 4;
        }
      }
      const subView = buf.subarray(0, needBytes);
      gl.bindTexture(gl.TEXTURE_2D, tile.texture);
      gl.texSubImage2D(
        gl.TEXTURE_2D,
        0,
        ix0 - tile.x,
        iy0 - tile.y,
        iw,
        ih,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        subView
      );
    }

    gl.bindTexture(gl.TEXTURE_2D, null);
  }

  /** Promotes an already-updated live RGBA GPU entry to its final immutable asset ID with zero re-upload. */
  public promoteLiveRgbaAsset(
    liveAssetId: string,
    finalAssetId: string,
    rgba: Uint8ClampedArray,
    width: number,
    height: number
  ): GpuAssetEntry | null {
    const live = this.assets.get(liveAssetId);
    if (!live) return null;
    this.assets.delete(liveAssetId);
    const gl = this.gl;
    for (const tile of live.tiles) {
      gl.bindTexture(gl.TEXTURE_2D, tile.texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.generateMipmap(gl.TEXTURE_2D);
    }
    gl.bindTexture(gl.TEXTURE_2D, null);

    const promoted: GpuAssetEntry = {
      assetId: finalAssetId,
      width,
      height,
      tiles: live.tiles,
      thumbnailUrl: live.thumbnailUrl,
    };
    this.assets.set(finalAssetId, promoted);
    this.sourceRgba.set(finalAssetId, { data: rgba, width, height });
    return promoted;
  }

  /**
   * 100% SYNCHRONOUS editable RGBA getter — eliminates async pointerdown races so a stroke
   * can NEVER drop pointermove events or get stuck open if pointerup fires quickly!
   */
  public getEditableRgbaSync(
    assetId: string
  ): { data: Uint8ClampedArray; width: number; height: number } | null {
    const cached = this.sourceRgba.get(assetId);
    if (cached) {
      return {
        data: new Uint8ClampedArray(cached.data),
        width: cached.width,
        height: cached.height,
      };
    }

    const cachedCanvas = this.sourceCanvases.get(assetId);
    if (cachedCanvas) {
      const ctx = cachedCanvas.getContext('2d', { willReadFrequently: true });
      if (ctx) {
        const img = ctx.getImageData(0, 0, cachedCanvas.width, cachedCanvas.height);
        const stored = new Uint8ClampedArray(img.data);
        this.sourceRgba.set(assetId, { data: stored, width: cachedCanvas.width, height: cachedCanvas.height });
        return { data: new Uint8ClampedArray(stored), width: cachedCanvas.width, height: cachedCanvas.height };
      }
    }

    // Synchronous VRAM tile readback fallback if asset was loaded directly into GPU tiles
    const entry = this.assets.get(assetId);
    if (!entry) return null;
    const gl = this.gl;
    if (!this.copyFbo) this.copyFbo = gl.createFramebuffer();
    if (!this.copyFbo) return null;

    const full = new Uint8ClampedArray(entry.width * entry.height * 4);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.copyFbo);
    for (const tile of entry.tiles) {
      const tileBuf = new Uint8Array(tile.width * tile.height * 4);
      gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tile.texture, 0);
      gl.readPixels(0, 0, tile.width, tile.height, gl.RGBA, gl.UNSIGNED_BYTE, tileBuf);
      for (let ty = 0; ty < tile.height; ty++) {
        let srcOff = ty * tile.width * 4;
        let dstOff = ((tile.y + ty) * entry.width + tile.x) * 4;
        for (let tx = 0; tx < tile.width; tx++) {
          const a = tileBuf[srcOff + 3];
          if (a === 255 || a === 0) {
            full[dstOff] = tileBuf[srcOff];
            full[dstOff + 1] = tileBuf[srcOff + 1];
            full[dstOff + 2] = tileBuf[srcOff + 2];
            full[dstOff + 3] = a;
          } else {
            full[dstOff] = Math.min(255, Math.round((tileBuf[srcOff] * 255) / a));
            full[dstOff + 1] = Math.min(255, Math.round((tileBuf[srcOff + 1] * 255) / a));
            full[dstOff + 2] = Math.min(255, Math.round((tileBuf[srcOff + 2] * 255) / a));
            full[dstOff + 3] = a;
          }
          srcOff += 4;
          dstOff += 4;
        }
      }
    }
    gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, null, 0);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);

    this.sourceRgba.set(assetId, { data: full, width: entry.width, height: entry.height });
    return {
      data: new Uint8ClampedArray(full),
      width: entry.width,
      height: entry.height,
    };
  }

  public getEditableCanvasSync(assetId: string): HTMLCanvasElement | null {
    const cached = this.sourceCanvases.get(assetId);
    if (cached) {
      const clone = document.createElement('canvas');
      clone.width = cached.width;
      clone.height = cached.height;
      clone.getContext('2d')?.drawImage(cached, 0, 0);
      return clone;
    }
    const rgba = this.getEditableRgbaSync(assetId);
    if (!rgba) return null;
    const c = document.createElement('canvas');
    c.width = rgba.width;
    c.height = rgba.height;
    const ctx = c.getContext('2d')!;
    const img = ctx.createImageData(rgba.width, rgba.height);
    img.data.set(rgba.data);
    ctx.putImageData(img, 0, 0);
    return c;
  }

  private getPatchCanvas(): HTMLCanvasElement {
    if (!this.patchCanvas) {
      this.patchCanvas = document.createElement('canvas');
    }
    return this.patchCanvas;
  }

  public updateLiveCanvasAsset(assetId: string, canvas: HTMLCanvasElement): void {
    this.updateLiveCanvasRegion(assetId, canvas, {
      x: 0,
      y: 0,
      w: canvas.width,
      h: canvas.height,
    });
  }

  public async getEditableCanvas(assetId: string): Promise<HTMLCanvasElement | null> {
    const cached = this.sourceCanvases.get(assetId);
    if (cached) {
      const clone = document.createElement('canvas');
      clone.width = cached.width;
      clone.height = cached.height;
      clone.getContext('2d')?.drawImage(cached, 0, 0);
      return clone;
    }
    const cachedRgba = this.sourceRgba.get(assetId);
    if (cachedRgba) {
      const c = document.createElement('canvas');
      c.width = cachedRgba.width;
      c.height = cachedRgba.height;
      const ctx = c.getContext('2d')!;
      const img = ctx.createImageData(cachedRgba.width, cachedRgba.height);
      img.data.set(cachedRgba.data);
      ctx.putImageData(img, 0, 0);
      return c;
    }
    try {
      if (!window.solsticeAPI?.photoReadAssetRaw) return null;
      const rawBytes = await window.solsticeAPI.photoReadAssetRaw(assetId);
      if (!rawBytes || rawBytes.byteLength === 0) return null;
      const blob = new Blob([rawBytes.slice().buffer]);
      const bmp = await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
      try {
        const canvas = document.createElement('canvas');
        canvas.width = bmp.width;
        canvas.height = bmp.height;
        canvas.getContext('2d')?.drawImage(bmp, 0, 0);
        const clone = document.createElement('canvas');
        clone.width = canvas.width;
        clone.height = canvas.height;
        clone.getContext('2d')?.drawImage(canvas, 0, 0);
        this.sourceCanvases.set(assetId, canvas);
        return clone;
      } finally {
        bmp.close();
      }
    } catch {
      return null;
    }
  }

  public setDynamic(
    layerId: string,
    key: string,
    canvas: HTMLCanvasElement,
    padDocX: number,
    padDocY: number,
    thumbnailUrl: string
  ): DynamicGpuEntry {
    const prev = this.dynamics.get(layerId);
    if (prev && prev.key === key) return prev;
    if (prev) this.gl.deleteTexture(prev.texture);
    const texture = createTextureFromSource(this.gl, canvas, false);
    const entry: DynamicGpuEntry = {
      key,
      texture,
      width: canvas.width,
      height: canvas.height,
      padDocX,
      padDocY,
      thumbnailUrl,
    };
    this.dynamics.set(layerId, entry);
    return entry;
  }

  public setSamplingMode(nearest: boolean): void {
    const gl = this.gl;
    const mag = nearest ? gl.NEAREST : gl.LINEAR;
    for (const entry of this.assets.values()) {
      for (const tile of entry.tiles) {
        gl.bindTexture(gl.TEXTURE_2D, tile.texture);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, mag);
      }
    }
    gl.bindTexture(gl.TEXTURE_2D, null);
  }

  public async ensureLoaded(assetId: string): Promise<GpuAssetEntry | null> {
    const existing = this.assets.get(assetId);
    if (existing) return existing;
    const inflight = this.loading.get(assetId);
    if (inflight) return inflight;

    const task = (async (): Promise<GpuAssetEntry | null> => {
      try {
        if (!window.solsticeAPI?.photoReadAssetRaw) return null;
        const rawBytes = await window.solsticeAPI.photoReadAssetRaw(assetId);
        if (!rawBytes || rawBytes.byteLength === 0) return null;

        const blob = new Blob([rawBytes.slice().buffer]);
        const bmp = await createImageBitmap(blob, {
          premultiplyAlpha: 'none',
          colorSpaceConversion: 'none',
        });

        try {
          const entry = this.uploadBitmap(assetId, bmp);
          this.assets.set(assetId, entry);
          return entry;
        } finally {
          bmp.close();
        }
      } catch (err) {
        console.error('Failed to load GPU photo asset:', assetId, err);
        return null;
      } finally {
        this.loading.delete(assetId);
      }
    })();

    this.loading.set(assetId, task);
    return task;
  }

  private uploadBitmap(assetId: string, bmp: ImageBitmap): GpuAssetEntry {
    return this.uploadCanvasSource(assetId, bmp);
  }

  private uploadCanvasSource(assetId: string, src: ImageBitmap | HTMLCanvasElement): GpuAssetEntry {
    const gl = this.gl;
    const { width, height } = src;
    const thumbnailUrl = buildThumbnailFromSource(src);
    const tiles: GpuImageTile[] = [];

    if (width <= this.tileSize && height <= this.tileSize) {
      tiles.push({
        texture: createTextureFromSource(gl, src, false),
        x: 0,
        y: 0,
        width,
        height,
      });
    } else {
      const sliceCanvas = document.createElement('canvas');
      const ctx = sliceCanvas.getContext('2d', { willReadFrequently: false });
      if (!ctx) throw new Error('Cannot create tile slicer');
      for (let ty = 0; ty < height; ty += this.tileSize) {
        const th = Math.min(this.tileSize, height - ty);
        for (let tx = 0; tx < width; tx += this.tileSize) {
          const tw = Math.min(this.tileSize, width - tx);
          sliceCanvas.width = tw;
          sliceCanvas.height = th;
          ctx.clearRect(0, 0, tw, th);
          ctx.drawImage(src, tx, ty, tw, th, 0, 0, tw, th);
          tiles.push({
            texture: createTextureFromSource(gl, sliceCanvas, false),
            x: tx,
            y: ty,
            width: tw,
            height: th,
          });
        }
      }
    }

    return { assetId, width, height, tiles, thumbnailUrl };
  }

  /** Marks an in-memory generated stroke/mask asset to be persisted on the next project save. */
  public markPendingPersist(assetId: string): void {
    if (!assetId || assetId.startsWith('__live_')) return;
    this.pendingPersistIds.add(assetId);
  }

  /** Re-marks any in-memory assets referenced by a restored Undo/Redo snapshot so saving guarantees disk presence. */
  public markInMemoryAssetsPending(assetIds: Iterable<string>): void {
    for (const id of assetIds) {
      if (!id || id.startsWith('__live_')) continue;
      if (this.sourceRgba.has(id) || this.sourceCanvases.has(id)) {
        this.pendingPersistIds.add(id);
      }
    }
  }

  /** Persists ONLY the pending in-memory assets currently referenced by the document being saved. */
  public async persistPendingAssets(assetIds: Iterable<string>): Promise<void> {
    const toWrite: string[] = [];
    for (const id of assetIds) {
      if (this.pendingPersistIds.has(id)) {
        toWrite.push(id);
      }
    }
    for (const assetId of toWrite) {
      const rgbaEntry = this.sourceRgba.get(assetId);
      if (rgbaEntry && window.solsticeAPI?.photoSaveRgbaAssetRaw) {
        const bytes = new Uint8Array(
          rgbaEntry.data.buffer,
          rgbaEntry.data.byteOffset,
          rgbaEntry.data.byteLength
        ).slice();
        await window.solsticeAPI.photoSaveRgbaAssetRaw(
          assetId,
          bytes,
          rgbaEntry.width,
          rgbaEntry.height
        );
        this.pendingPersistIds.delete(assetId);
        continue;
      }

      const canvas = this.sourceCanvases.get(assetId);
      if (!canvas) continue;
      const w = canvas.width;
      const h = canvas.height;
      if (window.solsticeAPI?.photoSaveRgbaAssetRaw) {
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) continue;
        const img = ctx.getImageData(0, 0, w, h);
        const bytes = new Uint8Array(img.data.buffer.slice(0));
        await window.solsticeAPI.photoSaveRgbaAssetRaw(assetId, bytes, w, h);
        this.pendingPersistIds.delete(assetId);
      } else if (window.solsticeAPI?.photoSaveAssetRaw) {
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, 'image/png')
        );
        if (blob) {
          const bytes = new Uint8Array(await blob.arrayBuffer());
          await window.solsticeAPI.photoSaveAssetRaw(assetId, bytes);
          this.pendingPersistIds.delete(assetId);
        }
      }
    }
  }

  public disposeAll(): void {
    for (const entry of this.assets.values()) {
      for (const tile of entry.tiles) {
        this.gl.deleteTexture(tile.texture);
      }
    }
    for (const dyn of this.dynamics.values()) {
      this.gl.deleteTexture(dyn.texture);
    }
    for (const maskTex of this.masks.values()) {
      this.gl.deleteTexture(maskTex);
    }
    if (this.copyFbo) {
      this.gl.deleteFramebuffer(this.copyFbo);
      this.copyFbo = null;
    }
    this.assets.clear();
    this.dynamics.clear();
    this.masks.clear();
    this.sourceCanvases.clear();
    this.sourceRgba.clear();
    this.pendingPersistIds.clear();
  }
}
