import { PhotoDocument, PhotoLayer } from '@shared/types/photo';
import { parseHexColor } from './photoMatrixUtils';

export interface FboTarget {
  fbo: WebGLFramebuffer;
  tex: WebGLTexture;
  width: number;
  height: number;
}

export interface PhotoHistogramData {
  r: number[];
  g: number[];
  b: number[];
  luma: number[];
}

export function compileShader(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('WebGL2 shader creation failed');
  gl.shaderSource(shader, src);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader) || 'Unknown shader compile error';
    gl.deleteShader(shader);
    throw new Error(log);
  }
  return shader;
}

export function createProgram(
  gl: WebGL2RenderingContext,
  vsSrc: string,
  fsSrc: string
): WebGLProgram {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  const prog = gl.createProgram();
  if (!prog) throw new Error('WebGL2 program creation failed');
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(prog) || 'Unknown link error';
    gl.deleteProgram(prog);
    throw new Error(log);
  }
  return prog;
}

export function createFbo(gl: WebGL2RenderingContext, width: number, height: number): FboTarget {
  const tex = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  const fbo = gl.createFramebuffer()!;
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.bindTexture(gl.TEXTURE_2D, null);
  return { fbo, tex, width, height };
}

export function makeQuadVao(
  gl: WebGL2RenderingContext,
  verts: Float32Array
): WebGLVertexArrayObject {
  const vao = gl.createVertexArray()!;
  const vbo = gl.createBuffer()!;
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);
  return vao;
}

export function getEffectiveLayersBottomUp(layers: PhotoLayer[]): PhotoLayer[] {
  const map = new Map(layers.map((l) => [l.id, l]));
  const isVisible = (l: PhotoLayer): boolean => {
    if (!l.visible) return false;
    let cur = l.parentId ? map.get(l.parentId) : undefined;
    while (cur) {
      if (!cur.visible) return false;
      cur = cur.parentId ? map.get(cur.parentId) : undefined;
    }
    return true;
  };
  return [...layers].reverse().filter((l) => l.kind !== 'group' && isVisible(l));
}

export function getDocBackgroundRgba(doc: PhotoDocument): [number, number, number, number] {
  if (doc.background === 'white') return [1, 1, 1, 1];
  if (doc.background === 'black') return [0, 0, 0, 1];
  if (doc.background === 'custom' && doc.backgroundColor) {
    return parseHexColor(doc.backgroundColor);
  }
  return [0, 0, 0, 0];
}

export function computeHistogramFromRgba(px: Uint8Array): PhotoHistogramData {
  const bins = 64;
  const r = new Array<number>(bins).fill(0);
  const g = new Array<number>(bins).fill(0);
  const b = new Array<number>(bins).fill(0);
  const luma = new Array<number>(bins).fill(0);
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < 8) continue;
    const rv = px[i];
    const gv = px[i + 1];
    const bv = px[i + 2];
    const lv = Math.round(0.299 * rv + 0.587 * gv + 0.114 * bv);
    r[rv >> 2]++;
    g[gv >> 2]++;
    b[bv >> 2]++;
    luma[lv >> 2]++;
  }
  const maxVal = Math.max(1, ...r, ...g, ...b, ...luma);
  return {
    r: r.map((v) => v / maxVal),
    g: g.map((v) => v / maxVal),
    b: b.map((v) => v / maxVal),
    luma: luma.map((v) => v / maxVal),
  };
}
