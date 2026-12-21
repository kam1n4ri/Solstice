import { PhotoBlendMode } from '@shared/types/photo';

export const BLEND_MODE_INDEX: Record<PhotoBlendMode, number> = {
  normal: 0,
  multiply: 1,
  screen: 2,
  overlay: 3,
  'soft-light': 4,
  'hard-light': 5,
  darken: 6,
  lighten: 7,
  'color-dodge': 8,
  'color-burn': 9,
  'linear-dodge': 10,
  difference: 11,
  exclusion: 12,
  hue: 13,
  saturation: 14,
  color: 15,
  luminosity: 16,
};

export const FULLSCREEN_VERT = `#version 300 es
precision highp float;
layout(location = 0) in vec2 a_pos;
out vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

export const LAYER_VERT = `#version 300 es
precision highp float;
layout(location = 0) in vec2 a_pos; // 0..1 unit quad
uniform mat3 u_matrix; // maps 0..1 quad -> NDC (-1..1)
out vec2 v_uv;
out vec2 v_ndc;
void main() {
  v_uv = a_pos;
  vec3 p = u_matrix * vec3(a_pos, 1.0);
  v_ndc = p.xy;
  gl_Position = vec4(p.xy, 0.0, 1.0);
}
`;

export const COMPOSITE_FRAG = `#version 300 es
precision highp float;
in vec2 v_uv;
in vec2 v_ndc;
uniform sampler2D u_src;
uniform sampler2D u_dst;
uniform sampler2D u_maskTex;
uniform int u_isSolid;
uniform int u_isPremultiplied;
uniform vec4 u_solidColor;
uniform float u_opacity;
uniform int u_blendMode;
// Mask uniforms in document normalized space (0..1)
uniform mat3 u_ndcToDoc;
uniform int u_maskMode; // 0=none, 1=full, 2=rect, 3=ellipse, 4=linear-gradient, 5=painted texture
uniform int u_maskInvert;
uniform vec4 u_maskRect; // x, y, w, h
uniform float u_maskFeather;

out vec4 outColor;

float lum(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
float sat(vec3 c) { return max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b)); }

vec3 clipColor(vec3 c) {
  float l = lum(c);
  float n = min(c.r, min(c.g, c.b));
  float x = max(c.r, max(c.g, c.b));
  if (n < 0.0) c = l + ((c - l) * l) / max(1e-5, l - n);
  if (x > 1.0) c = l + ((c - l) * (1.0 - l)) / max(1e-5, x - l);
  return clamp(c, 0.0, 1.0);
}

vec3 setLum(vec3 c, float l) { return clipColor(c + (l - lum(c))); }

vec3 setSat(vec3 c, float s) {
  float cmin = min(c.r, min(c.g, c.b));
  float cmax = max(c.r, max(c.g, c.b));
  if (cmax - cmin < 1e-5) return vec3(0.0);
  return ((c - cmin) * s) / (cmax - cmin);
}

vec3 blendRgb(vec3 b, vec3 s, int mode) {
  if (mode == 1) return b * s; // multiply
  if (mode == 2) return 1.0 - (1.0 - b) * (1.0 - s); // screen
  if (mode == 3) return mix(2.0 * b * s, 1.0 - 2.0 * (1.0 - b) * (1.0 - s), step(0.5, b)); // overlay
  if (mode == 4) { // soft-light
    return mix(
      b - (1.0 - 2.0 * s) * b * (1.0 - b),
      b + (2.0 * s - 1.0) * (sqrt(max(b, vec3(0.0))) - b),
      step(0.5, s)
    );
  }
  if (mode == 5) return mix(2.0 * b * s, 1.0 - 2.0 * (1.0 - b) * (1.0 - s), step(0.5, s)); // hard-light
  if (mode == 6) return min(b, s); // darken
  if (mode == 7) return max(b, s); // lighten
  if (mode == 8) return clamp(b / max(1.0 - s, vec3(0.001)), 0.0, 1.0); // color-dodge
  if (mode == 9) return clamp(1.0 - (1.0 - b) / max(s, vec3(0.001)), 0.0, 1.0); // color-burn
  if (mode == 10) return min(b + s, vec3(1.0)); // linear-dodge
  if (mode == 11) return abs(b - s); // difference
  if (mode == 12) return b + s - 2.0 * b * s; // exclusion
  if (mode == 13) return setLum(setSat(s, sat(b)), lum(b)); // hue
  if (mode == 14) return setLum(setSat(b, sat(s)), lum(b)); // saturation
  if (mode == 15) return setLum(s, lum(b)); // color
  if (mode == 16) return setLum(b, lum(s)); // luminosity
  return s;
}

float evalMask(vec2 docUv) {
  if (u_maskMode == 0) return 1.0;
  float m = 1.0;
  float f = max(0.002, u_maskFeather * 0.005);
  if (u_maskMode == 1) {
    m = 1.0;
  } else if (u_maskMode == 2) {
    vec2 center = u_maskRect.xy + u_maskRect.zw * 0.5;
    vec2 halfSize = max(vec2(0.001), u_maskRect.zw * 0.5);
    vec2 d = abs(docUv - center) - halfSize;
    float dist = max(d.x, d.y);
    m = 1.0 - smoothstep(-f, f, dist);
  } else if (u_maskMode == 3) {
    vec2 center = u_maskRect.xy + u_maskRect.zw * 0.5;
    vec2 rad = max(vec2(0.001), u_maskRect.zw * 0.5);
    float dist = length((docUv - center) / rad) - 1.0;
    m = 1.0 - smoothstep(-f * 2.0, f * 2.0, dist);
  } else if (u_maskMode == 4) {
    float x0 = u_maskRect.x;
    float x1 = max(x0 + 0.005, u_maskRect.x + u_maskRect.z);
    m = smoothstep(x0, x1, docUv.x);
  } else if (u_maskMode == 5) {
    m = texture(u_maskTex, clamp(docUv, 0.0, 1.0)).r;
  }
  return u_maskInvert == 1 ? (1.0 - m) : m;
}

void main() {
  vec4 rawSrc = u_isSolid == 1 ? u_solidColor : texture(u_src, v_uv);
  vec3 srcRgb = (u_isSolid == 1 || u_isPremultiplied == 0)
    ? rawSrc.rgb
    : (rawSrc.a > 0.0001 ? clamp(rawSrc.rgb / rawSrc.a, 0.0, 1.0) : vec3(0.0));
  vec2 dstUv = v_ndc * 0.5 + 0.5;
  vec4 dst = texture(u_dst, dstUv);

  vec3 docP = u_ndcToDoc * vec3(v_ndc, 1.0);
  float maskAlpha = evalMask(docP.xy);

  float sa = clamp(rawSrc.a * u_opacity * maskAlpha, 0.0, 1.0);
  if (sa <= 0.0001) {
    outColor = dst;
    return;
  }
  vec3 blended = blendRgb(dst.rgb, srcRgb, u_blendMode);
  // Porter-Duff source-over with separable blend formula
  float outA = sa + dst.a * (1.0 - sa);
  vec3 outRgb = (sa * (1.0 - dst.a) * srcRgb + sa * dst.a * blended + dst.a * (1.0 - sa) * dst.rgb) / max(outA, 1e-5);
  outColor = vec4(clamp(outRgb, 0.0, 1.0), clamp(outA, 0.0, 1.0));
}
`;

export const ADJUST_FRAG = `#version 300 es
precision highp float;
in vec2 v_uv;
uniform sampler2D u_dst;
uniform sampler2D u_curvesLut;
uniform vec2 u_texelSize;
uniform mat3 u_ndcToDoc;

uniform float u_opacity;
uniform float u_exposure;
uniform float u_brightness;
uniform float u_contrast;
uniform float u_highlights;
uniform float u_shadows;
uniform vec3 u_levels; // black (0..1), gamma, white (0..1)
uniform float u_temperature;
uniform float u_tint;
uniform float u_vibrance;
uniform float u_saturation;
uniform float u_hue;
uniform int u_bw;
uniform float u_sharpen;
uniform float u_vignette;

out vec4 outColor;

vec3 rgbToHsl(vec3 c) {
  float cmax = max(c.r, max(c.g, c.b));
  float cmin = min(c.r, min(c.g, c.b));
  float d = cmax - cmin;
  float l = (cmax + cmin) * 0.5;
  float s = d < 1e-5 ? 0.0 : d / (1.0 - abs(2.0 * l - 1.0));
  float h = 0.0;
  if (d >= 1e-5) {
    if (cmax == c.r) h = mod((c.g - c.b) / d, 6.0);
    else if (cmax == c.g) h = (c.b - c.r) / d + 2.0;
    else h = (c.r - c.g) / d + 4.0;
    h /= 6.0;
  }
  return vec3(fract(h), clamp(s, 0.0, 1.0), clamp(l, 0.0, 1.0));
}

vec3 hslToRgb(vec3 hsl) {
  vec3 rgb = clamp(abs(mod(hsl.x * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
  return hsl.z + hsl.y * (rgb - 0.5) * (1.0 - abs(2.0 * hsl.z - 1.0));
}

void main() {
  vec4 base = texture(u_dst, v_uv);
  if (base.a < 0.0001) {
    outColor = vec4(0.0);
    return;
  }
  vec3 c = base.rgb;

  // Sharpen (unsharp mask)
  if (u_sharpen > 0.001) {
    vec3 blurSum = (
      texture(u_dst, v_uv + vec2(u_texelSize.x, 0.0)).rgb +
      texture(u_dst, v_uv - vec2(u_texelSize.x, 0.0)).rgb +
      texture(u_dst, v_uv + vec2(0.0, u_texelSize.y)).rgb +
      texture(u_dst, v_uv - vec2(0.0, u_texelSize.y)).rgb
    ) * 0.25;
    c = clamp(c + (c - blurSum) * (u_sharpen * 0.025), 0.0, 1.0);
  }

  // Exposure (EV stops)
  c *= exp2(u_exposure);

  // Brightness & Contrast
  c += u_brightness * 0.005;
  float contrastFactor = (1.0 + u_contrast * 0.01);
  c = (c - 0.5) * contrastFactor + 0.5;

  // Highlights & Shadows
  float luma = dot(clamp(c, 0.0, 1.0), vec3(0.299, 0.587, 0.114));
  float shadowW = pow(1.0 - luma, 2.0);
  float highW = pow(luma, 2.0);
  c += shadowW * (u_shadows * 0.0045);
  c += highW * (u_highlights * 0.0045);

  // Levels (Black / Gamma / White)
  c = clamp((c - u_levels.x) / max(0.004, u_levels.z - u_levels.x), 0.0, 1.0);
  c = pow(c, vec3(1.0 / max(0.05, u_levels.y)));

  // Curves LUT
  c.r = texture(u_curvesLut, vec2(c.r, 0.5)).r;
  c.g = texture(u_curvesLut, vec2(c.g, 0.5)).g;
  c.b = texture(u_curvesLut, vec2(c.b, 0.5)).b;

  // White Balance (Temperature & Tint)
  float temp = u_temperature * 0.0025;
  float tint = u_tint * 0.002;
  c.r += temp + tint * 0.5;
  c.g -= tint;
  c.b -= temp - tint * 0.5;
  c = clamp(c, 0.0, 1.0);

  // Vibrance (boosts less-saturated colors first)
  if (abs(u_vibrance) > 0.001) {
    float avg = (c.r + c.g + c.b) / 3.0;
    float mx = max(c.r, max(c.g, c.b));
    float amt = (abs(mx - avg) * -3.0 + 1.0) * (u_vibrance * 0.008);
    c = clamp(mix(vec3(avg), c, 1.0 + amt), 0.0, 1.0);
  }

  // Hue & Saturation
  if (abs(u_hue) > 0.001 || abs(u_saturation) > 0.001) {
    vec3 hsl = rgbToHsl(c);
    hsl.x = fract(hsl.x + u_hue / 360.0);
    hsl.y = clamp(hsl.y * (1.0 + u_saturation * 0.01), 0.0, 1.0);
    c = hslToRgb(hsl);
  }

  // Black & White
  if (u_bw == 1) {
    float g = dot(c, vec3(0.299, 0.587, 0.114));
    c = vec3(g);
  }

  // Vignette in document UV space
  if (u_vignette > 0.001) {
    vec2 ndc = v_uv * 2.0 - 1.0;
    vec2 docUv = (u_ndcToDoc * vec3(ndc, 1.0)).xy;
    float d = length((docUv - 0.5) * 1.414);
    float vig = smoothstep(0.35, 1.15, d) * (u_vignette * 0.0085);
    c *= clamp(1.0 - vig, 0.0, 1.0);
  }

  vec3 finalRgb = mix(base.rgb, clamp(c, 0.0, 1.0), clamp(u_opacity, 0.0, 1.0));
  outColor = vec4(finalRgb, base.a);
}
`;

export const BLUR_FRAG = `#version 300 es
precision highp float;
in vec2 v_uv;
uniform sampler2D u_dst;
uniform vec2 u_dir; // (1/w, 0) or (0, 1/h)
uniform float u_radius;
uniform float u_opacity;
out vec4 outColor;

void main() {
  vec4 center = texture(u_dst, v_uv);
  if (u_radius < 0.25) {
    outColor = center;
    return;
  }
  float sigma = max(0.5, u_radius * 0.5);
  int taps = int(clamp(ceil(u_radius), 1.0, 20.0));
  vec3 accRgb = center.rgb * center.a;
  float accA = center.a;
  float weightSum = 1.0;
  for (int i = 1; i <= 20; i++) {
    if (i > taps) break;
    float fi = float(i);
    float w = exp(-(fi * fi) / (2.0 * sigma * sigma));
    vec2 off = u_dir * fi;
    vec4 s1 = texture(u_dst, clamp(v_uv + off, 0.0, 1.0));
    vec4 s2 = texture(u_dst, clamp(v_uv - off, 0.0, 1.0));
    accRgb += (s1.rgb * s1.a + s2.rgb * s2.a) * w;
    accA += (s1.a + s2.a) * w;
    weightSum += 2.0 * w;
  }
  float outA = accA / weightSum;
  vec3 outRgb = accA > 0.0001 ? clamp(accRgb / accA, 0.0, 1.0) : center.rgb;
  vec4 blurred = vec4(outRgb, clamp(outA, 0.0, 1.0));
  outColor = mix(center, blurred, clamp(u_opacity, 0.0, 1.0));
}
`;

export const PRESENT_FRAG = `#version 300 es
precision highp float;
in vec2 v_uv;
uniform sampler2D u_comp;
uniform mat3 u_ndcToDoc;
uniform vec2 u_docSize;
uniform float u_zoom;
uniform vec4 u_canvasBg; // a=0 means transparent checkerboard
out vec4 outColor;

void main() {
  vec2 ndc = v_uv * 2.0 - 1.0;
  vec2 docUv = (u_ndcToDoc * vec3(ndc, 1.0)).xy;

  // Outside document bounds -> Ref #1 matte charcoal pasteboard (#1b1b1e)
  if (docUv.x < 0.0 || docUv.x > 1.0 || docUv.y < 0.0 || docUv.y > 1.0) {
    outColor = vec4(0.1059, 0.1059, 0.1176, 1.0);
    return;
  }

  vec4 comp = texture(u_comp, v_uv);

  // Subtle dark transparency grid only inside transparent document areas
  vec3 bgRgb;
  if (u_canvasBg.a < 0.5) {
    vec2 cell = floor(gl_FragCoord.xy / 8.0);
    float chk = mod(cell.x + cell.y, 2.0);
    bgRgb = mix(vec3(0.16), vec3(0.21), chk);
  } else {
    bgRgb = u_canvasBg.rgb;
  }

  vec3 rgb = mix(bgRgb, comp.rgb, comp.a);

  // Crisp subtle pixel grid when zoomed >= 800%
  if (u_zoom >= 8.0) {
    vec2 px = fract(docUv * u_docSize);
    float line = step(px.x, 1.0 / u_zoom) + step(px.y, 1.0 / u_zoom);
    rgb = mix(rgb, vec3(0.45), clamp(line, 0.0, 1.0) * 0.28);
  }

  outColor = vec4(rgb, 1.0);
}
`;
