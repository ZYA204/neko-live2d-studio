/**
 * psdExporter.js
 * Pure JavaScript, Zero-Dependency Live2D Cubism Editor Standard `.psd` Binary Writer!
 * Packs all 14 transparent RGBA character layers into organized Photoshop/Cubism layer groups
 * with PackBits RLE compression (compact, lossless, opens directly in Live2D Cubism Editor,
 * Adobe Photoshop, Photopea, and Clip Studio Paint!).
 */

const FOLDER_SPEC = [
  { name: 'BackHair_Tail', roles: ['back_hair', 'cat_tail'] },
  { name: 'Body_Outfit', roles: ['torso_legs', 'skirt', 'body'] },
  { name: 'Arms', roles: ['arms'] },
  { name: 'Face_Ears', roles: ['cat_ears', 'face'] },
  { name: 'Facial_Features', roles: ['eyes', 'pupils', 'brows_mouth', 'mouth_open'] },
  { name: 'Front_Side_Hair', roles: ['side_hair', 'front_hair'] },
  { name: 'Accessories', roles: ['accessories', 'custom'] },
];

class BinaryWriter {
  constructor(initialCap = 1024 * 64) {
    this.buf = new Uint8Array(initialCap);
    this.pos = 0;
  }

  _ensure(extra) {
    const need = this.pos + extra;
    if (need <= this.buf.length) return;
    let cap = this.buf.length * 2;
    while (cap < need) cap *= 2;
    const next = new Uint8Array(cap);
    next.set(this.buf.subarray(0, this.pos));
    this.buf = next;
  }

  u8(v) {
    this._ensure(1);
    this.buf[this.pos++] = v & 0xff;
  }

  u16(v) {
    this._ensure(2);
    this.buf[this.pos++] = (v >>> 8) & 0xff;
    this.buf[this.pos++] = v & 0xff;
  }

  i16(v) {
    this.u16(v < 0 ? 0x10000 + v : v);
  }

  u32(v) {
    this._ensure(4);
    this.buf[this.pos++] = (v >>> 24) & 0xff;
    this.buf[this.pos++] = (v >>> 16) & 0xff;
    this.buf[this.pos++] = (v >>> 8) & 0xff;
    this.buf[this.pos++] = v & 0xff;
  }

  i32(v) {
    this.u32(v < 0 ? 0x100000000 + v : v);
  }

  ascii(str) {
    this._ensure(str.length);
    for (let i = 0; i < str.length; i++) {
      this.buf[this.pos++] = str.charCodeAt(i) & 0x7f;
    }
  }

  bytes(arr) {
    this._ensure(arr.length);
    this.buf.set(arr, this.pos);
    this.pos += arr.length;
  }

  zeros(count) {
    if (count <= 0) return;
    this._ensure(count);
    this.buf.fill(0, this.pos, this.pos + count);
    this.pos += count;
  }

  /** Write a 4-byte-padded Pascal string (ASCII-safe for PSD legacy layer names) */
  pascal4(str) {
    const safe = str.replace(/[^\x20-\x7e]/g, '_').slice(0, 255);
    const total = 1 + safe.length;
    const pad = (4 - (total % 4)) % 4;
    this.u8(safe.length);
    this.ascii(safe);
    this.zeros(pad);
  }

  /** Write a PSD Unicode string ('luni' extra block supports Chinese layer names cleanly!) */
  unicodeBlock(name) {
    const len = name.length;
    const dataLen = 4 + len * 2;
    const pad = (4 - (dataLen % 4)) % 4;
    this.ascii('8BIMluni');
    this.u32(dataLen + pad);
    this.u32(len);
    for (let i = 0; i < len; i++) this.u16(name.charCodeAt(i));
    this.zeros(pad);
  }

  /** Write a PSD Folder Divider block ('lsct': 1 = open folder, 3 = bounding divider) */
  sectionDividerBlock(type) {
    this.ascii('8BIMlsct');
    if (type === 3) {
      this.u32(4);
      this.u32(3);
    } else {
      this.u32(12);
      this.u32(type);
      this.ascii('8BIMpass');
    }
  }

  toUint8Array() {
    return this.buf.subarray(0, this.pos);
  }
}

/** Standard PSD PackBits RLE encoder for one scanline */
function packBitsRow(src, offset, length) {
  const out = [];
  let i = 0;
  while (i < length) {
    // Check for run of >= 3 identical bytes
    let run = 1;
    while (i + run < length && run < 128 && src[offset + i + run] === src[offset + i]) {
      run++;
    }
    if (run >= 3) {
      out.push((257 - run) & 0xff, src[offset + i]);
      i += run;
    } else {
      const litStart = i;
      let litLen = 0;
      while (i < length && litLen < 128) {
        let nextRun = 1;
        while (i + nextRun < length && nextRun < 3 && src[offset + i + nextRun] === src[offset + i]) {
          nextRun++;
        }
        if (nextRun >= 3 && litLen > 0) break;
        i++;
        litLen++;
      }
      out.push(litLen - 1);
      for (let k = 0; k < litLen; k++) out.push(src[offset + litStart + k]);
    }
  }
  return out;
}

/** Encode one full single-channel 2D plane into PSD RLE format (compression = 1) */
function encodeChannelRLE(plane, w, h) {
  const rowCounts = new Uint16Array(h);
  const chunks = [];
  let totalPayload = 0;

  for (let y = 0; y < h; y++) {
    const encoded = packBitsRow(plane, y * w, w);
    rowCounts[y] = encoded.length;
    chunks.push(encoded);
    totalPayload += encoded.length;
  }

  const out = new Uint8Array(2 + h * 2 + totalPayload);
  // Compression = 1 (RLE)
  out[0] = 0;
  out[1] = 1;
  let p = 2;
  for (let y = 0; y < h; y++) {
    out[p++] = (rowCounts[y] >>> 8) & 0xff;
    out[p++] = rowCounts[y] & 0xff;
  }
  for (let y = 0; y < h; y++) {
    const c = chunks[y];
    for (let k = 0; k < c.length; k++) out[p++] = c[k];
  }
  return out;
}

/** Extract tight non-transparent RGBA planes from a layer canvas */
function extractLayerRecord(layer) {
  const canvas = layer.canvas;
  const fullW = canvas.width;
  const fullH = canvas.height;
  const b = layer.bbox || { x: 0, y: 0, w: fullW, h: fullH };
  const x0 = Math.max(0, Math.floor(b.x));
  const y0 = Math.max(0, Math.floor(b.y));
  const x1 = Math.min(fullW, Math.ceil(b.x + b.w));
  const y1 = Math.min(fullH, Math.ceil(b.y + b.h));
  const w = Math.max(1, x1 - x0);
  const h = Math.max(1, y1 - y0);

  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const rgba = ctx.getImageData(x0, y0, w, h).data;
  const pxCount = w * h;

  const chR = new Uint8Array(pxCount);
  const chG = new Uint8Array(pxCount);
  const chB = new Uint8Array(pxCount);
  const chA = new Uint8Array(pxCount);

  for (let i = 0; i < pxCount; i++) {
    const o = i << 2;
    chR[i] = rgba[o];
    chG[i] = rgba[o + 1];
    chB[i] = rgba[o + 2];
    chA[i] = rgba[o + 3];
  }

  // Channel IDs: -1 = Alpha, 0 = Red, 1 = Green, 2 = Blue
  const channels = [
    { id: -1, data: encodeChannelRLE(chA, w, h) },
    { id: 0, data: encodeChannelRLE(chR, w, h) },
    { id: 1, data: encodeChannelRLE(chG, w, h) },
    { id: 2, data: encodeChannelRLE(chB, w, h) },
  ];

  const baseName = `${layer.index}_${layer.name}`;
  return {
    type: 'layer',
    name: baseName,
    top: y0,
    left: x0,
    bottom: y0 + h,
    right: x0 + w,
    visible: layer.visible !== false,
    channels,
  };
}

function makeFolderRecord(name, isStart) {
  const emptyCh = new Uint8Array([0, 0]); // Raw 0-byte channel
  return {
    type: isStart ? 'folder_open' : 'folder_end',
    name: isStart ? name : '</Layer group>',
    top: 0,
    left: 0,
    bottom: 0,
    right: 0,
    visible: true,
    channels: [
      { id: -1, data: emptyCh },
      { id: 0, data: emptyCh },
      { id: 1, data: emptyCh },
      { id: 2, data: emptyCh },
    ],
  };
}

/**
 * Build a complete Live2D Cubism Editor compatible `.psd` Blob from loaded character layers!
 * Note: PSD stores layers bottom-to-top, and folder order is:
 *   [folder_end (lsct=3)] -> [child layers bottom-to-top] -> [folder_open (lsct=1, group name)]
 */
export async function exportCubismPSD(layers, onProgress = () => {}) {
  if (!layers || !layers.length) throw new Error('没有可导出的图层');

  const docW = layers[0].canvas.width || 2048;
  const docH = layers[0].canvas.height || 2048;

  // Group layers bottom-to-top into Cubism standard folders
  const records = [];
  const used = new Set();

  let done = 0;
  for (const grp of FOLDER_SPEC) {
    const matched = layers.filter((l) => !used.has(l.id) && grp.roles.includes(l.role));
    if (!matched.length) continue;

    records.push(makeFolderRecord(grp.name, false)); // Bottom divider
    for (const l of matched) {
      used.add(l.id);
      records.push(extractLayerRecord(l));
      done++;
      onProgress(Math.round((done / layers.length) * 75), `压缩图层 ${l.index}_${l.name}...`);
      await new Promise((r) => setTimeout(r, 0));
    }
    records.push(makeFolderRecord(grp.name, true)); // Top folder header
  }

  // Any remaining custom layers
  for (const l of layers) {
    if (!used.has(l.id)) {
      records.push(extractLayerRecord(l));
    }
  }

  onProgress(82, '生成合成预览图...');
  await new Promise((r) => setTimeout(r, 0));

  // Build merged composite canvas for PSD Image Data section (required by Photoshop/Cubism preview)
  const compCanvas = document.createElement('canvas');
  compCanvas.width = docW;
  compCanvas.height = docH;
  const cCtx = compCanvas.getContext('2d', { willReadFrequently: true });
  for (const l of layers) {
    if (l.visible !== false && l.canvas) {
      cCtx.drawImage(l.canvas, 0, 0);
    }
  }
  const compRgba = cCtx.getImageData(0, 0, docW, docH).data;
  const pxTotal = docW * docH;
  const mR = new Uint8Array(pxTotal);
  const mG = new Uint8Array(pxTotal);
  const mB = new Uint8Array(pxTotal);
  const mA = new Uint8Array(pxTotal);
  for (let i = 0; i < pxTotal; i++) {
    const o = i << 2;
    mR[i] = compRgba[o];
    mG[i] = compRgba[o + 1];
    mB[i] = compRgba[o + 2];
    mA[i] = compRgba[o + 3];
  }

  onProgress(92, '写入 PSD 二进制结构...');
  await new Promise((r) => setTimeout(r, 0));

  const w = new BinaryWriter(1024 * 512);

  // 1. File Header Section (26 bytes)
  w.ascii('8BPS');
  w.u16(1);       // Version 1 (PSD)
  w.zeros(6);     // Reserved
  w.u16(4);       // 4 channels (RGBA)
  w.u32(docH);    // Height
  w.u32(docW);    // Width
  w.u16(8);       // 8 bits per channel
  w.u16(3);       // Color mode: RGB

  // 2. Color Mode Data Section (empty)
  w.u32(0);

  // 3. Image Resources Section (empty)
  w.u32(0);

  // 4. Layer and Mask Information Section
  const layerInfo = new BinaryWriter(1024 * 256);
  // Negative layer count tells PSD readers the first alpha channel is merged transparency
  layerInfo.i16(-records.length);

  for (const rec of records) {
    layerInfo.i32(rec.top);
    layerInfo.i32(rec.left);
    layerInfo.i32(rec.bottom);
    layerInfo.i32(rec.right);
    layerInfo.u16(rec.channels.length);
    for (const ch of rec.channels) {
      layerInfo.i16(ch.id);
      layerInfo.u32(ch.data.length);
    }
    layerInfo.ascii('8BIM');
    layerInfo.ascii(rec.type === 'folder_open' ? 'pass' : 'norm');
    layerInfo.u8(255); // Opacity 100%
    layerInfo.u8(0);   // Clipping base
    const flags = (rec.visible ? 0 : 2) | (rec.type !== 'layer' ? 24 : 0);
    layerInfo.u8(flags);
    layerInfo.u8(0);   // Filler

    // Extra Data Field
    const extra = new BinaryWriter(128);
    extra.u32(0); // Layer mask data = 0
    extra.u32(0); // Blending ranges = 0
    extra.pascal4(rec.name);
    extra.unicodeBlock(rec.name);
    if (rec.type === 'folder_open') extra.sectionDividerBlock(1);
    else if (rec.type === 'folder_end') extra.sectionDividerBlock(3);

    const extraBytes = extra.toUint8Array();
    layerInfo.u32(extraBytes.length);
    layerInfo.bytes(extraBytes);
  }

  // Channel image data following layer records
  for (const rec of records) {
    for (const ch of rec.channels) {
      layerInfo.bytes(ch.data);
    }
  }

  // Pad layerInfo to even length
  if (layerInfo.pos % 2 !== 0) layerInfo.u8(0);
  const layerInfoBytes = layerInfo.toUint8Array();

  // Layer & Mask section total length = 4 (layerInfo len) + layerInfoBytes.length + 4 (global mask len = 0)
  w.u32(4 + layerInfoBytes.length + 4);
  w.u32(layerInfoBytes.length);
  w.bytes(layerInfoBytes);
  w.u32(0); // Global layer mask info = empty

  // 5. Image Data Section (merged composite RLE-encoded across all 4 channels!)
  const mergedChannels = [mR, mG, mB, mA];
  const allRowCounts = new Uint16Array(docH * 4);
  const allRowChunks = [];
  for (let c = 0; c < 4; c++) {
    const plane = mergedChannels[c];
    for (let y = 0; y < docH; y++) {
      const enc = packBitsRow(plane, y * docW, docW);
      allRowCounts[c * docH + y] = enc.length;
      allRowChunks.push(enc);
    }
  }
  w.u16(1); // Compression = 1 (PackBits RLE)
  for (let i = 0; i < allRowCounts.length; i++) w.u16(allRowCounts[i]);
  for (let i = 0; i < allRowChunks.length; i++) w.bytes(allRowChunks[i]);

  onProgress(100, 'PSD 打包完成！');
  return new Blob([w.toUint8Array()], { type: 'application/octet-stream' });
}
