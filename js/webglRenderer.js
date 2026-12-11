/**
 * webglRenderer.js
 * Zero-SDK Custom WebGL2 Live2D Renderer:
 * - Per-part Bézier/FFD Triangle Mesh Deformation (~3,800 triangles) + live Wireframe overlay
 * - WebGL2 Stencil Buffer Eye Clipping + Jelly-Eye Highlights + Starry/Heart/Dizzy Eye Effects
 * - Real-Time Stocking Swap Fragment Shader (7 original styles preserving lineart & cat bow)
 * - 2.5D Perspective Head Turn, Cheek Puff, Cat Ear Rigging, Cat Tail Wag, Skirt Cloth Sway, Chin Shadow
 * - Original Headtop Cosmetics & Mood Props + Pivot HUD Overlay + True Transparent OBS Mode
 */

import {
  drawHeadtopCosmetic,
  drawFaceAnchoredProps,
  drawStageFloatingProps,
} from './cosmetics.js';

export const CAMERA_PRESETS = {
  full: { id: 'full', label: '全身', centerX: 1024, centerY: 1004, zoom: 1.05 },
  half: { id: 'half', label: '半身', centerX: 1024, centerY: 682, zoom: 1.48 },
  face: { id: 'face', label: '面部特写', centerX: 1024, centerY: 420, zoom: 2.24 },
};

export const BACKGROUND_MODES = {
  studio: { id: 'studio', shaderId: 0, label: '暗紫棚拍' },
  grid: { id: 'grid', shaderId: 1, label: '洁白网格' },
  checker: { id: 'checker', shaderId: 2, label: '透明棋盘' },
  greenscreen: { id: 'greenscreen', shaderId: 3, label: '绿幕抠像' },
  custom: { id: 'custom', shaderId: 4, label: '自定义图' },
  obs: { id: 'obs', shaderId: 5, label: 'OBS真透明' },
};

export const RIG_PIVOTS = {
  body: { x: 1024, y: 1580, label: 'Body 身体枢轴', color: '#38bdf8', align: 'left', dx: -18, dy: 0 },
  armL: { x: 808, y: 748, label: 'ArmL 左臂枢轴', color: '#38bdf8', align: 'left', dx: -12, dy: 0 },
  armR: { x: 1240, y: 748, label: 'ArmR 右臂枢轴', color: '#38bdf8', align: 'right', dx: 12, dy: 0 },
  tail: { x: 1255, y: 1690, label: 'Tail 猫尾枢轴', color: '#60a5fa', align: 'right', dx: 18, dy: 6 },
  neck: { x: 1024, y: 622, label: 'Neck/Head 头部锚点', color: '#60a5fa', align: 'right', dx: 16, dy: 6 },
  earL: { x: 908, y: 255, label: 'EarL 左猫耳', color: '#c084fc', align: 'left', dx: -22, dy: -10 },
  earR: { x: 1140, y: 255, label: 'EarR 右猫耳', color: '#c084fc', align: 'right', dx: 22, dy: -10 },
  backHair: { x: 1024, y: 270, label: 'BackHair 后发枢轴', color: '#a78bfa', align: 'right', dx: 28, dy: -46 },
  frontHair: { x: 1024, y: 218, label: 'FrontHair 刘海枢轴', color: '#818cf8', align: 'left', dx: -28, dy: -48 },
  eyeL: { x: 944, y: 468, label: 'EyeL 左眼', color: '#34d399', align: 'left', dx: -14, dy: 4 },
  eyeR: { x: 1102, y: 466, label: 'EyeR 右眼', color: '#34d399', align: 'right', dx: 14, dy: 4 },
  browL: { x: 952, y: 393, label: 'BrowL 左眉', color: '#fbbf24', align: 'left', dx: -14, dy: -4 },
  browR: { x: 1091, y: 391, label: 'BrowR 右眉', color: '#fbbf24', align: 'right', dx: 14, dy: -4 },
  mouth: { x: 1023, y: 559, label: 'Mouth 嘴巴', color: '#fb7185', align: 'right', dx: 16, dy: -6 },
  ribbon: { x: 822, y: 328, label: 'Ribbon 蝴蝶结枢轴', color: '#f472b6', align: 'left', dx: -16, dy: 0 },
  catClip: { x: 1167, y: 334, label: 'CatClip 猫耳发卡', color: '#f472b6', align: 'right', dx: 16, dy: 4 },
};

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

/* ============================================================================
   GLSL ES 3.00 SHADERS
   ============================================================================ */

const BG_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const BG_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform int uBgMode;
uniform vec2 uResolution;
uniform sampler2D uCustomTex;
uniform vec2 uCustomSize;
uniform int uHasCustomTex;
out vec4 outColor;

void main() {
  if (uBgMode == 5) {
    // True transparent background for OBS Browser Source
    outColor = vec4(0.0, 0.0, 0.0, 0.0);
    return;
  }
  if (uBgMode == 3) {
    // Broadcast chroma green screen
    outColor = vec4(0.0, 1.0, 0.0, 1.0);
    return;
  }
  if (uBgMode == 2) {
    // Clean transparency checkerboard
    vec2 px = vUv * uResolution;
    vec2 cell = floor(px / 18.0);
    float odd = mod(cell.x + cell.y, 2.0);
    vec3 c = mix(vec3(0.93, 0.95, 0.98), vec3(0.85, 0.89, 0.94), odd);
    outColor = vec4(c, 1.0);
    return;
  }
  if (uBgMode == 1) {
    // Crisp Ice-White & Sky-Blue Studio Drafting Grid
    vec2 px = vUv * uResolution;
    vec3 base = mix(vec3(0.945, 0.972, 1.0), vec3(0.992, 0.996, 1.0), vUv.y);
    float fineX = step(0.96, fract(px.x / 28.0));
    float fineY = step(0.96, fract(px.y / 28.0));
    float majorX = step(0.985, fract(px.x / 140.0));
    float majorY = step(0.985, fract(px.y / 140.0));
    float fine = max(fineX, fineY);
    float major = max(majorX, majorY);
    vec3 col = mix(base, vec3(0.84, 0.90, 0.98), fine * 0.45);
    col = mix(col, vec3(0.70, 0.82, 0.97), major * 0.55);
    outColor = vec4(col, 1.0);
    return;
  }
  if (uBgMode == 4 && uHasCustomTex == 1) {
    // Cover-fit custom uploaded background image
    float screenAsp = uResolution.x / max(1.0, uResolution.y);
    float imgAsp = uCustomSize.x / max(1.0, uCustomSize.y);
    vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
    if (screenAsp > imgAsp) {
      float scale = imgAsp / screenAsp;
      uv.y = (uv.y - 0.5) * scale + 0.5;
    } else {
      float scale = screenAsp / imgAsp;
      uv.x = (uv.x - 0.5) * scale + 0.5;
    }
    outColor = texture(uCustomTex, clamp(uv, 0.0, 1.0));
    return;
  }

  // Default 0: Dark Purple Photography Studio with soft cool-blue rim light
  vec2 aspect = vec2(uResolution.x / max(1.0, uResolution.y), 1.0);
  vec2 dMain = (vUv - vec2(0.5, 0.56)) * aspect;
  float rMain = length(dMain);
  vec3 c0 = vec3(0.175, 0.138, 0.318);
  vec3 c1 = vec3(0.112, 0.086, 0.220);
  vec3 c2 = vec3(0.058, 0.044, 0.128);
  vec3 col = mix(c0, c1, smoothstep(0.05, 0.55, rMain));
  col = mix(col, c2, smoothstep(0.45, 1.05, rMain));

  // Cool sky-blue rim halo behind character
  vec2 dRim = (vUv - vec2(0.5, 0.62)) * aspect;
  float rim = exp(-dot(dRim, dRim) * 5.2);
  col += vec3(0.10, 0.17, 0.32) * rim * 0.72;

  // Soft floor reflection glow
  vec2 dFloor = (vUv - vec2(0.5, 0.04)) * vec2(aspect.x * 0.75, 1.6);
  float fl = exp(-dot(dFloor, dFloor) * 4.5);
  col += vec3(0.07, 0.13, 0.24) * fl * 0.55;

  outColor = vec4(col, 1.0);
}`;

const MESH_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aPos;
layout(location = 1) in vec2 aUv;
uniform vec2 uResolution;
uniform vec2 uCamCenter;
uniform float uCamScale;
out vec2 vUv;
out vec2 vModelPos;

void main() {
  vUv = aUv;
  vModelPos = aPos;
  vec2 screenPx = (aPos - uCamCenter) * uCamScale;
  vec2 ndc = vec2(
    screenPx.x / (uResolution.x * 0.5),
    -screenPx.y / (uResolution.y * 0.5)
  );
  gl_Position = vec4(ndc, 0.0, 1.0);
}`;

const MESH_FS = `#version 300 es
precision highp float;
in vec2 vUv;
in vec2 vModelPos;

uniform sampler2D uTex;
uniform sampler2D uLegMask;
uniform float uAlpha;
uniform int uStockingMode;
uniform float uTime;
uniform float uBlush;
uniform vec2 uChinShadowPos;
uniform float uChinShadowStrength;
uniform int uMaskDiscard;
uniform int uDarkBgHint;

out vec4 outColor;

float hash21(vec2 p) {
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

vec3 applySheerBlack(vec3 baseCol, float legEdge, float luma) {
  float sheen = pow(clamp(1.0 - legEdge, 0.0, 1.0), 2.1);
  vec3 nylon = vec3(0.095, 0.10, 0.155);
  vec3 warmCore = mix(vec3(0.46, 0.34, 0.35), baseCol * 0.52, 0.45);
  vec3 c = mix(nylon, warmCore, sheen * 0.46);
  // Subtle silky highlight strip along thigh cylinder
  float spec = pow(clamp(1.0 - abs(legEdge - 0.18) * 3.0, 0.0, 1.0), 3.0);
  c += vec3(0.11, 0.12, 0.17) * spec * 0.45;
  // Preserve anime dark outline & folds
  float shade = mix(0.32, 1.08, smoothstep(0.12, 0.88, luma));
  return c * shade;
}

vec3 applyBlueStripe(vec3 baseCol, vec2 uv, float legEdge, float luma) {
  float curvedY = uv.y + legEdge * legEdge * 0.0035;
  float stripe = smoothstep(-0.12, 0.12, sin(curvedY * 290.0));
  vec3 blueBand = vec3(0.42, 0.66, 0.98);
  vec3 whiteBand = vec3(0.96, 0.985, 1.0);
  vec3 c = mix(whiteBand, blueBand, stripe);
  // Crisp navy top cuff line
  float topCuff = smoothstep(0.892, 0.896, uv.y) * (1.0 - smoothstep(0.900, 0.904, uv.y));
  c = mix(c, vec3(0.24, 0.42, 0.82), topCuff * 0.85);
  float shade = mix(0.55, 1.04, smoothstep(0.15, 0.92, luma));
  return c * shade;
}

void main() {
  vec4 tex = texture(uTex, vUv);
  if (uMaskDiscard == 1 && tex.a < 0.14) {
    discard;
  }
  if (tex.a < 0.015) {
    discard;
  }

  vec3 col = tex.rgb;
  float outAlpha = tex.a;

  // Crisp silhouette defringe: suppresses pale JPEG anti-alias matte halo on dark/green backdrops
  if (uDarkBgHint == 1 && outAlpha < 0.90) {
    float rim = 1.0 - smoothstep(0.18, 0.90, outAlpha);
    // Gently pull wispy low-alpha matte fringes cleaner without dulling bright white hair interior
    col *= mix(1.0, 0.80, rim * step(0.55, dot(col, vec3(0.333))));
    outAlpha = smoothstep(0.04, 0.96, outAlpha);
  }

  float luma = dot(col, vec3(0.299, 0.587, 0.114));

  // 1. WebGL2 Stocking Swap Shader (zero-halo 1024px dilated mask + true 3D cylindrical fishnet!)
  if (uStockingMode > 0) {
    vec4 m = texture(uLegMask, vUv);
    float skinW = smoothstep(0.06, 0.44, m.r);
    float sockW = smoothstep(0.06, 0.44, m.g);
    float fullLegW = clamp(skinW + sockW, 0.0, 1.0);
    float legEdge = abs(m.b - 0.5) * 2.0;

    if (fullLegW > 0.02) {
      if (uStockingMode == 1) {
        // 暗夜透肉黑丝 (zero pale silhouette fringe!)
        vec3 styled = applySheerBlack(col, legEdge, luma);
        styled *= mix(1.0, 0.72, (1.0 - smoothstep(0.2, 0.95, outAlpha)));
        col = mix(col, styled, clamp(fullLegW * 1.04, 0.0, 1.0));
      } else if (uStockingMode == 2) {
        // 梦幻透肉白丝
        float sheen = pow(clamp(1.0 - legEdge, 0.0, 1.0), 1.8);
        vec3 pearl = mix(vec3(0.90, 0.93, 0.99), vec3(1.0, 0.97, 0.98), sheen * 0.55);
        vec3 styled = mix(pearl, col * vec3(1.02, 1.0, 1.04), 0.22 * sheen);
        float laceY = smoothstep(0.864, 0.867, vUv.y) * (1.0 - smoothstep(0.873, 0.876, vUv.y));
        float lacePat = 0.5 + 0.5 * sin(vUv.x * 460.0);
        styled = mix(styled, vec3(0.75, 0.85, 0.99), laceY * lacePat * 0.5);
        float shade = mix(0.62, 1.03, smoothstep(0.15, 0.9, luma));
        col = mix(col, styled * shade, fullLegW * 0.94);
      } else if (uStockingMode == 3) {
        // 蓝白条纹猫袜
        float overKneeW = max(sockW, skinW * smoothstep(0.892, 0.896, vUv.y));
        vec3 styled = applyBlueStripe(col, vUv, legEdge, luma);
        col = mix(col, styled, overKneeW * 0.96);
      } else if (uStockingMode == 4) {
        // 蕾丝渔网黑丝 (TRUE 3D cylindrical thigh fishnet wrap + zero-halo dark over-knee sock!)
        if (skinW > 0.05) {
          float cylX = asin(clamp((m.b - 0.5) * 1.92, -0.98, 0.98)) / 3.14159265;
          float cylY = vUv.y + legEdge * legEdge * 0.0085;
          float uGrid = cylX * 13.5;
          float vGrid = cylY * 86.0;
          float g1 = abs(fract(uGrid + vGrid) - 0.5);
          float g2 = abs(fract(uGrid - vGrid) - 0.5);
          // Slightly thicker optical projection near grazing cylinder edges for real 3D wrap feel
          float edgeThk = mix(0.048, 0.072, legEdge * legEdge);
          float net = 1.0 - smoothstep(edgeThk, edgeThk + 0.052, min(g1, g2));
          vec3 netCol = mix(col * vec3(0.95, 0.92, 0.95), vec3(0.10, 0.11, 0.17), net * 0.84);
          col = mix(col, netCol, skinW);
        }
        if (sockW > 0.05) {
          vec3 sockDark = applySheerBlack(col, legEdge, luma) * 0.78;
          sockDark *= mix(1.0, 0.72, (1.0 - smoothstep(0.2, 0.95, outAlpha)));
          float topLace = smoothstep(0.904, 0.908, vUv.y) * (1.0 - smoothstep(0.916, 0.920, vUv.y));
          float scallop = 0.5 + 0.5 * sin(vUv.x * 420.0);
          sockDark = mix(sockDark, vec3(0.45, 0.62, 0.95), topLace * scallop * 0.55);
          col = mix(col, sockDark, clamp(sockW * 1.04, 0.0, 1.0));
        }
      } else if (uStockingMode == 5) {
        // 渐变星空袜
        float overKneeW = max(sockW, skinW * smoothstep(0.892, 0.896, vUv.y));
        if (overKneeW > 0.02) {
          float gy = clamp((vUv.y - 0.89) / 0.11, 0.0, 1.0);
          vec3 cosmic = mix(vec3(0.22, 0.19, 0.54), vec3(0.32, 0.62, 0.98), gy);
          cosmic += vec3(0.12, 0.16, 0.28) * pow(1.0 - legEdge, 2.4);
          vec2 cell = floor(vUv * vec2(170.0, 170.0));
          float rnd = hash21(cell);
          if (rnd > 0.945) {
            vec2 local = fract(vUv * vec2(170.0, 170.0)) - 0.5;
            float starD = length(local);
            float twinkle = 0.55 + 0.45 * sin(uTime * 3.8 + rnd * 62.0);
            float star = smoothstep(0.32, 0.04, starD) * twinkle;
            cosmic += vec3(0.95, 0.97, 1.0) * star * 0.95;
          }
          float shade = mix(0.55, 1.05, smoothstep(0.15, 0.9, luma));
          col = mix(col, cosmic * shade, clamp(overKneeW * 1.02, 0.0, 1.0));
        }
      } else if (uStockingMode == 6) {
        // 甜酷不对称袜 (Left leg zero-halo sheer black, Right leg blue-white stripe)
        if (vUv.x < 0.5) {
          vec3 styled = applySheerBlack(col, legEdge, luma);
          styled *= mix(1.0, 0.72, (1.0 - smoothstep(0.2, 0.95, outAlpha)));
          col = mix(col, styled, clamp(fullLegW * 1.04, 0.0, 1.0));
        } else {
          float overKneeW = max(sockW, skinW * smoothstep(0.892, 0.896, vUv.y));
          vec3 styled = applyBlueStripe(col, vUv, legEdge, luma);
          col = mix(col, styled, clamp(overKneeW * 1.02, 0.0, 1.0));
        }
      }
    }
  }

  // 2. Dynamic Chin Shadow cast onto Neck of torso/body
  if (uChinShadowStrength > 0.005) {
    vec2 d = (vUv * 2048.0 - uChinShadowPos) / vec2(62.0, 44.0);
    float s = exp(-dot(d, d) * 1.45) * uChinShadowStrength;
    col = mix(col, col * vec3(0.78, 0.68, 0.75), clamp(s, 0.0, 0.45));
  }

  // 3. Soft Anime Cheek Blush Shader Boost on face (tracks 2.5D head turn & cheek puff!)
  if (uBlush > 0.16) {
    float bAmt = clamp((uBlush - 0.16) * 0.52, 0.0, 0.48);
    vec2 p2048 = vUv * 2048.0;
    vec2 dL = (p2048 - vec2(924.0, 526.0)) / vec2(58.0, 34.0);
    vec2 dR = (p2048 - vec2(1122.0, 524.0)) / vec2(58.0, 34.0);
    float bL = exp(-dot(dL, dL) * 1.65);
    float bR = exp(-dot(dR, dR) * 1.65);
    float b = clamp(bL + bR, 0.0, 1.0) * bAmt;
    col = mix(col, vec3(1.0, 0.54, 0.64), b);
  }

  outColor = vec4(col, outAlpha * uAlpha);
}`;

const WIRE_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aPos;
uniform vec2 uResolution;
uniform vec2 uCamCenter;
uniform float uCamScale;
void main() {
  vec2 screenPx = (aPos - uCamCenter) * uCamScale;
  vec2 ndc = vec2(
    screenPx.x / (uResolution.x * 0.5),
    -screenPx.y / (uResolution.y * 0.5)
  );
  gl_Position = vec4(ndc, 0.0, 1.0);
}`;

const WIRE_FS = `#version 300 es
precision highp float;
uniform vec4 uColor;
out vec4 outColor;
void main() {
  outColor = uColor;
}`;

/* ============================================================================
   MESH DATA STRUCTURE
   ============================================================================ */

class PartMesh {
  constructor(gl, cols, rows, bbox, fullW = 2048, fullH = 2048) {
    this.gl = gl;
    this.cols = cols;
    this.rows = rows;
    this.fullW = fullW;
    this.fullH = fullH;

    const x0 = Math.max(0, (bbox?.x ?? 0) - 8);
    const y0 = Math.max(0, (bbox?.y ?? 0) - 8);
    const x1 = Math.min(fullW, (bbox?.x ?? 0) + (bbox?.w || fullW) + 8);
    const y1 = Math.min(fullH, (bbox?.y ?? 0) + (bbox?.h || fullH) + 8);
    this.bounds = { x0, y0, x1, y1, w: Math.max(1, x1 - x0), h: Math.max(1, y1 - y0) };

    const vertCount = (cols + 1) * (rows + 1);
    this.vertCount = vertCount;
    this.restPos = new Float32Array(vertCount * 2);
    this.deformedPos = new Float32Array(vertCount * 2);
    this.uvs = new Float32Array(vertCount * 2);

    let vi = 0;
    for (let r = 0; r <= rows; r++) {
      const ty = r / rows;
      const py = lerp(y0, y1, ty);
      const v = py / fullH;
      for (let c = 0; c <= cols; c++) {
        const tx = c / cols;
        const px = lerp(x0, x1, tx);
        const u = px / fullW;
        this.restPos[vi] = px;
        this.restPos[vi + 1] = py;
        this.deformedPos[vi] = px;
        this.deformedPos[vi + 1] = py;
        this.uvs[vi] = u;
        this.uvs[vi + 1] = v;
        vi += 2;
      }
    }

    // Triangle indices
    const triIndices = [];
    const wireIndices = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i0 = r * (cols + 1) + c;
        const i1 = i0 + 1;
        const i2 = i0 + (cols + 1);
        const i3 = i2 + 1;
        triIndices.push(i0, i2, i1, i1, i2, i3);
        // Wireframe edges (horizontal, vertical, and one diagonal per quad)
        wireIndices.push(i0, i1, i0, i2, i1, i2);
        if (c === cols - 1) wireIndices.push(i1, i3);
        if (r === rows - 1) wireIndices.push(i2, i3);
      }
    }

    this.triCount = triIndices.length;
    this.wireCount = wireIndices.length;

    // Create WebGL2 VAO + VBOs
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);

    this.posVbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.posVbo);
    gl.bufferData(gl.ARRAY_BUFFER, this.deformedPos, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    this.uvVbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.uvVbo);
    gl.bufferData(gl.ARRAY_BUFFER, this.uvs, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 0, 0);

    this.triEbo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.triEbo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(triIndices), gl.STATIC_DRAW);

    gl.bindVertexArray(null);

    // Wireframe VAO shares posVbo
    this.wireVao = gl.createVertexArray();
    gl.bindVertexArray(this.wireVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.posVbo);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.wireEbo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.wireEbo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(wireIndices), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
  }

  uploadDeformed() {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.posVbo);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.deformedPos);
  }

  dispose() {
    const gl = this.gl;
    gl.deleteBuffer(this.posVbo);
    gl.deleteBuffer(this.uvVbo);
    gl.deleteBuffer(this.triEbo);
    gl.deleteBuffer(this.wireEbo);
    gl.deleteVertexArray(this.vao);
    gl.deleteVertexArray(this.wireVao);
  }
}

/* ============================================================================
   MAIN WEBGL2 LIVE2D RENDERER
   ============================================================================ */

export class Live2DWebGLRenderer {
  constructor(canvas, pivotCanvas) {
    this.canvas = canvas;
    this.pivotCanvas = pivotCanvas;
    this.pivotCtx = pivotCanvas ? pivotCanvas.getContext('2d') : null;
    this.modelSize = 2048;

    const gl = canvas.getContext('webgl2', {
      alpha: true,
      antialias: true,
      stencil: true,
      premultipliedAlpha: false,
      preserveDrawingBuffer: true,
    });
    if (!gl) {
      throw new Error('当前浏览器不支持 WebGL2，请使用最新版 Chrome 或 Edge。');
    }
    this.gl = gl;

    this.layers = [];
    this.bgMode = 'studio';
    this.showWireframe = false;
    this.showPivots = false;
    this.showParticles = true;
    this.highlightedLayerId = null;

    // Ambient atmosphere bokeh/stardust + interactive touch burst particles
    this._ambientParticles = Array.from({ length: 38 }, (_, i) => ({
      x: (i * 0.6180339) % 1.0,
      y: ((i * 0.381966 + 0.17) % 1.0),
      r: 1.8 + (i % 5) * 1.4,
      vy: 0.012 + (i % 4) * 0.006,
      vx: ((i % 7) - 3) * 0.0025,
      phase: i * 1.37,
      kind: i % 5 === 0 ? 'star' : i % 7 === 0 ? 'heart' : 'bokeh',
      color: i % 3 === 0 ? '#93c5fd' : i % 3 === 1 ? '#e0e7ff' : '#fbcfe8',
    }));
    this._burstParticles = [];
    this._speechBubble = null;

    // Original Cosmetics & Props State
    this.stockingShaderId = 0;
    this.headtopStyle = 'none';
    this.activeProps = {
      glasses: false,
      cheek_sticker: false,
      boba_tea: false,
      mood_bubble: false,
      floating_hearts: false,
      work_halo: false,
    };

    // Camera state
    this.cameraPreset = 'full';
    this.camTarget = { ...CAMERA_PRESETS.full, panX: 0, panY: 0, userZoom: 1.0 };
    this.camCur = { ...CAMERA_PRESETS.full, panX: 0, panY: 0, userZoom: 1.0 };

    // Compile programs & shared static buffers
    this._initGL();
    this._initSpecialEyeTextures();
    this._initDynamicCanvases();

    // GPU resources per layer
    this.gpuLayers = new Map();
    this.totalTriangles = 0;
  }

  _compileShader(type, src) {
    const gl = this.gl;
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const info = gl.getShaderInfoLog(sh);
      gl.deleteShader(sh);
      throw new Error(`WebGL2 Shader Compile Error:\n${info}`);
    }
    return sh;
  }

  _createProgram(vsSrc, fsSrc) {
    const gl = this.gl;
    const vs = this._compileShader(gl.VERTEX_SHADER, vsSrc);
    const fs = this._compileShader(gl.FRAGMENT_SHADER, fsSrc);
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      const info = gl.getProgramInfoLog(prog);
      gl.deleteProgram(prog);
      throw new Error(`WebGL2 Link Error:\n${info}`);
    }
    return prog;
  }

  _createTextureFromCanvas(srcCanvas) {
    const gl = this.gl;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, srcCanvas);
    return tex;
  }

  _initGL() {
    const gl = this.gl;

    // 1. Background program
    this.bgProg = this._createProgram(BG_VS, BG_FS);
    this.bgLoc = {
      uBgMode: gl.getUniformLocation(this.bgProg, 'uBgMode'),
      uResolution: gl.getUniformLocation(this.bgProg, 'uResolution'),
      uCustomTex: gl.getUniformLocation(this.bgProg, 'uCustomTex'),
      uCustomSize: gl.getUniformLocation(this.bgProg, 'uCustomSize'),
      uHasCustomTex: gl.getUniformLocation(this.bgProg, 'uHasCustomTex'),
    };

    this.bgVao = gl.createVertexArray();
    gl.bindVertexArray(this.bgVao);
    const bgVbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, bgVbo);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);

    // 2. Character FFD Mesh program
    this.meshProg = this._createProgram(MESH_VS, MESH_FS);
    this.meshLoc = {
      uResolution: gl.getUniformLocation(this.meshProg, 'uResolution'),
      uCamCenter: gl.getUniformLocation(this.meshProg, 'uCamCenter'),
      uCamScale: gl.getUniformLocation(this.meshProg, 'uCamScale'),
      uTex: gl.getUniformLocation(this.meshProg, 'uTex'),
      uLegMask: gl.getUniformLocation(this.meshProg, 'uLegMask'),
      uAlpha: gl.getUniformLocation(this.meshProg, 'uAlpha'),
      uStockingMode: gl.getUniformLocation(this.meshProg, 'uStockingMode'),
      uTime: gl.getUniformLocation(this.meshProg, 'uTime'),
      uBlush: gl.getUniformLocation(this.meshProg, 'uBlush'),
      uChinShadowPos: gl.getUniformLocation(this.meshProg, 'uChinShadowPos'),
      uChinShadowStrength: gl.getUniformLocation(this.meshProg, 'uChinShadowStrength'),
      uMaskDiscard: gl.getUniformLocation(this.meshProg, 'uMaskDiscard'),
      uDarkBgHint: gl.getUniformLocation(this.meshProg, 'uDarkBgHint'),
    };

    // 3. Wireframe overlay program
    this.wireProg = this._createProgram(WIRE_VS, WIRE_FS);
    this.wireLoc = {
      uResolution: gl.getUniformLocation(this.wireProg, 'uResolution'),
      uCamCenter: gl.getUniformLocation(this.wireProg, 'uCamCenter'),
      uCamScale: gl.getUniformLocation(this.wireProg, 'uCamScale'),
      uColor: gl.getUniformLocation(this.wireProg, 'uColor'),
    };

    // 4. Reusable 6x6 subdivided dynamic mesh for curved 3D FaceFX, pupils, headtops & overlays
    this.quadMesh = new PartMesh(gl, 6, 6, { x: 0, y: 0, w: 1, h: 1 }, 1, 1);
    {
      let vi = 0;
      for (let r = 0; r <= 6; r++) {
        const ty = r / 6;
        for (let c = 0; c <= 6; c++) {
          const tx = c / 6;
          this.quadMesh.restPos[vi] = tx;
          this.quadMesh.restPos[vi + 1] = ty;
          this.quadMesh.uvs[vi] = tx;
          this.quadMesh.uvs[vi + 1] = ty;
          vi += 2;
        }
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, this.quadMesh.uvVbo);
      gl.bufferData(gl.ARRAY_BUFFER, this.quadMesh.uvs, gl.STATIC_DRAW);
    }

    // 5. Dummy 1x1 black texture for unused sampler units
    const dummy = document.createElement('canvas');
    dummy.width = 1;
    dummy.height = 1;
    this.dummyTex = this._createTextureFromCanvas(dummy);
    this.customBgTex = null;
    this.customBgSize = [1, 1];
  }

  /**
   * Pre-bake crisp anime eye special overlays (Starry Eye, Heart Eye, Dizzy Spiral Eye)
   * so they render inside the WebGL2 Stencil Eye Clip at zero CPU cost!
   */
  _initSpecialEyeTextures() {
    const mk = (drawFn) => {
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 128;
      const ctx = c.getContext('2d');
      drawFn(ctx, 64, 64);
      return this._createTextureFromCanvas(c);
    };

    // 1. Starry Eye (luminous white-cyan 4-point star + micro sparkles)
    this.texStarryEye = mk((ctx, cx, cy) => {
      const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 52);
      glow.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
      glow.addColorStop(0.35, 'rgba(147, 215, 255, 0.72)');
      glow.addColorStop(1, 'rgba(96, 165, 250, 0.0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, 52, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(cx, cy - 42);
      ctx.quadraticCurveTo(cx + 7, cy - 7, cx + 42, cy);
      ctx.quadraticCurveTo(cx + 7, cy + 7, cx, cy + 42);
      ctx.quadraticCurveTo(cx - 7, cy + 7, cx - 42, cy);
      ctx.quadraticCurveTo(cx - 7, cy - 7, cx, cy - 42);
      ctx.fill();

      // Tiny diagonal sparkle dots
      ctx.fillStyle = '#e0f2fe';
      for (const [dx, dy, r] of [[-24, -22, 6], [26, -18, 5], [-20, 24, 4.5], [22, 24, 5.5]]) {
        ctx.beginPath();
        ctx.arc(cx + dx, cy + dy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    // 2. Heart Eye (glowing pastel pink-rose anime heart)
    this.texHeartEye = mk((ctx, cx, cy) => {
      const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 48);
      glow.addColorStop(0, 'rgba(255, 130, 175, 0.75)');
      glow.addColorStop(1, 'rgba(255, 130, 175, 0.0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, 48, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(cx, cy + 12);
      const hGrad = ctx.createLinearGradient(0, -34, 0, 16);
      hGrad.addColorStop(0, '#fff0f6');
      hGrad.addColorStop(0.5, '#ff85b3');
      hGrad.addColorStop(1, '#f43f8e');
      ctx.fillStyle = hGrad;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 18);
      ctx.bezierCurveTo(-34, -4, -36, -34, -15, -36);
      ctx.bezierCurveTo(-3, -37, 0, -24, 0, -18);
      ctx.bezierCurveTo(0, -24, 3, -37, 15, -36);
      ctx.bezierCurveTo(36, -34, 34, -4, 0, 18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    });

    // 3. Dizzy Spiral Eye (@ @ spinning swirl)
    this.texDizzyEye = mk((ctx, cx, cy) => {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
      ctx.beginPath();
      ctx.arc(cx, cy, 56, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#3b4a7a';
      ctx.lineWidth = 7.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let t = 0; t < Math.PI * 6.2; t += 0.14) {
        const rad = 2.5 + t * 2.45;
        const x = cx + Math.cos(t) * rad;
        const y = cy + Math.sin(t) * rad;
        if (t === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    });
  }

  /**
   * Compact offscreen 2D canvases uploaded as dynamic WebGL2 textures so
   * closed eyelids, tears, multi-emotion mouths, glasses, headtops, and floating props
   * obey exact Z-order (behind bangs!) and appear automatically in PNG snapshots & PiP!
   */
  _initDynamicCanvases() {
    // 1. Face FX sub-texture covering model region x=[814..1234], y=[330..650] (420x320)
    this.faceFxRegion = { x: 814, y: 330, w: 420, h: 320 };
    this.faceFxCanvas = document.createElement('canvas');
    this.faceFxCanvas.width = 420;
    this.faceFxCanvas.height = 320;
    this.faceFxCtx = this.faceFxCanvas.getContext('2d');
    this.faceFxTex = this._createTextureFromCanvas(this.faceFxCanvas);

    // 2. Headtop Cosmetics + Over-Hair FX sub-texture covering x=[620..1428], y=[0..520] (808x520)
    this.headtopRegion = { x: 620, y: 0, w: 808, h: 520 };
    this.headtopCanvas = document.createElement('canvas');
    this.headtopCanvas.width = 808;
    this.headtopCanvas.height = 520;
    this.headtopCtx = this.headtopCanvas.getContext('2d');
    this.headtopTex = this._createTextureFromCanvas(this.headtopCanvas);

    // 3. Stage Floating Props texture (1024x1024 mapped across 2048x2048 stage)
    this.stagePropsCanvas = document.createElement('canvas');
    this.stagePropsCanvas.width = 1024;
    this.stagePropsCanvas.height = 1024;
    this.stagePropsCtx = this.stagePropsCanvas.getContext('2d');
    this.stagePropsTex = this._createTextureFromCanvas(this.stagePropsCanvas);
  }

  setCustomBackgroundImage(img) {
    const gl = this.gl;
    if (this.customBgTex) gl.deleteTexture(this.customBgTex);
    const c = document.createElement('canvas');
    c.width = img.naturalWidth || img.width;
    c.height = img.naturalHeight || img.height;
    c.getContext('2d').drawImage(img, 0, 0);
    this.customBgTex = this._createTextureFromCanvas(c);
    this.customBgSize = [c.width, c.height];
    this.bgMode = 'custom';
  }

  setLayers(layers) {
    const gl = this.gl;
    // Cleanup previous GPU resources
    for (const entry of this.gpuLayers.values()) {
      if (entry.tex) gl.deleteTexture(entry.tex);
      if (entry.legMaskTex) gl.deleteTexture(entry.legMaskTex);
      if (entry.mesh) entry.mesh.dispose();
      if (entry.subTex) {
        for (const t of Object.values(entry.subTex)) {
          if (t) gl.deleteTexture(t);
        }
      }
      if (entry.subMesh) {
        for (const m of Object.values(entry.subMesh)) {
          if (m) m.dispose();
        }
      }
    }
    this.gpuLayers.clear();

    this.layers = layers;
    let triSum = 0;

    // Grid resolution per semantic role (tuned for smooth FFD curvature + 60fps!)
    const gridSpec = {
      back_hair: [16, 22],
      body: [20, 28],
      skirt: [18, 16],
      face: [16, 18],
      front_hair: [14, 16],
      accessories: [10, 14],
    };

    const fullTexRoles = new Set(['back_hair', 'body', 'skirt', 'face', 'front_hair', 'pupils', 'custom']);

    for (const layer of layers) {
      if (!layer.canvas) continue;
      const entry = {
        // Skip uploading redundant full 2048x2048 textures for cropped subPart-only roles (~65% faster load!)
        tex: fullTexRoles.has(layer.role) ? this._createTextureFromCanvas(layer.canvas) : null,
        legMaskTex: null,
        mesh: null,
        subTex: {},
        subMesh: {},
      };

      const spec = gridSpec[layer.role];
      if (spec) {
        let meshBBox = layer.bbox;
        if (layer.role === 'body' && layer.bbox) {
          const extraTop = 54;
          const newY = Math.max(0, layer.bbox.y - extraTop);
          meshBBox = {
            x: layer.bbox.x,
            y: newY,
            w: layer.bbox.w,
            h: layer.bbox.h + (layer.bbox.y - newY),
          };
        }
        entry.mesh = new PartMesh(gl, spec[0], spec[1], meshBBox, this.modelSize, this.modelSize);
        triSum += entry.mesh.triCount / 3;
      }

      if (layer.role === 'body' && layer.subParts?.legMaskCanvas) {
        entry.legMaskTex = this._createTextureFromCanvas(layer.subParts.legMaskCanvas);
      }

      if (layer.role === 'torso_legs' && layer.subParts) {
        const sp = layer.subParts;
        if (sp.legMaskCanvas) entry.legMaskTex = this._createTextureFromCanvas(sp.legMaskCanvas);
        if (sp.upperCanvas) {
          entry.subTex.upper = this._createTextureFromCanvas(sp.upperCanvas);
          entry.subMesh.upper = new PartMesh(gl, 12, 14, sp.upperBBox, this.modelSize, this.modelSize);
          triSum += entry.subMesh.upper.triCount / 3;
        }
        if (sp.lowerCanvas) {
          entry.subTex.lower = this._createTextureFromCanvas(sp.lowerCanvas);
          entry.subMesh.lower = new PartMesh(gl, 12, 16, sp.lowerBBox, this.modelSize, this.modelSize);
          triSum += entry.subMesh.lower.triCount / 3;
        }
      }

      if (layer.role === 'cat_tail' && layer.subParts?.tail) {
        const t = layer.subParts.tail;
        entry.subTex.tail = this._createTextureFromCanvas(t.canvas);
        entry.subMesh.tail = new PartMesh(gl, 12, 10, { x: 0, y: 0, w: t.w, h: t.h }, t.w, t.h);
        triSum += entry.subMesh.tail.triCount / 3;
        RIG_PIVOTS.tail.x = t.hudX ?? t.pivotX;
        RIG_PIVOTS.tail.y = t.hudY ?? t.pivotY;
      }

      if (layer.role === 'arms' && layer.subParts) {
        const { armL, armR } = layer.subParts;
        if (armL) {
          entry.subTex.armL = this._createTextureFromCanvas(armL.canvas);
          entry.subMesh.armL = new PartMesh(gl, 8, 16, { x: 0, y: 0, w: armL.w, h: armL.h }, armL.w, armL.h);
          triSum += entry.subMesh.armL.triCount / 3;
          RIG_PIVOTS.armL.x = armL.pivotX;
          RIG_PIVOTS.armL.y = armL.pivotY;
        }
        if (armR) {
          entry.subTex.armR = this._createTextureFromCanvas(armR.canvas);
          entry.subMesh.armR = new PartMesh(gl, 8, 16, { x: 0, y: 0, w: armR.w, h: armR.h }, armR.w, armR.h);
          triSum += entry.subMesh.armR.triCount / 3;
          RIG_PIVOTS.armR.x = armR.pivotX;
          RIG_PIVOTS.armR.y = armR.pivotY;
        }
      }

      if (layer.role === 'cat_ears' && layer.subParts) {
        const { earL, earR } = layer.subParts;
        if (earL) {
          entry.subTex.earL = this._createTextureFromCanvas(earL.canvas);
          entry.subMesh.earL = new PartMesh(gl, 8, 8, { x: 0, y: 0, w: earL.w, h: earL.h }, earL.w, earL.h);
          triSum += entry.subMesh.earL.triCount / 3;
          RIG_PIVOTS.earL.x = earL.pivotX;
          RIG_PIVOTS.earL.y = earL.pivotY;
        }
        if (earR) {
          entry.subTex.earR = this._createTextureFromCanvas(earR.canvas);
          entry.subMesh.earR = new PartMesh(gl, 8, 8, { x: 0, y: 0, w: earR.w, h: earR.h }, earR.w, earR.h);
          triSum += entry.subMesh.earR.triCount / 3;
          RIG_PIVOTS.earR.x = earR.pivotX;
          RIG_PIVOTS.earR.y = earR.pivotY;
        }
      }

      if (layer.role === 'side_hair' && layer.subParts) {
        const { sideL, sideR } = layer.subParts;
        if (sideL) {
          entry.subTex.sideL = this._createTextureFromCanvas(sideL.canvas);
          entry.subMesh.sideL = new PartMesh(gl, 8, 16, { x: 0, y: 0, w: sideL.w, h: sideL.h }, sideL.w, sideL.h);
          triSum += entry.subMesh.sideL.triCount / 3;
        }
        if (sideR) {
          entry.subTex.sideR = this._createTextureFromCanvas(sideR.canvas);
          entry.subMesh.sideR = new PartMesh(gl, 8, 16, { x: 0, y: 0, w: sideR.w, h: sideR.h }, sideR.w, sideR.h);
          triSum += entry.subMesh.sideR.triCount / 3;
        }
      }

      if (layer.role === 'eyes' && layer.subParts) {
        const { left, right } = layer.subParts;
        if (left) {
          entry.subTex.scleraL = this._createTextureFromCanvas(left.scleraCanvas);
          entry.subTex.lashL = this._createTextureFromCanvas(left.lashCanvas);
          entry.subMesh.scleraL = new PartMesh(gl, 6, 8, { x: 0, y: 0, w: left.w, h: left.h }, left.w, left.h);
          entry.subMesh.lashL = new PartMesh(gl, 6, 8, { x: 0, y: 0, w: left.w, h: left.h }, left.w, left.h);
          RIG_PIVOTS.eyeL.x = left.scleraBBox.cx;
          RIG_PIVOTS.eyeL.y = left.scleraBBox.cy;
        }
        if (right) {
          entry.subTex.scleraR = this._createTextureFromCanvas(right.scleraCanvas);
          entry.subTex.lashR = this._createTextureFromCanvas(right.lashCanvas);
          entry.subMesh.scleraR = new PartMesh(gl, 6, 8, { x: 0, y: 0, w: right.w, h: right.h }, right.w, right.h);
          entry.subMesh.lashR = new PartMesh(gl, 6, 8, { x: 0, y: 0, w: right.w, h: right.h }, right.w, right.h);
          RIG_PIVOTS.eyeR.x = right.scleraBBox.cx;
          RIG_PIVOTS.eyeR.y = right.scleraBBox.cy;
        }
      }

      if (layer.role === 'pupils' && layer.subParts) {
        const { left, right } = layer.subParts;
        if (left) {
          entry.subTex.pupilL = this._createTextureFromCanvas(left.canvas);
          if (left.highlightCanvas) entry.subTex.hiL = this._createTextureFromCanvas(left.highlightCanvas);
        }
        if (right) {
          entry.subTex.pupilR = this._createTextureFromCanvas(right.canvas);
          if (right.highlightCanvas) entry.subTex.hiR = this._createTextureFromCanvas(right.highlightCanvas);
        }
      }

      if (layer.role === 'brows_mouth' && layer.subParts) {
        const { browL, browR, mouth } = layer.subParts;
        if (browL) {
          entry.subTex.browL = this._createTextureFromCanvas(browL.canvas);
          entry.subMesh.browL = new PartMesh(gl, 6, 2, { x: 0, y: 0, w: browL.w, h: browL.h }, browL.w, browL.h);
          RIG_PIVOTS.browL.x = browL.cx;
          RIG_PIVOTS.browL.y = browL.cy;
        }
        if (browR) {
          entry.subTex.browR = this._createTextureFromCanvas(browR.canvas);
          entry.subMesh.browR = new PartMesh(gl, 6, 2, { x: 0, y: 0, w: browR.w, h: browR.h }, browR.w, browR.h);
          RIG_PIVOTS.browR.x = browR.cx;
          RIG_PIVOTS.browR.y = browR.cy;
        }
        if (mouth) {
          entry.subTex.mouth = this._createTextureFromCanvas(mouth.canvas);
          RIG_PIVOTS.mouth.x = mouth.cx;
          RIG_PIVOTS.mouth.y = mouth.cy;
        }
      }

      if (layer.role === 'accessories' && layer.subParts) {
        const { ribbon, catClip } = layer.subParts;
        if (ribbon) {
          entry.subTex.ribbon = this._createTextureFromCanvas(ribbon.canvas);
          entry.subMesh.ribbon = new PartMesh(gl, 8, 14, { x: 0, y: 0, w: ribbon.w, h: ribbon.h }, ribbon.w, ribbon.h);
          triSum += entry.subMesh.ribbon.triCount / 3;
          RIG_PIVOTS.ribbon.x = ribbon.pivotX;
          RIG_PIVOTS.ribbon.y = ribbon.pivotY;
        }
        if (catClip) {
          entry.subTex.catClip = this._createTextureFromCanvas(catClip.canvas);
          RIG_PIVOTS.catClip.x = catClip.cx;
          RIG_PIVOTS.catClip.y = catClip.cy;
        }
      }

      this.gpuLayers.set(layer.id, entry);
    }

    this.totalTriangles = Math.round(triSum);
  }

  setCameraPreset(presetId) {
    const p = CAMERA_PRESETS[presetId];
    if (!p) return;
    this.cameraPreset = presetId;
    this.camTarget.centerX = p.centerX;
    this.camTarget.centerY = p.centerY;
    this.camTarget.zoom = p.zoom;
    this.camTarget.panX = 0;
    this.camTarget.panY = 0;
    this.camTarget.userZoom = 1.0;
  }

  resetAlignment() {
    for (const l of this.layers) {
      l.offsetX = 0;
      l.offsetY = 0;
    }
    this.setCameraPreset(this.cameraPreset);
  }

  panBy(dxScreen, dyScreen) {
    const scale = this._getCurrentModelScale();
    if (scale <= 0) return;
    this.camTarget.panX = clamp(this.camTarget.panX - dxScreen / scale, -900, 900);
    this.camTarget.panY = clamp(this.camTarget.panY - dyScreen / scale, -900, 900);
  }

  zoomBy(factor) {
    this.camTarget.userZoom = clamp(this.camTarget.userZoom * factor, 0.55, 3.2);
  }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(300, Math.floor(rect.width * dpr));
    const h = Math.max(300, Math.floor(rect.height * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
      this.gl.viewport(0, 0, w, h);
    }
    if (this.pivotCanvas && (this.pivotCanvas.width !== w || this.pivotCanvas.height !== h)) {
      this.pivotCanvas.width = w;
      this.pivotCanvas.height = h;
    }
  }

  _getCurrentModelScale() {
    const baseFit = Math.min(this.canvas.width, this.canvas.height) / (this.modelSize * 0.96);
    return baseFit * this.camCur.zoom * this.camCur.userZoom;
  }

  /**
   * Convert viewport pointer (clientX, clientY) into 2048x2048 model coordinates and return semantic hit zone:
   *  - 'headpat'     (crown & cat ears)
   *  - 'cheek_left'  / 'cheek_right' (face cheeks)
   *  - 'body_boing'  (sailor torso, arms, skirt, thighs, tail)
   *  - null          (background)
   */
  hitTestZone(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const dpr = this.canvas.width / rect.width;
    const sx = (clientX - rect.left) * dpr;
    const sy = (clientY - rect.top) * dpr;
    const scale = this._getCurrentModelScale();
    if (scale <= 0) return null;

    const viewCenterX = this.camCur.centerX + this.camCur.panX;
    const viewCenterY = this.camCur.centerY + this.camCur.panY;
    const mx = viewCenterX + (sx - this.canvas.width * 0.5) / scale;
    const my = viewCenterY + (sy - this.canvas.height * 0.5) / scale;

    if (mx >= 770 && mx <= 1278 && my >= 110 && my <= 385) return { zone: 'headpat', mx, my };
    if (mx >= 835 && mx <= 1213 && my > 385 && my <= 620) {
      return { zone: mx < 1024 ? 'cheek_left' : 'cheek_right', mx, my };
    }
    if (mx >= 540 && mx <= 1510 && my > 620 && my <= 2035) return { zone: 'body_boing', mx, my };
    return null;
  }

  /** Spawn juicy floating hearts, stars, or elastic rings + cute reaction speech bubble at pointer! */
  spawnTouchBurst(clientX, clientY, kind, labelText = '') {
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = this.canvas.width / rect.width;
    const px = (clientX - rect.left) * dpr;
    const py = (clientY - rect.top) * dpr;

    const count = kind === 'headpat' ? 11 : kind === 'cheek' ? 9 : 8;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const spd = (75 + Math.random() * 145) * dpr;
      this._burstParticles.push({
        x: px,
        y: py,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - (kind === 'headpat' ? 95 : 55) * dpr,
        life: 0,
        maxLife: 0.72 + Math.random() * 0.35,
        size: (7 + Math.random() * 6) * dpr,
        shape: kind === 'headpat' ? (i % 2 === 0 ? 'heart' : 'star') : kind === 'cheek' ? 'star' : 'ring',
        color:
          kind === 'headpat'
            ? i % 2 === 0
              ? '#fb7185'
              : '#93c5fd'
            : kind === 'cheek'
            ? '#f472b6'
            : '#60a5fa',
      });
    }

    if (labelText) {
      this._speechBubble = {
        x: px,
        y: Math.max(84 * dpr, py - 38 * dpr),
        text: labelText,
        life: 0,
        maxLife: 1.55,
      };
    }
  }

  /* ---------- Core 3D & Body Rig Point Transformation Helpers ---------- */

  _buildRigContext(liveParams, physicsState) {
    const deg2rad = Math.PI / 180;
    const breath = physicsState.breath;
    const bodyRad = liveParams.bodyZ * deg2rad;
    const headRad = liveParams.angleZ * deg2rad;
    const yawNorm = liveParams.angleX / 30.0;   // -1..1
    const pitchNorm = liveParams.angleY / 30.0; // -1..1
    // True 3D spherical rotation angles around skull center (1024, 468, 0)
    const yawRad = yawNorm * 0.36;    // ±20.6° true 3D yaw at ±30° slider
    const pitchRad = pitchNorm * 0.30; // ±17.2° true 3D pitch at ±30° slider

    const jumpY = physicsState.jumpY || 0;
    const jumpSquash = clamp(jumpY * 0.00055, -0.025, 0.032);

    return {
      breath,
      breathY: -breath * 10.5,
      breathScaleX: (1.0 + breath * 0.0085) * (1.0 + jumpSquash),
      breathScaleY: (1.0 + breath * 0.0115) * (1.0 - jumpSquash),
      jumpY,
      hipSway: physicsState.hipSway || 0,
      chestCounter: physicsState.chestCounter || 0,
      cb: Math.cos(bodyRad),
      sb: Math.sin(bodyRad),
      ch: Math.cos(headRad),
      sh: Math.sin(headRad),
      cy: Math.cos(yawRad),
      sy: Math.sin(yawRad),
      cp: Math.cos(pitchRad),
      sp: Math.sin(pitchRad),
      yawNorm,
      pitchNorm,
      angleZNorm: liveParams.angleZ / 30.0,
      parallaxX: liveParams.angleX * 0.85,
      parallaxY: -liveParams.angleY * 0.65,
    };
  }

  /** Continuous S-Curve Vertical Spine Wave (pelvis sways, chest counter-sways, feet stay grounded!) */
  _spineWaveX(y, rig) {
    if (Math.abs(rig.hipSway) < 0.05 && Math.abs(rig.chestCounter) < 0.05) return 0;
    const footPin = smoothstep(2020, 1520, y);
    const hipPeak = smoothstep(1960, 1460, y) * (1.0 - smoothstep(1260, 860, y));
    const upperW = smoothstep(1280, 740, y);
    return (rig.hipSway * hipPeak + (rig.chestCounter * 0.62 + rig.hipSway * 0.16) * upperW) * footPin;
  }

  _transformBodyPoint(x, y, rig, extraX = 0, extraY = 0) {
    const waveX = this._spineWaveX(y, rig);
    const dx = (x + extraX + waveX - RIG_PIVOTS.body.x) * rig.breathScaleX;
    const dy = (y + extraY - RIG_PIVOTS.body.y) * rig.breathScaleY;
    return [
      RIG_PIVOTS.body.x + dx * rig.cb - dy * rig.sb,
      RIG_PIVOTS.body.y + rig.breathY + rig.jumpY + dx * rig.sb + dy * rig.cb,
    ];
  }

  /**
   * Continuous 3D skull/face ellipsoid depth Z(x, y) centered at (1024, 445).
   * Shared identically across face, eyes, brows, mouth, bangs, side hair, ears & back hair
   * so EVERY layer rotates as one solid 3D head sculpture with ZERO misalignment or bald gaps!
   */
  _headSphereZ(x, y) {
    const nx = (x - 1024.0) / 168.0;
    const ny = (y - 445.0) / 225.0;
    const r2 = nx * nx + ny * ny;
    const dome = Math.sqrt(Math.max(0.0, 1.0 - Math.min(1.0, r2)));
    return 18.0 + dome * 124.0;
  }

  /**
   * True 3D Spherical Head Projection: Pitch (X-axis) -> Yaw (Y-axis) -> Weak-Perspective -> Roll (Z-axis) -> Body!
   * Keeps skull centered directly above the neck spine (x = 1024), preserves exact eye-bangs & mouth-chin ratios,
   * foreshortens the far eye naturally inside the cheek profile, and tilts ears/back-hair in genuine 3D!
   */
  _projectHead3D(x, y, z, rig, extraX = 0, extraY = 0) {
    const dx = x + extraX - 1024.0;
    const dy = y + extraY - 468.0;

    // 1. 3D Pitch around X-axis (+pitch looks UP, -pitch looks DOWN)
    const y1 = dy * rig.cp - z * rig.sp;
    const z1 = dy * rig.sp + z * rig.cp;

    // 2. 3D Yaw around Y-axis (-yaw turns LEFT, +yaw turns RIGHT)
    const x2 = dx * rig.cy + z1 * rig.sy;
    const z2 = -dx * rig.sy + z1 * rig.cy;

    // 3. Natural weak-perspective camera foreshortening (focal length = 1850px)
    const persp = 1850.0 / (1850.0 - clamp(z2, -260.0, 260.0));
    const px = 1024.0 + x2 * persp;
    // Slight head-nod pivot settlement so chin stays gracefully anchored over neck when pitching up/down
    const py = 468.0 + y1 * persp + rig.pitchNorm * 7.5;

    // 4. 2D Head Roll (Angle Z) around neck pivot
    const rx = px - RIG_PIVOTS.neck.x;
    const ry = py - RIG_PIVOTS.neck.y;
    const hx = RIG_PIVOTS.neck.x + rx * rig.ch - ry * rig.sh;
    const hy = RIG_PIVOTS.neck.y + rx * rig.sh + ry * rig.ch;
    return this._transformBodyPoint(hx, hy, rig);
  }

  /* ---------- Per-Layer Mesh Vertex Deformers ---------- */

  _deformBackHair(mesh, rig, phys, ox, oy) {
    const rest = mesh.restPos;
    const out = mesh.deformedPos;
    const n = mesh.vertCount;
    const bhRot = clamp(phys.backHairMid * 0.0036, -0.16, 0.16);
    const cr = Math.cos(bhRot), sr = Math.sin(bhRot);
    const px0 = RIG_PIVOTS.backHair.x, py0 = RIG_PIVOTS.backHair.y;

    for (let i = 0; i < n; i++) {
      const idx = i * 2;
      let rx = rest[idx];
      let ry = rest[idx + 1];

      // Upper scalp (y < 320) stays pinned tightly behind skull; lower long hair flows freely with deep parallax!
      const flowW = smoothstep(280, 520, ry);
      const normY = clamp((ry - 340) / 1240, 0, 1);
      const midW = normY * (1.0 - normY * 0.35);
      const tipW = normY * normY;
      const swayX =
        flowW *
        (midW * phys.backHairMid * 1.15 +
          tipW * (phys.backHairTip * 1.35 + Math.sin(phys.windPhase - normY * 4.4) * (4.0 + Math.abs(phys.backHairTip) * 0.45)));
      const swayY = flowW * tipW * Math.cos(phys.windPhase * 0.85 - normY * 3.0) * 4.5;

      // Apply spring swing progressively only below the crown so scalp NEVER detaches from head!
      const dx = rx - px0;
      const dy = ry - py0;
      const rotX = px0 + dx * cr - dy * sr;
      const rotY = py0 + dx * sr + dy * cr;
      rx = lerp(rx, rotX, flowW) + swayX;
      ry = lerp(ry, rotY, flowW) + swayY;

      const baseZ = this._headSphereZ(rx, ry) - 10.0;
      const z = lerp(baseZ, -135.0, flowW);
      const pt = this._projectHead3D(rx, ry, z, rig, ox, oy);
      out[idx] = pt[0];
      out[idx + 1] = pt[1];
    }
    mesh.uploadDeformed();
  }

  _deformBody(mesh, rig, live, phys, ox, oy) {
    const rest = mesh.restPos;
    const out = mesh.deformedPos;
    const n = mesh.vertCount;

    for (let i = 0; i < n; i++) {
      const idx = i * 2;
      let rx = rest[idx];
      let ry = rest[idx + 1];

      // 0. Unified Neck flexes smoothly under chin when head turns/tilts (LangCore style!)
      if (ry < 710 && rx > 930 && rx < 1118) {
        const neckFlex = smoothstep(705, 585, ry);
        rx += rig.parallaxX * 0.22 * neckFlex + live.angleZ * 0.45 * neckFlex;
        ry += rig.parallaxY * 0.16 * neckFlex;
      }

      // 1. Ribcage & Chest subtle breathing volume expansion (y: 720..1180)
      const chestW = smoothstep(660, 860, ry) * (1.0 - smoothstep(1100, 1260, ry));
      rx += (rx - 1024) * chestW * phys.breath * 0.016;
      ry -= chestW * phys.breath * 5.5;

      // 2. Gentle Arm & Sleeve Sway (left sleeve x < 790, right sleeve x > 1255, y: 740..1720)
      const armY = smoothstep(740, 1080, ry) * (1.0 - smoothstep(1680, 1780, ry));
      if (rx < 810 && armY > 0.01) {
        const armW = smoothstep(810, 640, rx) * armY;
        const swing = Math.sin(phys.windPhase * 0.45) * 6.5 - live.bodyZ * 0.9 + phys.skirtSway * 0.22;
        rx += swing * armW;
        ry += Math.abs(swing) * 0.25 * armW;
      } else if (rx > 1240 && ry < 1690 && armY > 0.01) {
        const armW = smoothstep(1240, 1410, rx) * armY;
        const swing = Math.sin(phys.windPhase * 0.45 + 0.6) * 6.5 - live.bodyZ * 0.9 + phys.skirtSway * 0.22;
        rx += swing * armW;
        ry += Math.abs(swing) * 0.25 * armW;
      }

      // 3. Skirt Hem & Waist Ribbon Soft Cloth Flutter (y: 1180..1760, x: 560..1460)
      const skirtY = smoothstep(1160, 1680, ry) * (1.0 - smoothstep(1730, 1810, ry));
      if (skirtY > 0.01 && rx > 520 && rx < 1500) {
        const wave = Math.sin(phys.windPhase * 0.95 + (rx - 1024) * 0.0065) * 6.5;
        rx += (phys.skirtSway * 0.95 + wave) * skirtY;
        ry += Math.sin(phys.windPhase * 1.1 + rx * 0.008) * 2.8 * skirtY;
      }

      // 4. Independent Expressive Cat Tail Wagging (bottom-right: x > 1245, y > 1680) — ZERO SEAM!
      if (rx > 1235 && ry > 1680) {
        const tailX = smoothstep(1245, 1340, rx);
        const tailY = smoothstep(1680, 1755, ry);
        const tailBaseW = tailX * tailY;
        if (tailBaseW > 0.005) {
          const dist = Math.hypot(rx - RIG_PIVOTS.tail.x, ry - RIG_PIVOTS.tail.y);
          const tipFactor = clamp(dist / 360.0, 0, 1.2);
          const wagAng = clamp(phys.catTail * 0.0075, -0.32, 0.32) * tailBaseW * tipFactor;
          const cw = Math.cos(wagAng), sw = Math.sin(wagAng);
          const tdx = rx - RIG_PIVOTS.tail.x;
          const tdy = ry - RIG_PIVOTS.tail.y;
          rx = RIG_PIVOTS.tail.x + tdx * cw - tdy * sw;
          ry = RIG_PIVOTS.tail.y + tdx * sw + tdy * cw;
        }
      }

      const pt = this._transformBodyPoint(rx, ry, rig, ox - rig.parallaxX * 0.14, oy);
      out[idx] = pt[0];
      out[idx + 1] = pt[1];
    }
    mesh.uploadDeformed();
  }

  _deformFace(mesh, rig, live, phys, ox, oy, hasSeparateEars = false) {
    const rest = mesh.restPos;
    const out = mesh.deformedPos;
    const n = mesh.vertCount;
    const earDroopRad = live.earDroop * 0.24 - phys.catEars * 0.0085;

    for (let i = 0; i < n; i++) {
      const idx = i * 2;
      let rx = rest[idx];
      let ry = rest[idx + 1];

      // 1. Legacy inline cat ear warp (only used for 8-layer models; 14-layer models rig 05_cat_ears independently!)
      if (!hasSeparateEars && ry < 350) {
        const earTopW = smoothstep(348, 250, ry);
        if (rx < 965) {
          const leftW = smoothstep(965, 890, rx) * earTopW;
          if (leftW > 0.005) {
            const ang = -earDroopRad * leftW;
            const ce = Math.cos(ang), se = Math.sin(ang);
            const ex = rx - 920, ey = ry - 275;
            rx = 920 + ex * ce - ey * se;
            ry = 275 + ex * se + ey * ce;
          }
        } else if (rx > 1082) {
          const rightW = smoothstep(1082, 1158, rx) * earTopW;
          if (rightW > 0.005) {
            const ang = earDroopRad * rightW;
            const ce = Math.cos(ang), se = Math.sin(ang);
            const ex = rx - 1128, ey = ry - 275;
            rx = 1128 + ex * ce - ey * se;
            ry = 275 + ex * se + ey * ce;
          }
        }
      }

      // 2. Real WebGL2 Radial Cheek Puff Deformation (鼓腮害羞!)
      if (live.cheekPuff > 0.01) {
        const dL = Math.hypot((rx - 906) / 86, (ry - 525) / 74);
        if (dL < 1.0) {
          const w = (1.0 - dL * dL);
          rx -= w * w * 24.0 * live.cheekPuff;
          ry += w * w * 6.0 * live.cheekPuff;
        }
        const dR = Math.hypot((rx - 1142) / 86, (ry - 524) / 74);
        if (dR < 1.0) {
          const w = (1.0 - dR * dR);
          rx += w * w * 24.0 * live.cheekPuff;
          ry += w * w * 6.0 * live.cheekPuff;
        }
      }

      // 3. True 3D spherical face mesh — crown, cheeks, and chin rotate solidly with eyes & mouth!
      const z = this._headSphereZ(rx, ry);
      const ptHead = this._projectHead3D(rx, ry, z, rig, ox, oy);
      out[idx] = ptHead[0];
      out[idx + 1] = ptHead[1];
    }
    mesh.uploadDeformed();
  }

  _deformFrontHair(mesh, rig, phys, ox, oy) {
    const rest = mesh.restPos;
    const out = mesh.deformedPos;
    const n = mesh.vertCount;
    const fhRot = clamp(phys.frontHair * 0.0038, -0.12, 0.12);
    const cr = Math.cos(fhRot), sr = Math.sin(fhRot);
    const px0 = RIG_PIVOTS.frontHair.x, py0 = RIG_PIVOTS.frontHair.y;

    for (let i = 0; i < n; i++) {
      const idx = i * 2;
      let rx = rest[idx];
      let ry = rest[idx + 1];

      // Gently hug the crown & temples (+8px up at top, 1.035x width) so 02_face bald skull NEVER peeks out!
      const crownHug = smoothstep(340, 170, ry);
      ry -= crownHug * 8.5;
      rx = 1024 + (rx - 1024) * (1.0 + crownHug * 0.038);

      // Crown roots (y <= 275) stay 100% locked to skull; only lower bangs & side locks sway & float forward!
      const freeW = smoothstep(265, 420, ry);
      const normY = clamp((ry - 265) / 520, 0, 1);
      const isSide = smoothstep(80, 165, Math.abs(rx - 1024));
      const sway =
        freeW *
        normY *
        normY *
        (lerp(phys.frontHair * 0.95, phys.sideHair * 1.4, isSide) +
          Math.sin(phys.windPhase + 0.6 - normY * 3.8) * (2.5 + Math.abs(phys.sideHair) * 0.3));

      const dx = rx - px0;
      const dy = ry - py0;
      const rotX = px0 + dx * cr - dy * sr;
      const rotY = py0 + dx * sr + dy * cr;
      rx = lerp(rx, rotX, freeW) + sway;
      ry = lerp(ry, rotY, freeW);

      // True 3D bangs floating smoothly in front of the forehead/skull sphere (crown glued, tips +20px forward!)
      const z = this._headSphereZ(rx, ry) + lerp(6.0, 22.0, freeW);
      const pt = this._projectHead3D(rx, ry, z, rig, ox, oy);
      out[idx] = pt[0];
      out[idx + 1] = pt[1];
    }
    mesh.uploadDeformed();
  }

  _deformRibbon(mesh, ribbonSub, rig, phys, ox, oy) {
    const rest = mesh.restPos;
    const out = mesh.deformedPos;
    const n = mesh.vertCount;
    // Clamp positive inward swing so left ribbon tails drape cleanly outside the sailor collar on Angle Z = +30°!
    const ribRad = clamp(phys.ribbonAngle * 0.0072, -0.32, 0.13);
    const cr = Math.cos(ribRad), sr = Math.sin(ribRad);
    const px0 = ribbonSub.pivotX, py0 = ribbonSub.pivotY;
    const collarClearX = -Math.max(0, rig.angleZNorm) * 26.0;

    for (let i = 0; i < n; i++) {
      const idx = i * 2;
      let mx = ribbonSub.x + rest[idx];
      let my = ribbonSub.y + rest[idx + 1];

      const normY = clamp((my - (py0 + 42)) / Math.max(1, ribbonSub.h - 42), 0, 1);
      const flutter = normY * normY * (phys.ribbonWave * 1.2) * Math.sin(phys.windPhase * 1.18 - normY * 4.0);

      const dx = mx - px0;
      const dy = my - py0;
      mx = px0 + dx * cr - dy * sr + flutter + collarClearX * normY;
      my = py0 + dx * sr + dy * cr;

      const z = lerp(this._headSphereZ(mx, my) + 12.0, 48.0, normY);
      const pt = this._projectHead3D(mx, my, z, rig, ox, oy);
      out[idx] = pt[0];
      out[idx + 1] = pt[1];
    }
    mesh.uploadDeformed();
  }

  _deformBrow(mesh, browSub, isLeft, rig, live, ox, oy) {
    const rest = mesh.restPos;
    const out = mesh.deformedPos;
    const n = mesh.vertCount;
    const shiftY = -live.browY * 16;
    const tiltRad = (isLeft ? -1 : 1) * live.browAngle * 14 * (Math.PI / 180);
    const ct = Math.cos(tiltRad), st = Math.sin(tiltRad);

    for (let i = 0; i < n; i++) {
      const idx = i * 2;
      const lx = rest[idx] - browSub.w * 0.5;
      const ly = rest[idx + 1] - browSub.h * 0.5;
      const nx = clamp(lx / Math.max(1, browSub.w * 0.5), -1, 1);
      const archY = -(1.0 - nx * nx) * live.browCurve * 9.5;
      const rx = browSub.cx + lx * ct - (ly + archY) * st;
      const ry = browSub.cy + shiftY + lx * st + (ly + archY) * ct;

      const pt = this._projectHead3D(rx, ry, this._headSphereZ(rx, ry) + 8.0, rig, ox, oy);
      out[idx] = pt[0];
      out[idx + 1] = pt[1];
    }
    mesh.uploadDeformed();
  }

  /* ---------- Fine-Split Dedicated Layer Deformers (14-Layer Commercial Rig!) ---------- */

  _deformCatTail(mesh, tailSub, rig, phys, ox, oy) {
    const rest = mesh.restPos;
    const out = mesh.deformedPos;
    const n = mesh.vertCount;
    const px0 = tailSub.pivotX, py0 = tailSub.pivotY;
    const baseWag = clamp(phys.catTail * 0.0095, -0.38, 0.38);

    for (let i = 0; i < n; i++) {
      const idx = i * 2;
      let mx = tailSub.x + rest[idx];
      let my = tailSub.y + rest[idx + 1];
      const dist = Math.hypot(mx - px0, my - py0);
      const t = clamp(dist / Math.max(1, tailSub.w * 0.95), 0, 1.3);
      // Smooth whip-like curve bending more strongly toward the fluffy curled tail tip!
      const ang = baseWag * (0.28 + 0.85 * t) + Math.sin(phys.tailPhase - t * 2.4) * 0.075 * t;
      const cw = Math.cos(ang), sw = Math.sin(ang);
      const dx = mx - px0, dy = my - py0;
      mx = px0 + dx * cw - dy * sw;
      my = py0 + dx * sw + dy * cw;
      const pt = this._transformBodyPoint(mx, my, rig, ox - rig.parallaxX * 0.16, oy);
      out[idx] = pt[0];
      out[idx + 1] = pt[1];
    }
    mesh.uploadDeformed();
  }

  _deformUpperTorso(mesh, rig, live, phys, ox, oy) {
    const rest = mesh.restPos;
    const out = mesh.deformedPos;
    const n = mesh.vertCount;
    for (let i = 0; i < n; i++) {
      const idx = i * 2;
      let rx = rest[idx];
      let ry = rest[idx + 1];

      // Unified neck stays solidly anchored on the spine under the turned chin (no giraffe stretch or right-edge pop!)
      if (ry < 705 && rx > 930 && rx < 1118) {
        const neckFlex = smoothstep(700, 575, ry);
        rx += rig.yawNorm * 11.0 * neckFlex + live.angleZ * 0.42 * neckFlex;
        ry += -rig.pitchNorm * 10.0 * neckFlex;
      }

      // Natural ribcage breathing expansion
      const chestW = smoothstep(660, 860, ry) * (1.0 - smoothstep(1100, 1200, ry));
      rx += (rx - 1024) * chestW * phys.breath * 0.018;
      ry -= chestW * phys.breath * 6.0;

      // Soft-body independent bust spring bounce (smooth radial Gaussian kernel, zero collar/hem seam!)
      if (Math.abs(phys.bustY) > 0.05 || Math.abs(phys.bustX) > 0.05) {
        const bdx = (rx - 1024.0) / 118.0;
        const bdy = (ry - 968.0) / 96.0;
        const r2 = bdx * bdx + bdy * bdy;
        if (r2 < 2.2) {
          const bw = Math.exp(-r2 * 1.45) * smoothstep(825, 895, ry) * (1.0 - smoothstep(1060, 1135, ry));
          rx += phys.bustX * bw * 1.1;
          ry += phys.bustY * bw * 1.35;
        }
      }

      const pt = this._transformBodyPoint(rx, ry, rig, ox - rig.parallaxX * 0.12, oy);
      out[idx] = pt[0];
      out[idx + 1] = pt[1];
    }
    mesh.uploadDeformed();
  }

  _deformLowerLegs(mesh, rig, ox, oy) {
    const rest = mesh.restPos;
    const out = mesh.deformedPos;
    const n = mesh.vertCount;
    for (let i = 0; i < n; i++) {
      const idx = i * 2;
      const rx = rest[idx];
      const ry = rest[idx + 1];
      // Progressively ground lower thighs/socks at bottom frame edge so Body Z, Hip Wave & Boing Jump
      // keep the upper thighs/hips dynamic WITHOUT lifting the cropped leg bottom into mid-air!
      const swayW = smoothstep(2028, 1420, ry);
      const waveX = this._spineWaveX(ry, rig);
      const bx = RIG_PIVOTS.body.x;
      const by = RIG_PIVOTS.body.y;
      const dx = (rx + ox + waveX - rig.parallaxX * 0.08 - bx) * lerp(1.0, rig.breathScaleX, swayW);
      const dy = (ry + oy - by) * lerp(1.0, rig.breathScaleY, swayW);
      const ang = Math.atan2(rig.sb, rig.cb) * swayW;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      out[idx] = bx + dx * ca - dy * sa;
      out[idx + 1] = by + (rig.breathY + rig.jumpY) * swayW + dx * sa + dy * ca;
    }
    mesh.uploadDeformed();
  }

  _deformSkirt(mesh, rig, phys, ox, oy) {
    const rest = mesh.restPos;
    const out = mesh.deformedPos;
    const n = mesh.vertCount;
    for (let i = 0; i < n; i++) {
      const idx = i * 2;
      let rx = rest[idx];
      let ry = rest[idx + 1];

      const normY = clamp((ry - 1150) / 760, 0, 1);
      const flareW = normY * normY;
      // Independent multi-wave cloth swing & waist ribbon flutter (zero leg pulling!)
      const wave = Math.sin(phys.windPhase * 1.05 + (rx - 1024) * 0.0075 - normY * 2.2) * (7.5 + Math.abs(phys.skirtSway) * 0.25);
      rx += (phys.skirtSway * 1.45 + wave) * flareW;
      ry += Math.cos(phys.windPhase * 0.9 + (rx - 1024) * 0.008) * 3.8 * flareW;

      const pt = this._transformBodyPoint(rx, ry, rig, ox - rig.parallaxX * 0.14, oy);
      out[idx] = pt[0];
      out[idx + 1] = pt[1];
    }
    mesh.uploadDeformed();
  }

  _deformArm(mesh, armSub, isLeft, rig, phys, ox, oy) {
    const rest = mesh.restPos;
    const out = mesh.deformedPos;
    const n = mesh.vertCount;
    const px0 = armSub.pivotX, py0 = armSub.pivotY;
    const springVal = isLeft ? phys.armL : phys.armR;
    // Positive armSwing rotates Left arm clockwise (+outward) and Right arm counter-clockwise (-outward)!
    const sign = isLeft ? 1 : -1;
    const outwardAmt = clamp(springVal * 0.0135, -0.26, 0.24);
    const rotAng = sign * outwardAmt;
    const shoulderLift = -phys.breath * 4.8;
    // Pull top shoulder cap gently inward into sailor collar during outward swing -> ZERO armpit seam/gap!
    const collarTuckX = sign * Math.max(0, outwardAmt) * 26.0;

    for (let i = 0; i < n; i++) {
      const idx = i * 2;
      let mx = armSub.x + rest[idx];
      let my = armSub.y + rest[idx + 1];

      const normY = clamp((my - py0) / Math.max(1, armSub.h), 0, 1);
      // Smoothly ramp arm rotation from 0.25 at shoulder top cap to 1.0 below armpit so cap stays nested inside collar!
      const capRamp = lerp(0.28, 1.0, smoothstep(0.0, 0.16, normY));
      const localAng = rotAng * capRamp;
      const cr = Math.cos(localAng), sr = Math.sin(localAng);

      const dx = mx - px0;
      const dy = my - py0;
      const wristLag = Math.sin(phys.windPhase * 0.6 + (isLeft ? 0 : 0.7)) * 4.5 * normY * normY;
      const tuckW = 1.0 - smoothstep(0.0, 0.32, normY);
      mx = px0 + dx * cr - dy * sr + wristLag + collarTuckX * tuckW;
      my = py0 + dx * sr + dy * cr + shoulderLift;

      const pt = this._transformBodyPoint(mx, my, rig, ox - rig.parallaxX * 0.12, oy);
      out[idx] = pt[0];
      out[idx + 1] = pt[1];
    }
    mesh.uploadDeformed();
  }

  _deformCatEar(mesh, earSub, isLeft, rig, live, phys, ox, oy) {
    const rest = mesh.restPos;
    const out = mesh.deformedPos;
    const n = mesh.vertCount;
    const px0 = earSub.pivotX, py0 = earSub.pivotY;
    const springVal = isLeft ? phys.earL : phys.earR;
    const sign = isLeft ? -1 : 1;
    // Dramatic expressive airplane-ear droop (up to ~44°) + subtle ear flattening while root stays tucked behind bangs!
    const rawDroop = clamp(live.earDroop * 0.76 - springVal * 0.018, -0.34, 0.80);
    const droopRad = sign * rawDroop;
    const cr = Math.cos(droopRad), sr = Math.sin(droopRad);
    const posDroop = Math.max(0, live.earDroop);
    const earFlat = 1.0 - posDroop * 0.13;
    const slideX = sign * posDroop * 6.5;
    const slideY = posDroop * 10.5;

    for (let i = 0; i < n; i++) {
      const idx = i * 2;
      let mx = earSub.x + rest[idx];
      let my = earSub.y + rest[idx + 1];

      const dist = Math.hypot(mx - px0, my - py0);
      const tipW = clamp(dist / Math.max(1, earSub.h * 0.90), 0, 1.15);
      const dx = mx - px0;
      const dy = (my - py0) * lerp(1.0, earFlat, tipW);
      const rx = px0 + dx * cr - dy * sr;
      const ry = py0 + dx * sr + dy * cr;
      mx = lerp(mx, rx, 0.45 + 0.55 * tipW) + slideX * tipW;
      my = lerp(my, ry, 0.45 + 0.55 * tipW) + slideY * tipW;

      // Cat ears sit on top-back of skull (z ≈ -18) so far ear tucks back on yaw & ears tip naturally on pitch!
      const z = this._headSphereZ(mx, my) - 36.0;
      const pt = this._projectHead3D(mx, my, z, rig, ox, oy);
      out[idx] = pt[0];
      out[idx + 1] = pt[1];
    }
    mesh.uploadDeformed();
  }

  _deformSideHair(mesh, sideSub, isLeft, rig, phys, ox, oy) {
    const rest = mesh.restPos;
    const out = mesh.deformedPos;
    const n = mesh.vertCount;
    const px0 = sideSub.pivotX, py0 = sideSub.pivotY;
    const springVal = isLeft ? phys.sideHairL : phys.sideHairR;
    const rot = clamp(springVal * 0.0068, -0.22, 0.22);
    const cr = Math.cos(rot), sr = Math.sin(rot);

    for (let i = 0; i < n; i++) {
      const idx = i * 2;
      let mx = sideSub.x + rest[idx];
      let my = sideSub.y + rest[idx + 1];

      // Upper temple roots stay 100% locked to skull sphere; hanging cheek locks flow naturally in 3D!
      const freeW = smoothstep(260, 420, my);
      const normY = clamp((my - 260) / Math.max(1, sideSub.h - 80), 0, 1);
      const wave =
        freeW *
        normY *
        normY *
        (springVal * 1.45 + Math.sin(phys.windPhase + (isLeft ? 0.3 : 1.1) - normY * 3.8) * (4.0 + Math.abs(springVal) * 0.38));

      const dx = mx - px0, dy = my - py0;
      const rotX = px0 + dx * cr - dy * sr;
      const rotY = py0 + dx * sr + dy * cr;
      mx = lerp(mx, rotX, freeW) + wave;
      my = lerp(my, rotY, freeW);

      const z = lerp(this._headSphereZ(mx, my) + 6.0, 74.0, freeW);
      const pt = this._projectHead3D(mx, my, z, rig, ox, oy);
      out[idx] = pt[0];
      out[idx + 1] = pt[1];
    }
    mesh.uploadDeformed();
  }

  /* ---------- Subdivided 6x6 Curved Mesh Helper (for FaceFX, Pupils, Headtops, Props) ---------- */

  _drawQuadTransformed(tex, x0, y0, w, h, transformFn, alpha = 1.0, maskDiscard = 0) {
    const gl = this.gl;
    const rest = this.quadMesh.restPos;
    const out = this.quadMesh.deformedPos;
    const n = this.quadMesh.vertCount;
    for (let i = 0; i < n; i++) {
      const idx = i * 2;
      const pt = transformFn(x0 + rest[idx] * w, y0 + rest[idx + 1] * h);
      out[idx] = pt[0];
      out[idx + 1] = pt[1];
    }
    this.quadMesh.uploadDeformed();

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.dummyTex);

    gl.uniform1f(this.meshLoc.uAlpha, alpha);
    gl.uniform1i(this.meshLoc.uStockingMode, 0);
    gl.uniform1f(this.meshLoc.uBlush, 0.0);
    gl.uniform1f(this.meshLoc.uChinShadowStrength, 0.0);
    gl.uniform1i(this.meshLoc.uMaskDiscard, maskDiscard);

    gl.bindVertexArray(this.quadMesh.vao);
    gl.drawElements(gl.TRIANGLES, this.quadMesh.triCount, gl.UNSIGNED_SHORT, 0);
  }

  /**
   * Render one eye using TRUE WebGL2 Stencil Buffer Clipping:
   *   1. Draw scaled white Sclera -> writes 1 to Stencil Buffer
   *   2. Draw Pupil Iris + Bouncy Jelly-Eye Highlights + Starry/Heart/Dizzy Effects clipped by Stencil == 1!
   *   3. Draw Eyelashes cleanly above!
   */
  _renderWebGLStencilEye(sideKey, eyeSub, pupilSub, eyeGpu, pupilGpu, eyeOpen, eyeSmile, live, phys, rig, time, ox, oy, layerAlpha, showPupil) {
    if (!eyeSub || !eyeGpu) return;
    const gl = this.gl;
    const isLeft = sideKey === 'left';
    const sb = eyeSub.scleraBBox;
    const closeAmt = 1.0 - clamp(eyeOpen, 0, 1);
    const scaleY = Math.max(0.04, eyeOpen);
    // Lower lid stays mostly stationary while upper lid lowers smoothly to meet it
    const blinkAnchorY = sb.y + sb.h * 0.68;
    const widthScale = 1.0 + closeAmt * 0.03;
    const lashSquash = lerp(1.0, 0.56, closeAmt);

    const headMap = (x, y) => this._projectHead3D(x, y, this._headSphereZ(x, y) + 6.0, rig, ox, oy);

    // Unified curved eyelid warp shared identically by BOTH scleraMesh and lashMesh!
    const warpEyeMesh = (mesh) => {
      const rest = mesh.restPos;
      const out = mesh.deformedPos;
      const n = mesh.vertCount;
      for (let i = 0; i < n; i++) {
        const idx = i * 2;
        const mx = eyeSub.x + rest[idx];
        const my = eyeSub.y + rest[idx + 1];
        const nx = clamp((mx - sb.cx) / Math.max(1, sb.w * 0.5), -1, 1);
        // Smooth upper eyelid arch avoiding outer corner thickening when half-closed
        const archTop = sb.y + nx * nx * (sb.h * 0.19);
        const lx = sb.cx + (mx - sb.cx) * widthScale;
        let ly;
        if (my < archTop) {
          const topDrop = (blinkAnchorY - archTop) * (1.0 - scaleY);
          ly = archTop + topDrop + (my - archTop) * lashSquash;
        } else {
          ly = blinkAnchorY + (my - blinkAnchorY) * scaleY;
        }
        const pt = headMap(lx, ly);
        out[idx] = pt[0];
        out[idx + 1] = pt[1];
      }
      mesh.uploadDeformed();
    };

    const drawEyeMesh = (mesh, tex, alpha, maskDiscard) => {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.dummyTex);
      gl.uniform1f(this.meshLoc.uAlpha, alpha);
      gl.uniform1i(this.meshLoc.uStockingMode, 0);
      gl.uniform1f(this.meshLoc.uBlush, 0.0);
      gl.uniform1f(this.meshLoc.uChinShadowStrength, 0.0);
      gl.uniform1i(this.meshLoc.uMaskDiscard, maskDiscard);
      gl.bindVertexArray(mesh.vao);
      gl.drawElements(gl.TRIANGLES, mesh.triCount, gl.UNSIGNED_SHORT, 0);
    };

    const scleraTex = isLeft ? eyeGpu.subTex.scleraL : eyeGpu.subTex.scleraR;
    const scleraMesh = isLeft ? eyeGpu.subMesh?.scleraL : eyeGpu.subMesh?.scleraR;
    const lashTex = isLeft ? eyeGpu.subTex.lashL : eyeGpu.subTex.lashR;
    const lashMesh = isLeft ? eyeGpu.subMesh?.lashL : eyeGpu.subMesh?.lashR;
    const pupilTex = isLeft ? pupilGpu?.subTex?.pupilL : pupilGpu?.subTex?.pupilR;
    const hiTex = isLeft ? pupilGpu?.subTex?.hiL : pupilGpu?.subTex?.hiR;

    // 1. Stencil-clipped Sclera + Iris + Jelly Highlights + Special Effects
    if (eyeOpen > 0.06 && scleraTex && scleraMesh) {
      const eyeAlpha = clamp((eyeOpen - 0.06) / 0.14, 0, 1) * layerAlpha;

      // CRITICAL: Enable stencilMask(0xff) BEFORE gl.clear(STENCIL_BUFFER_BIT)!
      // Otherwise previous eye's stencilMask(0x00) blocks clearing and leaves stale full-open mask!
      gl.enable(gl.STENCIL_TEST);
      gl.stencilMask(0xff);
      gl.clearStencil(0);
      gl.clear(gl.STENCIL_BUFFER_BIT);
      gl.stencilFunc(gl.ALWAYS, 1, 0xff);
      gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);

      warpEyeMesh(scleraMesh);
      drawEyeMesh(scleraMesh, scleraTex, eyeAlpha, 1);

      // Clip iris, highlights & special eye FX strictly inside the freshly rendered sclera stencil == 1
      gl.stencilFunc(gl.EQUAL, 1, 0xff);
      gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);
      gl.stencilMask(0x00);

      if (showPupil && pupilSub && pupilTex) {
        const pxShift = live.eyeBallX * 16 + phys.jellyEyeX * 1.15;
        const pyShift = live.eyeBallY * 11 + phys.jellyEyeY * 1.15;
        const jellySquishX = 1.0 + clamp(Math.abs(phys.jellyEyeX) * 0.015, 0, 0.09);
        const jellySquishY = 1.0 + clamp(Math.abs(phys.jellyEyeY) * 0.015, 0, 0.09);
        const pupilScaleY = lerp(1.0, Math.max(0.72, scaleY), 0.18) * jellySquishY;
        const pupilShiftY = (blinkAnchorY - pupilSub.cy) * (1.0 - scaleY) * 0.25;

        const pupilMap = (x, y) => {
          const px = pupilSub.cx + (x - pupilSub.cx) * jellySquishX + pxShift;
          const py = pupilSub.cy + (y - pupilSub.cy) * pupilScaleY + pyShift + pupilShiftY;
          return headMap(px, py);
        };

        this._drawQuadTransformed(pupilTex, pupilSub.x, pupilSub.y, pupilSub.w, pupilSub.h, pupilMap, eyeAlpha, 0);

        if (hiTex) {
          const hiMap = (x, y) => {
            const px = pupilSub.cx + (x - pupilSub.cx) + pxShift + phys.jellyEyeX * 2.1;
            const py = pupilSub.cy + (y - pupilSub.cy) + pyShift + pupilShiftY + phys.jellyEyeY * 2.1;
            return headMap(px, py);
          };
          this._drawQuadTransformed(hiTex, pupilSub.x, pupilSub.y, pupilSub.w, pupilSub.h, hiMap, eyeAlpha * 0.9, 0);
        }

        const fxCx = pupilSub.cx + pxShift;
        const fxCy = pupilSub.cy + pyShift + pupilShiftY;

        if (live.starryEye > 0.04) {
          const pulse = 1.0 + Math.sin(time * 6.5) * 0.09;
          const sz = 33 * pulse;
          const starMap = (x, y) => headMap(fxCx + (x - 50) * (sz / 50), fxCy + (y - 50) * (sz / 50));
          this._drawQuadTransformed(this.texStarryEye, 0, 0, 100, 100, starMap, live.starryEye * eyeAlpha, 0);
        }

        if (live.heartEye > 0.04) {
          const pulse = 1.0 + Math.sin(time * 5.2) * 0.09;
          const sz = 28 * pulse;
          const heartMap = (x, y) => headMap(fxCx + (x - 50) * (sz / 50), fxCy + (y - 50) * (sz / 50));
          this._drawQuadTransformed(this.texHeartEye, 0, 0, 100, 100, heartMap, live.heartEye * eyeAlpha, 0);
        }

        if (live.dizzyEye > 0.04) {
          const spin = time * (isLeft ? 5.8 : -5.8);
          const cs = Math.cos(spin), ss = Math.sin(spin);
          const sz = 42;
          const dizzyMap = (x, y) => {
            const dx = (x - 50) * (sz / 50);
            const dy = (y - 50) * (sz / 50);
            return headMap(fxCx + dx * cs - dy * ss, fxCy + dx * ss + dy * cs);
          };
          this._drawQuadTransformed(this.texDizzyEye, 0, 0, 100, 100, dizzyMap, live.dizzyEye * eyeAlpha, 0);
        }
      }

      gl.stencilMask(0xff);
      gl.disable(gl.STENCIL_TEST);
    }

    // 2. Eyelashes deformed by the EXACT SAME unified curved warp as sclera!
    const lashAlpha = clamp((eyeOpen - 0.06) / 0.14, 0, 1) * layerAlpha;
    if (lashAlpha > 0.01 && lashTex && lashMesh) {
      warpEyeMesh(lashMesh);
      drawEyeMesh(lashMesh, lashTex, lashAlpha, 0);
    }
  }

  /**
   * Paint crisp anime closed/smile eyelashes, glistening tears, multi-emotion mouth,
   * and face-anchored props (glasses, cheek sticker) onto the compact 420x320 Face FX texture
   * (drawn BEFORE front bangs so hair falls naturally over eyelashes & glasses!).
   */
  _updateFaceFxCanvas(live, eyeLayer, bmLayer, mouthOpenLayer, time) {
    const ctx = this.faceFxCtx;
    const reg = this.faceFxRegion;
    ctx.clearRect(0, 0, reg.w, reg.h);
    ctx.save();
    ctx.translate(-reg.x, -reg.y);

    // 1. Closed / Smiling Eyelash Arcs + Teardrops for Left & Right Eyes
    if (eyeLayer?.visible && eyeLayer.subParts) {
      const sides = [
        { key: 'left', sub: eyeLayer.subParts.left, open: live.eyeLOpen, smile: live.eyeLSmile },
        { key: 'right', sub: eyeLayer.subParts.right, open: live.eyeROpen, smile: live.eyeRSmile },
      ];
      for (const s of sides) {
        if (!s.sub) continue;
        const sb = s.sub.scleraBBox;
        const isLeft = s.key === 'left';

        // Closed / Smiling lash arc cleanly crossfades ONLY when eyeOpen < 0.22 (zero double-lash overlap!)
        if (s.open < 0.22) {
          const closedAlpha = clamp((0.22 - s.open) / 0.15, 0, 1);
          const wHalf = sb.w * 0.56;
          const isHappy = s.smile > 0.4;
          const arcY = sb.y + sb.h * (isHappy ? 0.54 : 0.66);
          const curveDir = isHappy ? -1 : 1;
          const curveDepth = sb.h * (isHappy ? 0.35 : 0.18);

          ctx.save();
          ctx.globalAlpha = closedAlpha;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';

          ctx.strokeStyle = 'rgba(130, 88, 92, 0.35)';
          ctx.lineWidth = 7.5;
          ctx.beginPath();
          ctx.moveTo(sb.cx - wHalf, arcY + 3);
          ctx.quadraticCurveTo(sb.cx, arcY + curveDir * curveDepth + 3, sb.cx + wHalf, arcY + 3);
          ctx.stroke();

          ctx.strokeStyle = '#39232a';
          ctx.lineWidth = 6.2;
          ctx.beginPath();
          ctx.moveTo(sb.cx - wHalf, arcY);
          ctx.quadraticCurveTo(sb.cx, arcY + curveDir * curveDepth, sb.cx + wHalf, arcY);
          ctx.stroke();

          const outerX = isLeft ? sb.cx - wHalf : sb.cx + wHalf;
          const flickDir = isLeft ? -1 : 1;
          ctx.lineWidth = 4.0;
          ctx.beginPath();
          ctx.moveTo(outerX, arcY);
          ctx.lineTo(outerX + flickDir * 9, arcY - 5);
          ctx.stroke();
          ctx.restore();
        }

        // Painterly Anime Glistening Tear Crescent + Specular Teardrops for 委屈哭哭!
        if (live.tearLevel > 0.05) {
          ctx.save();
          const tAlpha = live.tearLevel;
          const lidY = sb.y + sb.h - 2;
          const halfW = sb.w * 0.42;

          // 1. Delicate curved tear meniscus hugging the exact lower eyelid contour
          const crescentGrad = ctx.createLinearGradient(sb.cx, lidY - 12, sb.cx, lidY + 5);
          crescentGrad.addColorStop(0, 'rgba(224, 244, 255, 0.0)');
          crescentGrad.addColorStop(0.55, `rgba(186, 228, 255, ${0.52 * tAlpha})`);
          crescentGrad.addColorStop(1, `rgba(255, 255, 255, ${0.88 * tAlpha})`);
          ctx.fillStyle = crescentGrad;
          ctx.beginPath();
          ctx.moveTo(sb.cx - halfW, lidY - 4);
          ctx.quadraticCurveTo(sb.cx, lidY + 8, sb.cx + halfW, lidY - 4);
          ctx.quadraticCurveTo(sb.cx, lidY + 1, sb.cx - halfW, lidY - 4);
          ctx.closePath();
          ctx.fill();

          // 2. Crisp white specular shimmer beads along lower waterline
          ctx.fillStyle = `rgba(255, 255, 255, ${0.92 * tAlpha})`;
          const shimmer = 0.7 + 0.3 * Math.sin(time * 5.2 + (isLeft ? 0 : 1.7));
          ctx.beginPath();
          ctx.ellipse(sb.cx - halfW * 0.32, lidY - 0.5, 6.5 * shimmer, 2.2, 0.14, 0, Math.PI * 2);
          ctx.ellipse(sb.cx + halfW * 0.28, lidY - 0.5, 4.2 * shimmer, 1.8, -0.14, 0, Math.PI * 2);
          ctx.fill();

          // 3. Soft translucent glassy teardrop rolling smoothly along lower outer cheek
          const dropPhase = (time * 0.62 + (isLeft ? 0 : 0.48)) % 1.0;
          const dropX = isLeft ? sb.cx - halfW * 0.62 : sb.cx + halfW * 0.62;
          const dropY = lidY + 3 + dropPhase * 28;
          const dropFade = Math.sin(dropPhase * Math.PI) * tAlpha;

          if (dropFade > 0.04) {
            ctx.globalAlpha = dropFade * 0.82;
            const dGrad = ctx.createRadialGradient(dropX - 1.5, dropY + 1, 1, dropX, dropY + 2, 7.5);
            dGrad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
            dGrad.addColorStop(0.55, 'rgba(186, 230, 253, 0.72)');
            dGrad.addColorStop(1, 'rgba(125, 195, 250, 0.25)');
            ctx.fillStyle = dGrad;
            ctx.beginPath();
            ctx.moveTo(dropX, dropY - 7);
            ctx.quadraticCurveTo(dropX + 5.8, dropY + 2, dropX, dropY + 7.5);
            ctx.quadraticCurveTo(dropX - 5.8, dropY + 2, dropX, dropY - 7);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(dropX - 1.5, dropY + 1.5, 1.7, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
      }
    }

    // (Forehead dizzy sweat drop moved to over-hair pass so it NEVER gets buried behind front bangs!)

    // 3. Multi-Emotion Expressive Painterly Anime Mouth
    if (bmLayer?.visible) {
      const mSub = bmLayer.subParts?.mouth;
      const cx = mSub ? mSub.cx : RIG_PIVOTS.mouth.x;
      const cy = mSub ? mSub.cy : RIG_PIVOTS.mouth.y;
      const baseW = mSub ? Math.max(38, mSub.w * 0.86) : 44;
      const open = clamp(live.mouthOpen, 0, 1);
      const form = clamp(live.mouthForm, -1, 1);
      const style = live.mouthStyle || 'normal';

      if (style === 'cat' && open < 0.25) {
        // Painterly Cheeky / Heart Cat-Grin :3 mouth with soft warm lower-lip blush shadow!
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        const hw = baseW * 0.44;
        ctx.strokeStyle = 'rgba(218, 126, 144, 0.36)';
        ctx.lineWidth = 6.0;
        ctx.beginPath();
        ctx.moveTo(cx - hw, cy - 0.5);
        ctx.quadraticCurveTo(cx - hw * 0.5, cy + 12, cx, cy + 2);
        ctx.quadraticCurveTo(cx + hw * 0.5, cy + 12, cx + hw, cy - 0.5);
        ctx.stroke();

        ctx.strokeStyle = '#6f424a';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(cx - hw, cy - 2);
        ctx.quadraticCurveTo(cx - hw * 0.5, cy + 10, cx, cy);
        ctx.quadraticCurveTo(cx + hw * 0.5, cy + 10, cx + hw, cy - 2);
        ctx.stroke();
        ctx.restore();
      } else if (style === 'pout' && open < 0.15) {
        // Painterly shy puffy pout ∧ mouth with delicate rosy lip highlight & lower shadow!
        ctx.save();
        ctx.lineCap = 'round';
        ctx.fillStyle = 'rgba(235, 146, 162, 0.28)';
        ctx.beginPath();
        ctx.ellipse(cx, cy + 5.5, 11, 4.2, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#6f424a';
        ctx.lineWidth = 3.3;
        ctx.beginPath();
        ctx.moveTo(cx - 12.5, cy + 4);
        ctx.quadraticCurveTo(cx, cy - 4.5, cx + 12.5, cy + 4);
        ctx.stroke();
        ctx.restore();
      } else if (style === 'wavy' && open < 0.35) {
        // Painterly flustered / crying wavy ﹏ mouth with soft warm shadow!
        const jitter = Math.sin(time * 16) * 0.9;
        ctx.save();
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(220, 128, 145, 0.34)';
        ctx.lineWidth = 5.8;
        ctx.beginPath();
        ctx.moveTo(cx - 19, cy + 4.5 + jitter);
        ctx.quadraticCurveTo(cx - 10, cy - 3.5 + jitter, cx, cy + 3.5 + jitter);
        ctx.quadraticCurveTo(cx + 10, cy + 9.5 + jitter, cx + 19, cy + 0.5 + jitter);
        ctx.stroke();

        ctx.strokeStyle = '#6f424a';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(cx - 19, cy + 3 + jitter);
        ctx.quadraticCurveTo(cx - 10, cy - 5 + jitter, cx, cy + 2 + jitter);
        ctx.quadraticCurveTo(cx + 10, cy + 8 + jitter, cx + 19, cy - 1 + jitter);
        ctx.stroke();
        ctx.restore();
      } else if (open > 0.05) {
        // Use Original Hand-Drawn Open Mouth Sprite (`10_mouth_open.png`) when available for normal speech/smiles!
        const artMouth = mouthOpenLayer?.visible ? mouthOpenLayer.subParts?.mouthOpen : null;
        const isO = style === 'o';
        if (artMouth && !isO) {
          const alpha = clamp((open - 0.04) / 0.14, 0, 1);
          const scaleX = 0.84 + 0.24 * (form * 0.5 + 0.5) + open * 0.10;
          const scaleY = 0.24 + open * 0.94;
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.translate(cx, cy + open * 4.5);
          ctx.scale(scaleX, scaleY);
          ctx.drawImage(artMouth.canvas, -artMouth.w * 0.5, -artMouth.h * 0.5);
          ctx.restore();
        } else {
          // Painterly shaded anime open mouth (rich oral cavity depth + soft tongue + delicate upper lip shadow!)
          const alpha = clamp((open - 0.04) / 0.14, 0, 1);
          const halfW = isO
            ? baseW * (0.28 + open * 0.16)
            : baseW * (0.42 + 0.18 * (form * 0.5 + 0.5) + open * 0.08);
          const openH = (isO ? 10 : 5) + open * 28;
          const cornerLift = isO ? 0 : form * 5.5;
          const topY = cy - openH * 0.28;
          const botY = cy + openH * 0.78;
          const oCenterY = cy + openH * 0.18;
          const oRadiusY = openH * 0.56;

          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.beginPath();
          if (isO) {
            ctx.ellipse(cx, oCenterY, halfW, oRadiusY, 0, 0, Math.PI * 2);
          } else {
            ctx.moveTo(cx - halfW, topY - cornerLift * 0.45);
            ctx.quadraticCurveTo(cx, topY + (form > 0 ? 3.5 : -2.5), cx + halfW, topY - cornerLift * 0.45);
            ctx.quadraticCurveTo(cx + halfW * 0.84, botY, cx, botY + 2);
            ctx.quadraticCurveTo(cx - halfW * 0.84, botY, cx - halfW, topY - cornerLift * 0.45);
          }
          ctx.closePath();

          const innerGrad = ctx.createLinearGradient(cx, isO ? oCenterY - oRadiusY : topY, cx, isO ? oCenterY + oRadiusY : botY + 2);
          innerGrad.addColorStop(0, '#6a2838');
          innerGrad.addColorStop(0.38, '#a44358');
          innerGrad.addColorStop(0.75, '#d96c82');
          innerGrad.addColorStop(1, '#f4a2b2');
          ctx.fillStyle = innerGrad;
          ctx.fill();

          ctx.save();
          ctx.clip();
          // Soft arched pink tongue at bottom with delicate radial glow
          const tGrad = ctx.createRadialGradient(cx, (isO ? oCenterY + oRadiusY * 0.55 : botY), 2, cx, (isO ? oCenterY + oRadiusY * 0.55 : botY), halfW);
          tGrad.addColorStop(0, '#ffc2cd');
          tGrad.addColorStop(1, '#ee8c9f');
          ctx.fillStyle = tGrad;
          ctx.beginPath();
          if (isO) {
            ctx.ellipse(cx, oCenterY + oRadiusY * 0.58, halfW * 0.74, Math.max(4.5, oRadiusY * 0.52), 0, 0, Math.PI * 2);
          } else {
            ctx.ellipse(cx, botY + 3, halfW * 0.68, Math.max(4, openH * 0.46), 0, 0, Math.PI * 2);
          }
          ctx.fill();

          // Soft dark cast shadow right under upper lip for genuine 3D mouth depth
          ctx.fillStyle = 'rgba(72, 24, 36, 0.42)';
          ctx.beginPath();
          if (isO) {
            ctx.ellipse(cx, oCenterY - oRadiusY * 0.75, halfW * 0.92, Math.max(3, oRadiusY * 0.36), 0, 0, Math.PI * 2);
          } else {
            ctx.ellipse(cx, topY, halfW, Math.max(3, openH * 0.20), 0, 0, Math.PI);
          }
          ctx.fill();

          if (!isO && open > 0.24 && form > 0.1) {
            ctx.fillStyle = 'rgba(255, 252, 254, 0.94)';
            ctx.beginPath();
            ctx.ellipse(cx, topY + 2.5, halfW * 0.72, Math.min(5.5, openH * 0.22), 0, 0, Math.PI);
            ctx.fill();
          }
          ctx.restore();

          // Delicate tapered upper/lower anime outline (slightly thinner on bottom lip!)
          ctx.strokeStyle = 'rgba(111, 66, 74, 0.85)';
          ctx.lineWidth = isO ? 2.1 : 2.6;
          ctx.lineCap = 'round';
          if (isO) {
            ctx.beginPath();
            ctx.ellipse(cx, oCenterY, halfW, oRadiusY, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.strokeStyle = '#5c323b';
            ctx.lineWidth = 2.9;
            ctx.beginPath();
            ctx.ellipse(cx, oCenterY, halfW, oRadiusY, 0, Math.PI * 1.12, Math.PI * 1.88);
            ctx.stroke();
          } else {
            ctx.beginPath();
            ctx.moveTo(cx - halfW - 1, topY - cornerLift * 0.45);
            ctx.quadraticCurveTo(cx, topY + (form > 0 ? 3.5 : -2.5), cx + halfW + 1, topY - cornerLift * 0.45);
            ctx.stroke();
          }
          ctx.restore();
        }
      } else if (mSub) {
        // Default crisp original keyed smile sprite!
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(1.0 + form * 0.14, 1.0 + open * 1.4);
        ctx.drawImage(mSub.canvas, mSub.x - cx, mSub.y - cy);
        ctx.restore();
      }
    }

    // 4. Face-Anchored Original Props (Glasses & Star Cheek Sticker)
    drawFaceAnchoredProps(ctx, this.activeProps, time, RIG_PIVOTS.eyeL, RIG_PIVOTS.eyeR, live.cheekPuff);

    ctx.restore();

    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.faceFxTex);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, this.faceFxCanvas);
  }

  _updateHeadtopCanvas(time, phys, live, includeOverHairFx = true) {
    const ctx = this.headtopCtx;
    const reg = this.headtopRegion;
    ctx.clearRect(0, 0, reg.w, reg.h);
    ctx.save();
    ctx.translate(-reg.x, -reg.y);

    if (includeOverHairFx) {
      // Draw headtop cosmetic (unless twin_buns which draws in the behind-ears pass)
      if (this.headtopStyle !== 'none' && this.headtopStyle !== 'twin_buns') {
        drawHeadtopCosmetic(ctx, this.headtopStyle, time, phys.headPropBounce, phys.frontHair, live.earDroop);
      }

      // Painterly Anime Forehead Sweat Drop for 晕眩混乱 — drawn cleanly OVER front bangs so it's 100% visible!
      if (live.dizzyEye > 0.15) {
        const sx = 1138;
        const sy = 374 + ((time * 14) % 16);
        const sAlpha = clamp((live.dizzyEye - 0.15) / 0.35, 0, 1) * 0.92;
        ctx.save();
        ctx.globalAlpha = sAlpha;
        const dropGrad = ctx.createLinearGradient(sx - 6, sy - 16, sx + 8, sy + 18);
        dropGrad.addColorStop(0, '#eef8ff');
        dropGrad.addColorStop(0.5, '#bae6fd');
        dropGrad.addColorStop(1, '#7dd3fc');
        ctx.fillStyle = dropGrad;
        ctx.strokeStyle = 'rgba(72, 118, 196, 0.85)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(sx, sy - 18);
        ctx.quadraticCurveTo(sx + 13, sy + 5, sx, sy + 18);
        ctx.quadraticCurveTo(sx - 13, sy + 5, sx, sy - 18);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Crisp anime specular gleam
        ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
        ctx.beginPath();
        ctx.ellipse(sx - 3.5, sy + 3, 2.8, 5.2, -0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else {
      // Behind-ears pass for Twin Buns
      drawHeadtopCosmetic(ctx, this.headtopStyle, time, phys.headPropBounce, phys.frontHair, live.earDroop);
    }

    ctx.restore();

    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.headtopTex);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, this.headtopCanvas);
  }

  _hasAnyStageProp() {
    const p = this.activeProps;
    return !!(p.boba_tea || p.mood_bubble || p.floating_hearts || p.work_halo);
  }

  _updateStagePropsCanvas(presetId, time) {
    const ctx = this.stagePropsCtx;
    ctx.clearRect(0, 0, 1024, 1024);
    ctx.save();
    ctx.scale(0.5, 0.5); // Map 2048x2048 design coords onto 1024x1024 canvas
    drawStageFloatingProps(ctx, this.activeProps, presetId, time);
    ctx.restore();

    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.stagePropsTex);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, this.stagePropsCanvas);
  }

  /* ---------- Synchronized 2D Overlay: Ambient Atmosphere Particles + Touch FX + Pivot HUD ---------- */

  _drawOverlayCanvas(rig, cw, ch, viewCenterX, viewCenterY, scale, dt, time) {
    if (!this.pivotCtx || !this.pivotCanvas) return;
    const ctx = this.pivotCtx;
    ctx.clearRect(0, 0, cw, ch);

    const safeDt = Math.min(Math.max(dt || 0.016, 0.001), 0.05);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    // 1. Ambient Atmosphere Stardust & Bokeh Particles (automatically hidden on OBS / Greenscreen / Checkerboard)
    const allowParticles = this.showParticles && this.bgMode !== 'obs' && this.bgMode !== 'greenscreen' && this.bgMode !== 'checker';
    if (allowParticles) {
      ctx.save();
      for (const p of this._ambientParticles) {
        p.y -= p.vy * safeDt;
        p.x += (p.vx + Math.sin(time * 0.7 + p.phase) * 0.004) * safeDt;
        if (p.y < -0.04) {
          p.y = 1.04;
          p.x = (p.x + 0.31) % 1.0;
        }
        if (p.x < -0.04) p.x = 1.04;
        if (p.x > 1.04) p.x = -0.04;

        const px = p.x * cw;
        const py = p.y * ch;
        const twinkle = 0.25 + 0.45 * (0.5 + 0.5 * Math.sin(time * 2.2 + p.phase));
        const r = p.r * dpr;

        ctx.globalAlpha = twinkle * (this.bgMode === 'grid' ? 0.55 : 0.78);
        ctx.fillStyle = p.color;

        if (p.kind === 'star') {
          ctx.beginPath();
          ctx.moveTo(px, py - r * 2.2);
          ctx.quadraticCurveTo(px + r * 0.35, py - r * 0.35, px + r * 2.2, py);
          ctx.quadraticCurveTo(px + r * 0.35, py + r * 0.35, px, py + r * 2.2);
          ctx.quadraticCurveTo(px - r * 0.35, py + r * 0.35, px - r * 2.2, py);
          ctx.quadraticCurveTo(px - r * 0.35, py - r * 0.35, px, py - r * 2.2);
          ctx.fill();
        } else if (p.kind === 'heart') {
          ctx.save();
          ctx.translate(px, py);
          const hs = r * 0.22;
          ctx.scale(hs, hs);
          ctx.beginPath();
          ctx.moveTo(0, 6);
          ctx.bezierCurveTo(-12, -4, -14, -15, -6, -16);
          ctx.bezierCurveTo(-1, -17, 0, -11, 0, -9);
          ctx.bezierCurveTo(0, -11, 1, -17, 6, -16);
          ctx.bezierCurveTo(14, -15, 12, -4, 0, 6);
          ctx.fill();
          ctx.restore();
        } else {
          const g = ctx.createRadialGradient(px, py, 0, px, py, r * 2.8);
          g.addColorStop(0, p.color);
          g.addColorStop(1, 'rgba(147, 197, 253, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(px, py, r * 2.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // 2. Interactive Touch-Burst Particles & Cute Reaction Speech Bubble
    if (this._burstParticles.length > 0) {
      ctx.save();
      for (let i = this._burstParticles.length - 1; i >= 0; i--) {
        const b = this._burstParticles[i];
        b.life += safeDt;
        if (b.life >= b.maxLife) {
          this._burstParticles.splice(i, 1);
          continue;
        }
        const t = b.life / b.maxLife;
        b.x += b.vx * safeDt;
        b.y += b.vy * safeDt;
        b.vy += 120 * dpr * safeDt;
        const alpha = (1.0 - t * t) * 0.95;

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(b.x, b.y);
        if (b.shape === 'heart') {
          const s = (b.size / 14) * (0.85 + 0.35 * (1 - t));
          ctx.scale(s, s);
          ctx.fillStyle = b.color;
          ctx.beginPath();
          ctx.moveTo(0, 8);
          ctx.bezierCurveTo(-14, -4, -16, -18, -7, -19);
          ctx.bezierCurveTo(-1, -20, 0, -13, 0, -10);
          ctx.bezierCurveTo(0, -13, 1, -20, 7, -19);
          ctx.bezierCurveTo(16, -18, 14, -4, 0, 8);
          ctx.fill();
        } else if (b.shape === 'star') {
          const r = b.size * (0.8 + 0.3 * (1 - t));
          ctx.fillStyle = b.color;
          ctx.beginPath();
          ctx.moveTo(0, -r);
          ctx.quadraticCurveTo(r * 0.2, -r * 0.2, r, 0);
          ctx.quadraticCurveTo(r * 0.2, r * 0.2, 0, r);
          ctx.quadraticCurveTo(-r * 0.2, r * 0.2, -r, 0);
          ctx.quadraticCurveTo(-r * 0.2, -r * 0.2, 0, -r);
          ctx.fill();
        } else {
          ctx.strokeStyle = b.color;
          ctx.lineWidth = 2.4 * dpr;
          ctx.beginPath();
          ctx.arc(0, 0, b.size * (0.6 + t * 1.4), 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }
      ctx.restore();
    }

    if (this._speechBubble) {
      const sb = this._speechBubble;
      sb.life += safeDt;
      if (sb.life >= sb.maxLife) {
        this._speechBubble = null;
      } else {
        const p = sb.life / sb.maxLife;
        const alpha = p < 0.14 ? p / 0.14 : p > 0.72 ? (1.0 - p) / 0.28 : 1.0;
        const floatY = sb.y - p * 26 * dpr;
        ctx.save();
        ctx.globalAlpha = clamp(alpha, 0, 1);
        ctx.font = `700 ${Math.round(13.5 * dpr)}px "PingFang SC", "Microsoft YaHei", sans-serif`;
        const tw = ctx.measureText(sb.text).width;
        const padX = 14 * dpr;
        const bh = 32 * dpr;
        const bw = tw + padX * 2;
        const bx = clamp(sb.x - bw * 0.5, 16 * dpr, cw - bw - 16 * dpr);
        const by = floatY - bh * 0.5;

        ctx.shadowColor = 'rgba(37, 99, 235, 0.25)';
        ctx.shadowBlur = 14 * dpr;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
        ctx.strokeStyle = 'rgba(96, 165, 250, 0.75)';
        ctx.lineWidth = 1.6 * dpr;
        ctx.beginPath();
        ctx.roundRect(bx, by, bw, bh, 16 * dpr);
        ctx.fill();
        ctx.stroke();
        ctx.shadowBlur = 0;

        ctx.fillStyle = '#1e3a8a';
        ctx.textBaseline = 'middle';
        ctx.fillText(sb.text, bx + padX, by + bh * 0.5 + 0.5 * dpr);
        ctx.restore();
      }
    }

    // 3. Technical Pivot & Bone Skeleton Overlay (when `锚点` toggled ON)
    if (!this.showPivots) return;

    const toScreen = (mx, my) => [
      cw * 0.5 + (mx - viewCenterX) * scale,
      ch * 0.5 + (my - viewCenterY) * scale,
    ];

    const pHead = (p, zOff = 0) => this._projectHead3D(p.x, p.y, this._headSphereZ(p.x, p.y) + zOff, rig);
    const worldPts = {
      body: this._transformBodyPoint(RIG_PIVOTS.body.x, RIG_PIVOTS.body.y, rig),
      armL: this._transformBodyPoint(RIG_PIVOTS.armL.x, RIG_PIVOTS.armL.y, rig),
      armR: this._transformBodyPoint(RIG_PIVOTS.armR.x, RIG_PIVOTS.armR.y, rig),
      tail: this._transformBodyPoint(RIG_PIVOTS.tail.x, RIG_PIVOTS.tail.y, rig),
      neck: this._transformBodyPoint(RIG_PIVOTS.neck.x, RIG_PIVOTS.neck.y, rig),
      earL: pHead(RIG_PIVOTS.earL, -36),
      earR: pHead(RIG_PIVOTS.earR, -36),
      backHair: pHead(RIG_PIVOTS.backHair, -10),
      frontHair: pHead(RIG_PIVOTS.frontHair, 6),
      eyeL: pHead(RIG_PIVOTS.eyeL, 6),
      eyeR: pHead(RIG_PIVOTS.eyeR, 6),
      browL: pHead(RIG_PIVOTS.browL, 8),
      browR: pHead(RIG_PIVOTS.browR, 8),
      mouth: pHead(RIG_PIVOTS.mouth, 8),
      ribbon: pHead(RIG_PIVOTS.ribbon, 12),
      catClip: pHead(RIG_PIVOTS.catClip, 18),
    };

    const screenPts = {};
    for (const [k, pt] of Object.entries(worldPts)) {
      screenPts[k] = toScreen(pt[0], pt[1]);
    }

    ctx.save();
    // Bone hierarchy dashed lines
    ctx.strokeStyle = 'rgba(96, 165, 250, 0.72)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([5, 4]);
    const links = [
      ['body', 'tail'],
      ['body', 'neck'],
      ['neck', 'armL'],
      ['neck', 'armR'],
      ['neck', 'earL'],
      ['neck', 'earR'],
      ['neck', 'backHair'],
      ['neck', 'frontHair'],
      ['neck', 'eyeL'],
      ['neck', 'eyeR'],
      ['neck', 'mouth'],
      ['frontHair', 'ribbon'],
      ['frontHair', 'catClip'],
    ];
    for (const [a, b] of links) {
      const pa = screenPts[a];
      const pb = screenPts[b];
      if (!pa || !pb) continue;
      ctx.beginPath();
      ctx.moveTo(pa[0], pa[1]);
      ctx.lineTo(pb[0], pb[1]);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    const padX = 6 * dpr;
    const boxH = 19 * dpr;
    ctx.font = `600 ${Math.round(11 * dpr)}px "PingFang SC", "Microsoft YaHei", sans-serif`;

    // 1. Draw all pivot crosshairs first
    const labelItems = [];
    for (const [key, meta] of Object.entries(RIG_PIVOTS)) {
      const pt = screenPts[key];
      if (!pt) continue;
      const r = (key === 'neck' || key === 'body' ? 8.2 : 6.0) * dpr;

      ctx.strokeStyle = meta.color;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
      ctx.lineWidth = 2 * dpr;
      ctx.beginPath();
      ctx.arc(pt[0], pt[1], r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(pt[0] - r - 4 * dpr, pt[1]);
      ctx.lineTo(pt[0] + r + 4 * dpr, pt[1]);
      ctx.moveTo(pt[0], pt[1] - r - 4 * dpr);
      ctx.lineTo(pt[0], pt[1] + r + 4 * dpr);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(pt[0], pt[1], 2 * dpr, 0, Math.PI * 2);
      ctx.fill();

      const tw = ctx.measureText(meta.label).width;
      const boxW = tw + padX * 2;
      const isLeft = meta.align === 'left';
      const offX = (meta.dx ?? (isLeft ? -14 : 14)) * dpr;
      const offY = (meta.dy ?? 0) * dpr;
      const bx = isLeft ? pt[0] + offX - boxW : pt[0] + offX;
      const by = pt[1] + offY - boxH * 0.5;
      labelItems.push({ key, meta, pt, bx, by, bw: boxW, bh: boxH, isLeft });
    }

    // 2. Anti-overlap vertical relaxation pass so NO two pivot labels ever collide or cover each other!
    const gapY = 4 * dpr;
    for (let iter = 0; iter < 6; iter++) {
      for (let i = 0; i < labelItems.length; i++) {
        for (let j = i + 1; j < labelItems.length; j++) {
          const a = labelItems[i];
          const b = labelItems[j];
          const overlapX = a.bx < b.bx + b.bw + 4 * dpr && a.bx + a.bw + 4 * dpr > b.bx;
          if (!overlapX) continue;
          const overlapY = a.by < b.by + b.bh + gapY && a.by + a.bh + gapY > b.by;
          if (overlapY) {
            const centerA = a.by + a.bh * 0.5;
            const centerB = b.by + b.bh * 0.5;
            const push = ((a.bh + b.bh) * 0.5 + gapY - Math.abs(centerB - centerA)) * 0.52;
            if (centerA <= centerB) {
              a.by -= push;
              b.by += push;
            } else {
              a.by += push;
              b.by -= push;
            }
          }
        }
      }
    }

    // 3. Draw crisp leader lines + non-overlapping pivot label pills
    for (const item of labelItems) {
      const { meta, pt, bx, by, bw, bh, isLeft } = item;
      const anchorX = isLeft ? bx + bw : bx;
      const anchorY = by + bh * 0.5;
      ctx.strokeStyle = meta.color;
      ctx.globalAlpha = 0.72;
      ctx.lineWidth = 1.2 * dpr;
      ctx.beginPath();
      ctx.moveTo(pt[0], pt[1]);
      ctx.lineTo(anchorX, anchorY);
      ctx.stroke();
      ctx.globalAlpha = 1.0;

      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 5 * dpr);
      ctx.fill();
      ctx.strokeStyle = meta.color;
      ctx.lineWidth = 1.2 * dpr;
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(meta.label, bx + padX, by + bh * 0.5 + 4 * dpr);
    }

    ctx.restore();
  }

  /* ==========================================================================
     MAIN 60FPS WEBGL2 FRAME RENDER
     ========================================================================== */

  render(liveParams, physicsState, dt, presetId = 'idle', time = 0) {
    this.resize();
    const gl = this.gl;
    const cw = this.canvas.width;
    const ch = this.canvas.height;

    // Smooth camera interpolation
    const camRate = Math.min(1, dt * 8.5);
    this.camCur.centerX = lerp(this.camCur.centerX, this.camTarget.centerX, camRate);
    this.camCur.centerY = lerp(this.camCur.centerY, this.camTarget.centerY, camRate);
    this.camCur.zoom = lerp(this.camCur.zoom, this.camTarget.zoom, camRate);
    this.camCur.panX = lerp(this.camCur.panX, this.camTarget.panX, camRate);
    this.camCur.panY = lerp(this.camCur.panY, this.camTarget.panY, camRate);
    this.camCur.userZoom = lerp(this.camCur.userZoom, this.camTarget.userZoom, camRate);

    const scale = this._getCurrentModelScale();
    const viewCenterX = this.camCur.centerX + this.camCur.panX;
    const viewCenterY = this.camCur.centerY + this.camCur.panY;

    gl.viewport(0, 0, cw, ch);
    gl.stencilMask(0xff);
    gl.clearColor(0, 0, 0, 0);
    gl.clearStencil(0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);

    // 1. Background Pass
    gl.disable(gl.BLEND);
    gl.disable(gl.STENCIL_TEST);
    gl.useProgram(this.bgProg);
    const bgId = BACKGROUND_MODES[this.bgMode]?.shaderId ?? 0;
    gl.uniform1i(this.bgLoc.uBgMode, bgId);
    gl.uniform2f(this.bgLoc.uResolution, cw, ch);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.customBgTex || this.dummyTex);
    gl.uniform1i(this.bgLoc.uCustomTex, 0);
    gl.uniform2f(this.bgLoc.uCustomSize, this.customBgSize[0], this.customBgSize[1]);
    gl.uniform1i(this.bgLoc.uHasCustomTex, this.customBgTex ? 1 : 0);
    gl.bindVertexArray(this.bgVao);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    if (!this.layers.length) return;

    // 2. Character FFD WebGL2 Pass (Standard straight-alpha blending)
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    gl.useProgram(this.meshProg);
    gl.uniform2f(this.meshLoc.uResolution, cw, ch);
    gl.uniform2f(this.meshLoc.uCamCenter, viewCenterX, viewCenterY);
    gl.uniform1f(this.meshLoc.uCamScale, scale);
    gl.uniform1i(this.meshLoc.uTex, 0);
    gl.uniform1i(this.meshLoc.uLegMask, 1);
    gl.uniform1f(this.meshLoc.uTime, time);
    gl.uniform1i(this.meshLoc.uDarkBgHint, bgId === 0 || bgId === 3 ? 1 : 0);

    const rig = this._buildRigContext(liveParams, physicsState);
    const byRole = {};
    for (const l of this.layers) byRole[l.role] = l;
    const eyeLayer = byRole.eyes;
    const pupilLayer = byRole.pupils;
    const bmLayer = byRole.brows_mouth;
    const mouthOpenLayer = byRole.mouth_open;
    const torsoLayer = byRole.torso_legs;
    const torsoGpu = torsoLayer ? this.gpuLayers.get(torsoLayer.id) : null;

    // Collect deformed meshes so we can draw crisp WebGL2 wireframe overlay cleanly on top if enabled
    const wireMeshesToDraw = [];

    const drawPartMesh = (mesh, tex, alpha, { stockingMode = 0, legMaskTex = null, blush = 0, chinPos = [0, 0], chinStr = 0 } = {}) => {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, legMaskTex || this.dummyTex);

      gl.uniform1f(this.meshLoc.uAlpha, alpha);
      gl.uniform1i(this.meshLoc.uStockingMode, stockingMode);
      gl.uniform1f(this.meshLoc.uBlush, blush);
      gl.uniform2f(this.meshLoc.uChinShadowPos, chinPos[0], chinPos[1]);
      gl.uniform1f(this.meshLoc.uChinShadowStrength, chinStr);
      gl.uniform1i(this.meshLoc.uMaskDiscard, 0);

      gl.bindVertexArray(mesh.vao);
      gl.drawElements(gl.TRIANGLES, mesh.triCount, gl.UNSIGNED_SHORT, 0);
      if (this.showWireframe) wireMeshesToDraw.push(mesh);
    };

    // Update dynamic Face FX sub-texture once per frame (~0.1ms!)
    this._updateFaceFxCanvas(liveParams, eyeLayer, bmLayer, mouthOpenLayer, time);
    let faceFxDrawn = false;
    const drawFaceFxOnce = () => {
      if (faceFxDrawn) return;
      faceFxDrawn = true;
      const reg = this.faceFxRegion;
      this._drawQuadTransformed(
        this.faceFxTex,
        reg.x,
        reg.y,
        reg.w,
        reg.h,
        (x, y) => this._projectHead3D(x, y, this._headSphereZ(x, y) + 8.0, rig),
        1.0
      );
    };

    let upperTorsoDrawn = false;
    const drawUpperTorsoOnce = () => {
      if (upperTorsoDrawn || !torsoLayer || !torsoLayer.visible || !torsoGpu?.subMesh?.upper) return;
      upperTorsoDrawn = true;
      const ox = torsoLayer.offsetX || 0;
      const oy = torsoLayer.offsetY || 0;
      // Project true 3D chin position onto neck for accurate dynamic under-chin shadow!
      const chinProj = this._projectHead3D(1024, 618, this._headSphereZ(1024, 618), rig);
      const chinX = chinProj[0];
      const chinY = chinProj[1] + 12;
      const chinStrength = clamp(0.32 - liveParams.angleY * 0.008, 0.1, 0.55);
      this._deformUpperTorso(torsoGpu.subMesh.upper, rig, liveParams, physicsState, ox, oy);
      drawPartMesh(torsoGpu.subMesh.upper, torsoGpu.subTex.upper, 1.0, {
        chinPos: [chinX, chinY],
        chinStr: chinStrength,
      });
    };

    // Draw all layers in exact 14-layer Z-order (fully backward compatible with 8-layer set too!)
    for (const layer of this.layers) {
      // Ensure upperTorso (sailor collar & jacket hem) draws AFTER skirt & arms, BEFORE cat_ears/face!
      if (layer.role === 'cat_ears' || layer.role === 'face') {
        drawUpperTorsoOnce();
      }
      if (layer.role === 'side_hair' || layer.role === 'front_hair' || layer.role === 'accessories') {
        drawFaceFxOnce();
      }
      if (!layer.visible) continue;
      const gpu = this.gpuLayers.get(layer.id);
      if (!gpu) continue;

      const ox = layer.offsetX || 0;
      const oy = layer.offsetY || 0;
      const layerAlpha = this.highlightedLayerId && this.highlightedLayerId !== layer.id ? 0.34 : 1.0;

      if (layer.role === 'back_hair' && gpu.mesh) {
        this._deformBackHair(gpu.mesh, rig, physicsState, ox, oy);
        drawPartMesh(gpu.mesh, gpu.tex, layerAlpha);
      } else if (layer.role === 'cat_tail' && gpu.subMesh.tail && layer.subParts?.tail) {
        this._deformCatTail(gpu.subMesh.tail, layer.subParts.tail, rig, physicsState, ox, oy);
        drawPartMesh(gpu.subMesh.tail, gpu.subTex.tail, layerAlpha);
      } else if (layer.role === 'torso_legs' && gpu.subMesh.lower) {
        // Draw lowerLegs (safety shorts + thighs + 7 WebGL2 Stocking Shaders!) UNDER skirt!
        this._deformLowerLegs(gpu.subMesh.lower, rig, ox, oy);
        drawPartMesh(gpu.subMesh.lower, gpu.subTex.lower, layerAlpha, {
          stockingMode: this.stockingShaderId,
          legMaskTex: gpu.legMaskTex,
        });
      } else if (layer.role === 'skirt' && gpu.mesh) {
        this._deformSkirt(gpu.mesh, rig, physicsState, ox, oy);
        drawPartMesh(gpu.mesh, gpu.tex, layerAlpha);
      } else if (layer.role === 'arms' && layer.subParts) {
        if (layer.subParts.armL && gpu.subMesh.armL) {
          this._deformArm(gpu.subMesh.armL, layer.subParts.armL, true, rig, physicsState, ox, oy);
          drawPartMesh(gpu.subMesh.armL, gpu.subTex.armL, layerAlpha);
        }
        if (layer.subParts.armR && gpu.subMesh.armR) {
          this._deformArm(gpu.subMesh.armR, layer.subParts.armR, false, rig, physicsState, ox, oy);
          drawPartMesh(gpu.subMesh.armR, gpu.subTex.armR, layerAlpha);
        }
      } else if (layer.role === 'body' && gpu.mesh) {
        // Legacy 8-layer fallback
        this._deformBody(gpu.mesh, rig, liveParams, physicsState, ox, oy);
        const chinX = 1024 + liveParams.angleX * 0.9;
        const chinY = 632 - liveParams.angleY * 0.72;
        const chinStrength = clamp(0.3 - liveParams.angleY * 0.008, 0.1, 0.55);
        drawPartMesh(gpu.mesh, gpu.tex, layerAlpha, {
          stockingMode: this.stockingShaderId,
          legMaskTex: gpu.legMaskTex,
          chinPos: [chinX, chinY],
          chinStr: chinStrength,
        });
      } else if (layer.role === 'cat_ears' && layer.subParts) {
        // Twin Buns sit cleanly framing outside the cat ears
        if (this.headtopStyle === 'twin_buns') {
          this._updateHeadtopCanvas(time, physicsState, liveParams, false);
          const reg = this.headtopRegion;
          this._drawQuadTransformed(
            this.headtopTex,
            reg.x,
            reg.y,
            reg.w,
            reg.h,
            (x, y) => this._projectHead3D(x, y, this._headSphereZ(x, y) - 42.0, rig, ox, oy),
            layerAlpha
          );
        }
        if (layer.subParts.earL && gpu.subMesh.earL) {
          this._deformCatEar(gpu.subMesh.earL, layer.subParts.earL, true, rig, liveParams, physicsState, ox, oy);
          drawPartMesh(gpu.subMesh.earL, gpu.subTex.earL, layerAlpha);
        }
        if (layer.subParts.earR && gpu.subMesh.earR) {
          this._deformCatEar(gpu.subMesh.earR, layer.subParts.earR, false, rig, liveParams, physicsState, ox, oy);
          drawPartMesh(gpu.subMesh.earR, gpu.subTex.earR, layerAlpha);
        }
      } else if (layer.role === 'face' && gpu.mesh) {
        if (!byRole.cat_ears && this.headtopStyle === 'twin_buns') {
          this._updateHeadtopCanvas(time, physicsState, liveParams, false);
          const reg = this.headtopRegion;
          this._drawQuadTransformed(
            this.headtopTex,
            reg.x,
            reg.y,
            reg.w,
            reg.h,
            (x, y) => this._projectHead3D(x, y, this._headSphereZ(x, y) - 42.0, rig, ox, oy),
            layerAlpha
          );
        }
        this._deformFace(gpu.mesh, rig, liveParams, physicsState, ox, oy, !!byRole.cat_ears);
        drawPartMesh(gpu.mesh, gpu.tex, layerAlpha, {
          blush: liveParams.blush,
        });
      } else if (layer.role === 'eyes') {
        const showPupil = !!(pupilLayer && pupilLayer.visible);
        const pupilGpu = pupilLayer ? this.gpuLayers.get(pupilLayer.id) : null;
        this._renderWebGLStencilEye('left', layer.subParts?.left, pupilLayer?.subParts?.left, gpu, pupilGpu, liveParams.eyeLOpen, liveParams.eyeLSmile, liveParams, physicsState, rig, time, ox, oy, layerAlpha, showPupil);
        this._renderWebGLStencilEye('right', layer.subParts?.right, pupilLayer?.subParts?.right, gpu, pupilGpu, liveParams.eyeROpen, liveParams.eyeRSmile, liveParams, physicsState, rig, time, ox, oy, layerAlpha, showPupil);
      } else if (layer.role === 'pupils') {
        if (!eyeLayer || !eyeLayer.visible) {
          this._drawQuadTransformed(
            gpu.tex,
            0,
            0,
            this.modelSize,
            this.modelSize,
            (x, y) => this._projectHead3D(x + liveParams.eyeBallX * 15, y + liveParams.eyeBallY * 10, this._headSphereZ(x, y) + 6.0, rig, ox, oy),
            layerAlpha
          );
        }
      } else if (layer.role === 'brows_mouth') {
        const sub = layer.subParts;
        if (sub?.browL && gpu.subMesh.browL && gpu.subTex.browL) {
          this._deformBrow(gpu.subMesh.browL, sub.browL, true, rig, liveParams, ox, oy);
          drawPartMesh(gpu.subMesh.browL, gpu.subTex.browL, layerAlpha);
        }
        if (sub?.browR && gpu.subMesh.browR && gpu.subTex.browR) {
          this._deformBrow(gpu.subMesh.browR, sub.browR, false, rig, liveParams, ox, oy);
          drawPartMesh(gpu.subMesh.browR, gpu.subTex.browR, layerAlpha);
        }
      } else if (layer.role === 'mouth_open') {
        // Rendered seamlessly inside Face FX composite at exact mouth Z-plane!
      } else if (layer.role === 'side_hair' && layer.subParts) {
        if (layer.subParts.sideL && gpu.subMesh.sideL) {
          this._deformSideHair(gpu.subMesh.sideL, layer.subParts.sideL, true, rig, physicsState, ox, oy);
          drawPartMesh(gpu.subMesh.sideL, gpu.subTex.sideL, layerAlpha);
        }
        if (layer.subParts.sideR && gpu.subMesh.sideR) {
          this._deformSideHair(gpu.subMesh.sideR, layer.subParts.sideR, false, rig, physicsState, ox, oy);
          drawPartMesh(gpu.subMesh.sideR, gpu.subTex.sideR, layerAlpha);
        }
      } else if (layer.role === 'front_hair' && gpu.mesh) {
        this._deformFrontHair(gpu.mesh, rig, physicsState, ox, oy);
        drawPartMesh(gpu.mesh, gpu.tex, layerAlpha);

        // Commercial Live2D "Brow-Through-Bangs" soft pass so 得意坏笑 / 委屈哭哭 / 鼓腮害羞 brows stay crisp & expressive!
        if (bmLayer?.visible) {
          const bmGpu = this.gpuLayers.get(bmLayer.id);
          const sub = bmLayer.subParts;
          if (bmGpu && sub) {
            if (sub.browL && bmGpu.subMesh.browL && bmGpu.subTex.browL) {
              drawPartMesh(bmGpu.subMesh.browL, bmGpu.subTex.browL, layerAlpha * 0.52);
            }
            if (sub.browR && bmGpu.subMesh.browR && bmGpu.subTex.browR) {
              drawPartMesh(bmGpu.subMesh.browR, bmGpu.subTex.browR, layerAlpha * 0.52);
            }
          }
        }
      } else if (layer.role === 'accessories') {
        const sub = layer.subParts;
        if (sub?.ribbon && gpu.subMesh.ribbon && gpu.subTex.ribbon) {
          this._deformRibbon(gpu.subMesh.ribbon, sub.ribbon, rig, physicsState, ox, oy);
          drawPartMesh(gpu.subMesh.ribbon, gpu.subTex.ribbon, layerAlpha);
        }
        if (sub?.catClip && gpu.subTex.catClip) {
          const cc = sub.catClip;
          this._drawQuadTransformed(
            gpu.subTex.catClip,
            cc.x,
            cc.y,
            cc.w,
            cc.h,
            (x, y) => this._projectHead3D(x, y, this._headSphereZ(x, y) + 18.0, rig, ox, oy),
            layerAlpha
          );
        }
        const needOverHairPass = (this.headtopStyle !== 'none' && this.headtopStyle !== 'twin_buns') || liveParams.dizzyEye > 0.15;
        if (needOverHairPass) {
          this._updateHeadtopCanvas(time, physicsState, liveParams, true);
          const reg = this.headtopRegion;
          this._drawQuadTransformed(
            this.headtopTex,
            reg.x,
            reg.y,
            reg.w,
            reg.h,
            (x, y) => this._projectHead3D(x, y, this._headSphereZ(x, y) + 18.0, rig, ox, oy),
            layerAlpha
          );
        }
      }
    }
    drawUpperTorsoOnce();
    drawFaceFxOnce();

    // 3. Stage Floating Original Mood Props (Boba Tea, Dynamic Mood Bubble, Floating Hearts, Energy Badge)
    if (this._hasAnyStageProp()) {
      this._updateStagePropsCanvas(presetId, time);
      this._drawQuadTransformed(
        this.stagePropsTex,
        0,
        0,
        this.modelSize,
        this.modelSize,
        (x, y) => [x, y],
        1.0
      );
    }

    // 4. Optional Live WebGL2 Triangle Mesh Wireframe Overlay (`线框`)
    if (this.showWireframe && wireMeshesToDraw.length > 0) {
      gl.useProgram(this.wireProg);
      gl.uniform2f(this.wireLoc.uResolution, cw, ch);
      gl.uniform2f(this.wireLoc.uCamCenter, viewCenterX, viewCenterY);
      gl.uniform1f(this.wireLoc.uCamScale, scale);
      gl.uniform4f(this.wireLoc.uColor, 0.22, 0.74, 0.98, 0.62);

      for (const m of wireMeshesToDraw) {
        gl.bindVertexArray(m.wireVao);
        gl.drawElements(gl.LINES, m.wireCount, gl.UNSIGNED_SHORT, 0);
      }
    }

    // 5. Synchronized 2D Overlay (Ambient Atmosphere Particles + Touch Burst FX + Pivot HUD)
    this._drawOverlayCanvas(rig, cw, ch, viewCenterX, viewCenterY, scale, dt, time);
  }
}
