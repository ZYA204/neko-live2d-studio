/**
 * chromaKey.js
 * Studio-grade Canvas Green-Screen (#00FF00) Chroma Keyer + Smart Pre-Transparent RGBA Bypass
 * + Automatic Fine-Split Live2D Sub-Part Segmentation:
 *   - torso_legs -> lowerLegs (with WebGL2 legMask) + upperTorso (with extended top neck)
 *   - arms       -> independent armL + armR with shoulder pivots
 *   - cat_ears   -> independent earL + earR with ear-base pivots
 *   - side_hair  -> independent sideL + sideR long flowing locks
 *   - cat_tail   -> tight cropped tail with root pivot
 *   - mouth_open -> tight cropped hand-drawn open anime mouth
 *   - eyes       -> sclera (1px soft under-bleed) + lashes
 *   - pupils     -> iris + elastic Jelly-Eye specular highlights
 *   - brows_mouth -> browL + browR + resting smile mouth
 *   - accessories -> ribbon (knot pivot) + catClip
 */

export const DEFAULT_KEY_SETTINGS = {
  keyLow: 0.07,
  keyHigh: 0.66,
  despill: 1.0,
  edgeRadius: 3,
};

/**
 * Process an HTMLImageElement:
 * - If corners are ALREADY transparent (pre-keyed RGBA PNG!), skips chroma-keying cleanly
 *   and simply computes tight bbox in ~8ms for instant GitHub Pages startup!
 * - Otherwise executes full optical green-screen unmixing + balanced zero-magenta studio despill.
 */
export function processGreenScreenImage(img, settings = DEFAULT_KEY_SETTINGS) {
  const t0 = performance.now();
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, w, h);

  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  // Fast pre-transparent RGBA detection (check 4 corners)
  const cornerAlphas = [
    data[3],
    data[((w - 1) << 2) + 3],
    data[(((h - 1) * w) << 2) + 3],
    data[(((h - 1) * w + (w - 1)) << 2) + 3],
  ];
  const alreadyTransparent = cornerAlphas.every((a) => a < 16);

  if (alreadyTransparent) {
    let minX = w, minY = h, maxX = -1, maxY = -1;
    let fgPixels = 0;
    const totalPixels = w * h;
    for (let p = 0; p < totalPixels; p++) {
      if (data[(p << 2) + 3] > 6) {
        fgPixels++;
        const y = (p / w) | 0;
        const x = p - y * w;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
    const bbox =
      maxX >= minX
        ? { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 }
        : { x: 0, y: 0, w: 0, h: 0 };
    return {
      canvas,
      width: w,
      height: h,
      bbox,
      elapsedMs: performance.now() - t0,
      fgPixels,
      wasPreKeyed: true,
    };
  }

  // Pass 1: Fast scan — clear pure green pixels & discover tight foreground bounding box
  let minX = w, minY = h, maxX = -1, maxY = -1;
  const totalPixels = w * h;

  for (let p = 0; p < totalPixels; p++) {
    const i = p << 2;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];

    if (g > 205 && r < 45 && b < 45) {
      data[i + 3] = 0;
    } else {
      const y = (p / w) | 0;
      const x = p - y * w;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }

  if (maxX < minX || maxY < minY) {
    ctx.putImageData(imgData, 0, 0);
    return {
      canvas,
      width: w,
      height: h,
      bbox: { x: 0, y: 0, w: 0, h: 0 },
      elapsedMs: performance.now() - t0,
      fgPixels: 0,
      wasPreKeyed: false,
    };
  }

  const pad = 8;
  const bx0 = Math.max(0, minX - pad);
  const by0 = Math.max(0, minY - pad);
  const bx1 = Math.min(w - 1, maxX + pad);
  const by1 = Math.min(h - 1, maxY + pad);
  const bw = bx1 - bx0 + 1;
  const bh = by1 - by0 + 1;
  const roiLen = bw * bh;

  const keyLow = settings.keyLow ?? DEFAULT_KEY_SETTINGS.keyLow;
  const keyHigh = Math.max(keyLow + 0.05, settings.keyHigh ?? DEFAULT_KEY_SETTINGS.keyHigh);
  const invRange = 1.0 / (keyHigh - keyLow);
  const despillStrength = settings.despill ?? DEFAULT_KEY_SETTINGS.despill;
  const edgeRadius = Math.max(1, Math.min(5, Math.round(settings.edgeRadius ?? DEFAULT_KEY_SETTINGS.edgeRadius)));

  const alphaBuf = new Float32Array(roiLen);
  let edgeA = new Uint8Array(roiLen);
  let edgeB = new Uint8Array(roiLen);

  // Pass 2: Optical Green-Spill Alpha Matte inside ROI
  for (let ry = 0; ry < bh; ry++) {
    const sy = by0 + ry;
    const rowOff = sy * w;
    const rRow = ry * bw;
    for (let rx = 0; rx < bw; rx++) {
      const sx = bx0 + rx;
      const idx = (rowOff + sx) << 2;
      const rp = rRow + rx;

      if (data[idx + 3] === 0) {
        alphaBuf[rp] = 0;
        edgeA[rp] = 1;
        continue;
      }

      const r = data[idx] * (1 / 255);
      const g = data[idx + 1] * (1 / 255);
      const b = data[idx + 2] * (1 / 255);

      const maxRB = r > b ? r : b;
      const spillMax = g > maxRB ? g - maxRB : 0;
      const relGreen = g > 0.08 && g > maxRB ? (g - maxRB) / (g + 0.24) : 0;
      const score = spillMax > relGreen * 0.72 ? spillMax : relGreen * 0.72;

      let t = (keyHigh - score) * invRange;
      if (t <= 0) {
        alphaBuf[rp] = 0;
        edgeA[rp] = 1;
      } else if (t >= 1) {
        alphaBuf[rp] = 1;
        edgeA[rp] = 0;
      } else {
        const a = t * t * (3 - 2 * t);
        if (a < 0.02) {
          alphaBuf[rp] = 0;
          edgeA[rp] = 1;
        } else {
          alphaBuf[rp] = a;
          edgeA[rp] = a < 0.96 ? 1 : 0;
        }
      }
    }
  }

  // Pass 3: Morphological dilation of edge zone
  for (let step = 0; step < edgeRadius; step++) {
    for (let ry = 0; ry < bh; ry++) {
      const rRow = ry * bw;
      const rUp = (ry > 0 ? ry - 1 : 0) * bw;
      const rDn = (ry < bh - 1 ? ry + 1 : bh - 1) * bw;
      for (let rx = 0; rx < bw; rx++) {
        const p = rRow + rx;
        if (edgeA[p]) {
          edgeB[p] = 1;
          continue;
        }
        const lx = rx > 0 ? rx - 1 : 0;
        const rxp = rx < bw - 1 ? rx + 1 : bw - 1;
        edgeB[p] =
          edgeA[rUp + rx] |
          edgeA[rDn + rx] |
          edgeA[rRow + lx] |
          edgeA[rRow + rxp] |
          edgeA[rUp + lx] |
          edgeA[rUp + rxp] |
          edgeA[rDn + lx] |
          edgeA[rDn + rxp];
      }
    }
    const tmp = edgeA;
    edgeA = edgeB;
    edgeB = tmp;
  }

  // Pass 4: Optical Unmixing + Balanced Zero-Magenta Despill
  let tightMinX = w, tightMinY = h, tightMaxX = -1, tightMaxY = -1;
  let fgPixels = 0;

  for (let ry = 0; ry < bh; ry++) {
    const sy = by0 + ry;
    const rowOff = sy * w;
    const rRow = ry * bw;
    for (let rx = 0; rx < bw; rx++) {
      const sx = bx0 + rx;
      const idx = (rowOff + sx) << 2;
      const rp = rRow + rx;
      const a = alphaBuf[rp];

      if (a <= 0) {
        data[idx] = 0;
        data[idx + 1] = 0;
        data[idx + 2] = 0;
        data[idx + 3] = 0;
        continue;
      }

      fgPixels++;
      if (sx < tightMinX) tightMinX = sx;
      if (sx > tightMaxX) tightMaxX = sx;
      if (sy < tightMinY) tightMinY = sy;
      if (sy > tightMaxY) tightMaxY = sy;

      let r = data[idx] * (1 / 255);
      let g = data[idx + 1] * (1 / 255);
      let b = data[idx + 2] * (1 / 255);

      if (a < 0.96) {
        const safeA = a > 0.22 ? a : 0.22;
        const ru = Math.min(1, r / safeA);
        const bu = Math.min(1, b / safeA);
        const gu = Math.max(0, Math.min(1, (g - (1 - a)) / safeA));
        const semi = Math.min(1, (0.96 - a) / 0.48);
        r = r + (ru - r) * semi;
        g = g + (gu - g) * semi;
        b = b + (bu - b) * semi;
      }

      const maxRB = r > b ? r : b;
      const gLimit = 0.50 * r + 0.50 * b;
      if (g > gLimit) {
        const isGreenDom = g > maxRB ? 1.0 : 0.0;
        const inEdge = edgeA[rp] ? despillStrength : 0.0;
        const wDespill = Math.min(1.0, Math.max(inEdge, isGreenDom));
        if (wDespill > 0) {
          const excess = g - gLimit;
          g -= excess * wDespill;
          if (a > 0.2) {
            const lift = excess * wDespill * 0.07;
            r = Math.min(1, r + lift);
            g = Math.min(1, g + lift);
            b = Math.min(1, b + lift);
          }
        }
      }

      data[idx] = Math.round(Math.max(0, Math.min(1, r)) * 255);
      data[idx + 1] = Math.round(Math.max(0, Math.min(1, g)) * 255);
      data[idx + 2] = Math.round(Math.max(0, Math.min(1, b)) * 255);
      data[idx + 3] = Math.round(a * 255);
    }
  }

  ctx.putImageData(imgData, 0, 0);

  const bbox =
    tightMaxX >= tightMinX
      ? { x: tightMinX, y: tightMinY, w: tightMaxX - tightMinX + 1, h: tightMaxY - tightMinY + 1 }
      : { x: 0, y: 0, w: 0, h: 0 };

  return {
    canvas,
    width: w,
    height: h,
    bbox,
    elapsedMs: performance.now() - t0,
    fgPixels,
    wasPreKeyed: false,
  };
}

export function createLayerThumbnail(sourceCanvas, bbox, size = 72) {
  const thumb = document.createElement('canvas');
  thumb.width = size;
  thumb.height = size;
  const ctx = thumb.getContext('2d');
  if (!bbox || bbox.w <= 0 || bbox.h <= 0) return thumb.toDataURL('image/png');

  const pad = Math.max(bbox.w, bbox.h) * 0.14;
  const sx = Math.max(0, bbox.x - pad);
  const sy = Math.max(0, bbox.y - pad);
  const sw = Math.min(sourceCanvas.width - sx, bbox.w + pad * 2);
  const sh = Math.min(sourceCanvas.height - sy, bbox.h + pad * 2);
  const scale = Math.min((size - 8) / sw, (size - 8) / sh);
  const dw = sw * scale;
  const dh = sh * scale;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(sourceCanvas, sx, sy, sw, sh, (size - dw) * 0.5, (size - dh) * 0.5, dw, dh);
  return thumb.toDataURL('image/png');
}

function cropRegion(srcCanvas, x0, y0, x1, y1) {
  const w = srcCanvas.width;
  const h = srcCanvas.height;
  const cx0 = Math.max(0, Math.floor(x0));
  const cy0 = Math.max(0, Math.floor(y0));
  const cx1 = Math.min(w, Math.ceil(x1));
  const cy1 = Math.min(h, Math.ceil(y1));
  const rw = cx1 - cx0;
  const rh = cy1 - cy0;
  if (rw <= 0 || rh <= 0) return null;

  const ctx = srcCanvas.getContext('2d', { willReadFrequently: true });
  const data = ctx.getImageData(cx0, cy0, rw, rh).data;

  let minX = rw, minY = rh, maxX = -1, maxY = -1;
  for (let y = 0; y < rh; y++) {
    for (let x = 0; x < rw; x++) {
      if (data[(y * rw + x) * 4 + 3] > 8) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX) return null;

  const pad = 4;
  const fx0 = Math.max(0, cx0 + minX - pad);
  const fy0 = Math.max(0, cy0 + minY - pad);
  const fx1 = Math.min(w, cx0 + maxX + 1 + pad);
  const fy1 = Math.min(h, cy0 + maxY + 1 + pad);
  const fw = fx1 - fx0;
  const fh = fy1 - fy0;

  const out = document.createElement('canvas');
  out.width = fw;
  out.height = fh;
  out.getContext('2d').drawImage(srcCanvas, fx0, fy0, fw, fh, 0, 0, fw, fh);

  return {
    canvas: out,
    x: fx0,
    y: fy0,
    w: fw,
    h: fh,
    cx: fx0 + fw * 0.5,
    cy: fy0 + fh * 0.5,
  };
}

function segmentEyeSide(eyePart) {
  if (!eyePart) return null;
  const { canvas, x, y, w, h } = eyePart;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const src = ctx.getImageData(0, 0, w, h);
  const d = src.data;

  let seedIdx = -1;
  let bestScore = -1;
  const midX = w * 0.5;
  const midY = h * 0.58;

  for (let py = Math.floor(h * 0.25); py < Math.floor(h * 0.9); py++) {
    for (let px = Math.floor(w * 0.15); px < Math.floor(w * 0.85); px++) {
      const p = py * w + px;
      const i = p << 2;
      if (d[i + 3] < 200) continue;
      const r = d[i], g = d[i + 1], b = d[i + 2];
      const minC = Math.min(r, g, b);
      const maxC = Math.max(r, g, b);
      if (minC > 210 && maxC - minC < 35) {
        const dist = Math.hypot(px - midX, py - midY);
        const score = minC - dist * 1.5;
        if (score > bestScore) {
          bestScore = score;
          seedIdx = p;
        }
      }
    }
  }

  const scleraMask = new Uint8Array(w * h);
  if (seedIdx >= 0) {
    const queue = new Int32Array(w * h);
    let head = 0, tail = 0;
    queue[tail++] = seedIdx;
    scleraMask[seedIdx] = 1;

    while (head < tail) {
      const cur = queue[head++];
      const cy = (cur / w) | 0;
      const cx = cur - cy * w;
      const neighbors = [
        cx > 0 ? cur - 1 : -1,
        cx < w - 1 ? cur + 1 : -1,
        cy > 0 ? cur - w : -1,
        cy < h - 1 ? cur + w : -1,
      ];
      for (let k = 0; k < 4; k++) {
        const n = neighbors[k];
        if (n < 0 || scleraMask[n]) continue;
        const ni = n << 2;
        if (d[ni + 3] < 60) continue;
        const r = d[ni], g = d[ni + 1], b = d[ni + 2];
        const minC = Math.min(r, g, b);
        const maxC = Math.max(r, g, b);
        if (minC > 165 && maxC - minC < 65) {
          scleraMask[n] = 1;
          queue[tail++] = n;
        }
      }
    }
  }

  const scleraCanvas = document.createElement('canvas');
  scleraCanvas.width = w;
  scleraCanvas.height = h;
  const sCtx = scleraCanvas.getContext('2d');
  const sImg = sCtx.createImageData(w, h);

  const lashCanvas = document.createElement('canvas');
  lashCanvas.width = w;
  lashCanvas.height = h;
  const lCtx = lashCanvas.getContext('2d');
  const lImg = lCtx.createImageData(w, h);

  let sMinX = w, sMinY = h, sMaxX = -1, sMaxY = -1;

  // 1px soft under-bleed of sclera beneath dark lash border
  const scleraDilated = new Uint8Array(scleraMask);
  for (let py = 1; py < h - 1; py++) {
    for (let px = 1; px < w - 1; px++) {
      const p = py * w + px;
      if (scleraMask[p] || d[(p << 2) + 3] < 40) continue;
      if (scleraMask[p - 1] || scleraMask[p + 1] || scleraMask[p - w] || scleraMask[p + w]) {
        scleraDilated[p] = 1;
      }
    }
  }

  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      const p = py * w + px;
      const i = p << 2;
      if (scleraMask[p]) {
        sImg.data[i] = d[i];
        sImg.data[i + 1] = d[i + 1];
        sImg.data[i + 2] = d[i + 2];
        sImg.data[i + 3] = d[i + 3];
        if (px < sMinX) sMinX = px;
        if (px > sMaxX) sMaxX = px;
        if (py < sMinY) sMinY = py;
        if (py > sMaxY) sMaxY = py;
      } else {
        if (scleraDilated[p]) {
          sImg.data[i] = 248;
          sImg.data[i + 1] = 248;
          sImg.data[i + 2] = 252;
          sImg.data[i + 3] = Math.min(255, d[i + 3]);
        }
        lImg.data[i] = d[i];
        lImg.data[i + 1] = d[i + 1];
        lImg.data[i + 2] = d[i + 2];
        lImg.data[i + 3] = d[i + 3];
      }
    }
  }

  sCtx.putImageData(sImg, 0, 0);
  lCtx.putImageData(lImg, 0, 0);

  const scleraBBox =
    sMaxX >= sMinX
      ? {
          x: x + sMinX,
          y: y + sMinY,
          w: sMaxX - sMinX + 1,
          h: sMaxY - sMinY + 1,
          cx: x + (sMinX + sMaxX) * 0.5,
          cy: y + (sMinY + sMaxY) * 0.5,
        }
      : { x, y, w, h, cx: x + w * 0.5, cy: y + h * 0.5 };

  return {
    ...eyePart,
    scleraCanvas,
    lashCanvas,
    scleraBBox,
  };
}

function separatePupilHighlights(pupilPart) {
  if (!pupilPart) return null;
  const { canvas, w, h } = pupilPart;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const src = ctx.getImageData(0, 0, w, h);
  const d = src.data;

  const hiCanvas = document.createElement('canvas');
  hiCanvas.width = w;
  hiCanvas.height = h;
  const hCtx = hiCanvas.getContext('2d');
  const hImg = hCtx.createImageData(w, h);

  for (let py = 0; py < Math.floor(h * 0.65); py++) {
    for (let px = 0; px < w; px++) {
      const i = (py * w + px) << 2;
      if (d[i + 3] < 100) continue;
      const r = d[i], g = d[i + 1], b = d[i + 2];
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      if (luma > 224) {
        const strength = Math.min(1, (luma - 224) / 28);
        hImg.data[i] = 255;
        hImg.data[i + 1] = 255;
        hImg.data[i + 2] = 255;
        hImg.data[i + 3] = Math.round(d[i + 3] * strength * 0.92);
      }
    }
  }
  hCtx.putImageData(hImg, 0, 0);

  return {
    ...pupilPart,
    highlightCanvas: hiCanvas,
  };
}

export function extractLegMask(bodyCanvas) {
  const srcW = bodyCanvas.width;
  const srcH = bodyCanvas.height;
  // Upgraded to 1024x1024 + 3px silhouette dilation -> ZERO pale edge halo on dark stockings!
  const mw = 1024;
  const mh = 1024;
  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = mw;
  maskCanvas.height = mh;
  const mctx = maskCanvas.getContext('2d');

  const tmp = document.createElement('canvas');
  tmp.width = mw;
  tmp.height = mh;
  const tctx = tmp.getContext('2d', { willReadFrequently: true });
  tctx.drawImage(bodyCanvas, 0, 0, srcW, srcH, 0, 0, mw, mh);
  const src = tctx.getImageData(0, 0, mw, mh).data;

  const out = mctx.createImageData(mw, mh);
  const od = out.data;

  // Covers thighs & over-knee socks (y >= 824 in 1024 space -> y >= 1648 in 2048 space!)
  const yStart = Math.floor(mh * 0.802);
  const xMin = Math.floor(mw * 0.36);
  const xMax = Math.ceil(mw * 0.64);
  const midSplit = Math.floor(mw * 0.5);

  for (let y = yStart; y < mh; y++) {
    let lMin = 9999, lMax = -1, rMin = 9999, rMax = -1;
    for (let x = xMin; x <= xMax; x++) {
      const a = src[(y * mw + x) * 4 + 3];
      if (a > 36) {
        if (x < midSplit) {
          if (x < lMin) lMin = x;
          if (x > lMax) lMax = x;
        } else {
          if (x < rMin) rMin = x;
          if (x > rMax) rMax = x;
        }
      }
    }

    for (let x = xMin; x <= xMax; x++) {
      const i = (y * mw + x) * 4;
      const a = src[i + 3];
      if (a < 10) continue;

      const r = src[i], g = src[i + 1], b = src[i + 2];

      // Protect cute cat garter bow on left sock (scaled cleanly to 1024 space!)
      const inBowBox = x >= 400 && x <= 466 && y >= 938 && y <= 1012;
      const isSaturatedBlue = b > r + 18 && b > 140;
      const inCatHead = x >= 412 && x <= 450 && y >= 942 && y <= 980;
      if (inBowBox && (isSaturatedBlue || inCatHead)) continue;

      const isWarmSkin = r > b + 4 && r > 145 && g > 105;
      const isDarkOutline = a >= 10 && Math.max(r, g, b) < 165;
      const isSockRegion = y >= 926;

      let skinW = 0;
      let sockW = 0;

      if (!isSockRegion) {
        // Include warm peach thigh skin + thigh outline pixels (excludes white safety shorts!)
        if (isWarmSkin || (isDarkOutline && y >= Math.floor(mh * 0.808))) skinW = 255;
      } else {
        if (y < 934 && isWarmSkin) skinW = 255;
        else sockW = 255;
      }

      if (skinW > 0 || sockW > 0) {
        let normX = 0.5;
        if (x < midSplit && lMax > lMin) normX = (x - lMin) / (lMax - lMin);
        else if (x >= midSplit && rMax > rMin) normX = (x - rMin) / (rMax - rMin);
        od[i] = skinW;
        od[i + 1] = sockW;
        od[i + 2] = Math.round(Math.max(0, Math.min(1, normX)) * 255);
        od[i + 3] = 255;
      }
    }
  }

  // 3-pass outward dilation ONLY into transparent outer border (src alpha < 45)
  // so bilinear GPU filtering NEVER dilutes dark stockings into a white outer edge halo!
  const copyBuf = new Uint8ClampedArray(od.length);
  for (let pass = 0; pass < 3; pass++) {
    copyBuf.set(od);
    for (let y = Math.max(1, yStart - 1); y < mh - 1; y++) {
      for (let x = xMin - 3; x <= xMax + 3; x++) {
        const idx = (y * mw + x) * 4;
        if (copyBuf[idx] > 0 || copyBuf[idx + 1] > 0) continue;
        // Never bleed into the protected cat bow or opaque non-leg pixels!
        if (src[idx + 3] > 90) continue;
        const nIdxList = [idx - 4, idx + 4, idx - mw * 4, idx + mw * 4];
        for (const ni of nIdxList) {
          if (copyBuf[ni] > 0 || copyBuf[ni + 1] > 0) {
            od[idx] = copyBuf[ni];
            od[idx + 1] = copyBuf[ni + 1];
            od[idx + 2] = copyBuf[ni + 2];
            break;
          }
        }
      }
    }
  }

  for (let p = 0; p < mw * mh; p++) od[p * 4 + 3] = 255;
  mctx.putImageData(out, 0, 0);
  return maskCanvas;
}

function trimFaceDuplicateNeck(faceCanvas) {
  const w = faceCanvas.width;
  const h = faceCanvas.height;
  const ctx = faceCanvas.getContext('2d', { willReadFrequently: true });
  const x0 = Math.floor(w * 0.44);
  const x1 = Math.ceil(w * 0.56);
  const y0 = Math.floor(h * 0.244);
  const y1 = Math.min(h, Math.ceil(h * 0.38));
  const rw = x1 - x0;
  const rh = y1 - y0;
  if (rw <= 0 || rh <= 0) return;

  const img = ctx.getImageData(x0, y0, rw, rh);
  const d = img.data;

  // Quick check: if bottom area y > 650 is already empty (e.g. brand-new 06_face.png!), skip!
  let hasLowerNeck = false;
  const checkStart = Math.floor(h * 0.318) - y0;
  for (let ry = checkStart; ry < rh && !hasLowerNeck; ry += 3) {
    for (let rx = 0; rx < rw; rx += 3) {
      if (d[(ry * rw + rx) * 4 + 3] > 60) {
        hasLowerNeck = true;
        break;
      }
    }
  }
  if (!hasLowerNeck) return;

  const rawChinY = new Int32Array(rw).fill(-1);
  const maxScanRow = Math.min(rh - 1, Math.floor(h * 0.308) - y0);

  for (let rx = 0; rx < rw; rx++) {
    let sawBrightSkin = false;
    for (let ry = 0; ry <= maxScanRow; ry++) {
      const i = (ry * rw + rx) * 4;
      if (d[i + 3] < 80) continue;
      const luma = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      if (luma > 195) {
        sawBrightSkin = true;
      } else if (sawBrightSkin && luma < 176) {
        let lineEnd = ry;
        while (lineEnd + 1 <= maxScanRow) {
          const ni = ((lineEnd + 1) * rw + rx) * 4;
          if (d[ni + 3] < 80) break;
          const nl = 0.299 * d[ni] + 0.587 * d[ni + 1] + 0.114 * d[ni + 2];
          if (nl < 178) lineEnd++;
          else break;
        }
        rawChinY[rx] = lineEnd;
        break;
      }
    }
  }

  const chinY = new Int32Array(rawChinY);
  for (let rx = 2; rx < rw - 2; rx++) {
    if (chinY[rx] < 0) {
      let sum = 0, cnt = 0;
      for (let k = -4; k <= 4; k++) {
        const idx = rx + k;
        if (idx >= 0 && idx < rw && rawChinY[idx] >= 0) {
          sum += rawChinY[idx];
          cnt++;
        }
      }
      if (cnt > 0) chinY[rx] = Math.round(sum / cnt);
    }
  }

  const hardCutRow = Math.floor(h * 0.305) - y0;
  for (let rx = 0; rx < rw; rx++) {
    const cut = chinY[rx] >= 0 ? chinY[rx] : hardCutRow;
    for (let ry = cut + 1; ry < rh; ry++) {
      const i = (ry * rw + rx) * 4;
      const dist = ry - cut;
      if (dist <= 2) d[i + 3] = Math.round(d[i + 3] * (1.0 - dist / 3.0));
      else d[i + 3] = 0;
    }
  }

  ctx.putImageData(img, x0, y0);
}

function extendBodyNeckTop(bodyCanvas) {
  const w = bodyCanvas.width;
  const h = bodyCanvas.height;
  const ctx = bodyCanvas.getContext('2d', { willReadFrequently: true });
  const x0 = Math.floor(w * 0.46);
  const x1 = Math.ceil(w * 0.54);
  const y0 = Math.floor(h * 0.265);
  const y1 = Math.ceil(h * 0.335);
  const rw = x1 - x0;
  const rh = y1 - y0;
  if (rw <= 0 || rh <= 0) return;

  const img = ctx.getImageData(x0, y0, rw, rh);
  const d = img.data;
  const extendPx = Math.round(h * 0.022);

  for (let rx = 0; rx < rw; rx++) {
    let topSolid = -1;
    for (let ry = 0; ry < rh; ry++) {
      if (d[(ry * rw + rx) * 4 + 3] > 210) {
        topSolid = ry;
        break;
      }
    }
    if (topSolid < 0) continue;
    const sampleY = Math.min(rh - 1, topSolid + 4);
    const si = (sampleY * rw + rx) * 4;
    const sr = d[si], sg = d[si + 1], sb = d[si + 2];

    const fillStart = Math.max(0, topSolid - extendPx);
    for (let ry = fillStart; ry <= topSolid + 1; ry++) {
      const i = (ry * rw + rx) * 4;
      const t = (topSolid - ry) / Math.max(1, extendPx);
      const shade = 1.0 - t * 0.1;
      const alphaFade = ry < fillStart + 5 ? (ry - fillStart) / 5 : 1.0;
      d[i] = Math.round(sr * shade);
      d[i + 1] = Math.round(sg * shade);
      d[i + 2] = Math.round(sb * shade);
      d[i + 3] = Math.max(d[i + 3], Math.round(255 * alphaFade));
    }
  }

  ctx.putImageData(img, x0, y0);
}

/**
 * Split torso_legs cleanly at waist (y ≈ 1168) into:
 * - lowerLegs (y >= 1152, safety shorts + thighs + over-knee socks -> draws UNDER pleated skirt!)
 * - upperTorso (y <= 1184, neck + sailor top + chest bow -> draws ABOVE arms shoulder seam & skirt waist!)
 */
function splitTorsoAndLegs(canvas) {
  const w = canvas.width;
  const h = canvas.height;
  const waistY = Math.round(h * 0.582); // ~1192px right at bottom outline of sailor jacket hem!

  const upper = document.createElement('canvas');
  upper.width = w;
  upper.height = h;
  const uCtx = upper.getContext('2d');
  uCtx.drawImage(canvas, 0, 0, w, waistY + 4, 0, 0, w, waistY + 4);

  const lower = document.createElement('canvas');
  lower.width = w;
  lower.height = h;
  const lCtx = lower.getContext('2d');
  lCtx.drawImage(canvas, 0, waistY - 18, w, h - (waistY - 18), 0, waistY - 18, w, h - (waistY - 18));

  const upperTop = Math.floor(h * 0.252);
  const lowerTop = waistY - 22;
  return {
    upperCanvas: upper,
    lowerCanvas: lower,
    upperBBox: { x: Math.floor(w * 0.30), y: upperTop, w: Math.ceil(w * 0.40), h: waistY + 12 - upperTop },
    lowerBBox: { x: Math.floor(w * 0.30), y: lowerTop, w: Math.ceil(w * 0.40), h: h - lowerTop },
  };
}

export function extractLayerSubParts(role, keyedCanvas) {
  const w = keyedCanvas.width;
  const h = keyedCanvas.height;
  const halfW = w * 0.5;

  if (role === 'body') {
    extendBodyNeckTop(keyedCanvas);
    return { legMaskCanvas: extractLegMask(keyedCanvas) };
  }

  if (role === 'torso_legs') {
    extendBodyNeckTop(keyedCanvas);
    const split = splitTorsoAndLegs(keyedCanvas);
    return {
      ...split,
      legMaskCanvas: extractLegMask(keyedCanvas),
    };
  }

  if (role === 'arms') {
    const armL = cropRegion(keyedCanvas, 0, 0, halfW, h);
    const armR = cropRegion(keyedCanvas, halfW, 0, w, h);
    if (armL) {
      armL.pivotX = armL.x + armL.w * 0.90;
      armL.pivotY = armL.y + armL.h * 0.055;
    }
    if (armR) {
      armR.pivotX = armR.x + armR.w * 0.10;
      armR.pivotY = armR.y + armR.h * 0.055;
    }
    return { armL, armR };
  }

  if (role === 'cat_tail') {
    const tail = cropRegion(keyedCanvas, Math.floor(w * 0.45), Math.floor(h * 0.65), w, h);
    if (tail) {
      tail.pivotX = tail.x + tail.w * 0.12;
      tail.pivotY = tail.y + tail.h * 0.16;
      // Visible exit point behind right hip for accurate Pivot HUD display!
      tail.hudX = tail.x + tail.w * 0.36;
      tail.hudY = tail.y + tail.h * 0.30;
    }
    return { tail };
  }

  if (role === 'cat_ears') {
    const earL = cropRegion(keyedCanvas, 0, 0, halfW, Math.floor(h * 0.3));
    const earR = cropRegion(keyedCanvas, halfW, 0, w, Math.floor(h * 0.3));
    if (earL) {
      earL.pivotX = earL.x + earL.w * 0.72;
      earL.pivotY = earL.y + earL.h * 0.78;
    }
    if (earR) {
      earR.pivotX = earR.x + earR.w * 0.28;
      earR.pivotY = earR.y + earR.h * 0.78;
    }
    return { earL, earR };
  }

  if (role === 'face') {
    trimFaceDuplicateNeck(keyedCanvas);
    return null;
  }

  if (role === 'eyes') {
    const leftRaw = cropRegion(keyedCanvas, 0, 0, halfW, h);
    const rightRaw = cropRegion(keyedCanvas, halfW, 0, w, h);
    return {
      left: segmentEyeSide(leftRaw),
      right: segmentEyeSide(rightRaw),
    };
  }

  if (role === 'pupils') {
    return {
      left: separatePupilHighlights(cropRegion(keyedCanvas, 0, 0, halfW, h)),
      right: separatePupilHighlights(cropRegion(keyedCanvas, halfW, 0, w, h)),
    };
  }

  if (role === 'brows_mouth') {
    const splitY = Math.round(h * 0.235);
    return {
      browL: cropRegion(keyedCanvas, 0, 0, halfW, splitY),
      browR: cropRegion(keyedCanvas, halfW, 0, w, splitY),
      mouth: cropRegion(keyedCanvas, 0, splitY, w, h),
    };
  }

  if (role === 'mouth_open') {
    return {
      mouthOpen: cropRegion(keyedCanvas, Math.floor(w * 0.42), Math.floor(h * 0.22), Math.ceil(w * 0.58), Math.ceil(h * 0.34)),
    };
  }

  if (role === 'side_hair') {
    const sideL = cropRegion(keyedCanvas, 0, 0, halfW, h);
    const sideR = cropRegion(keyedCanvas, halfW, 0, w, h);
    if (sideL) {
      sideL.pivotX = sideL.x + sideL.w * 0.85;
      sideL.pivotY = sideL.y + sideL.h * 0.08;
    }
    if (sideR) {
      sideR.pivotX = sideR.x + sideR.w * 0.15;
      sideR.pivotY = sideR.y + sideR.h * 0.08;
    }
    return { sideL, sideR };
  }

  if (role === 'accessories') {
    const splitX = Math.round(w * 0.48);
    const ribbon = cropRegion(keyedCanvas, 0, 0, splitX, h);
    const catClip = cropRegion(keyedCanvas, splitX, 0, w, h);
    if (ribbon) {
      ribbon.pivotX = ribbon.x + ribbon.w * 0.74;
      ribbon.pivotY = ribbon.y + ribbon.h * 0.11;
    }
    return { ribbon, catClip };
  }

  return null;
}
