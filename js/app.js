/**
 * app.js
 * Main Studio Controller for NEKO·Live2D WebGL2 Workbench.
 * Orchestrates:
 *  - Pixel-level Green Screen Chroma Keying & Leg/Highlight Segmentation
 *  - Zero-SDK WebGL2 FFD Mesh & Stencil Rendering + Live Wireframe & Pivot HUD
 *  - 10 Rich Expressions + 7 Original Stockings + 7 Original Headtops + 6 Original Mood Props
 *  - 12-Chain Spring Physics + Live Telemetry + Undo/Redo History
 *  - ARKit 52 MediaPipe Face Tracking (Calibration, Privacy Point-Cloud, Gains, Mic Lip-Sync)
 *  - Dual-Mode TTS Speech Lip-Sync (Browser Built-in & OpenAI/SiliconFlow/Groq Cloud API)
 *  - Desktop Pet PiP Window, OBS ?obs=1 True Transparent Source, Clean UI Mode, Light/Dark Theme
 */

import {
  DEFAULT_KEY_SETTINGS,
  processGreenScreenImage,
  createLayerThumbnail,
  extractLayerSubParts,
} from './chromaKey.js';
import {
  STOCKING_STYLES,
  HEADTOP_STYLES,
  MOOD_PROPS,
} from './cosmetics.js';
import {
  BASE_PARAMS,
  EXPRESSION_PRESETS,
  EXPRESSION_LIST,
  MOTION_LIST,
  Live2DPhysicsEngine,
} from './physics.js';
import {
  CAMERA_PRESETS,
  Live2DWebGLRenderer,
} from './webglRenderer.js';
import { FaceAndVoiceTracker } from './faceTracker.js';
import {
  CLOUD_TTS_PROVIDERS,
  SAMPLE_PHRASES,
  TTSSpeechEngine,
} from './ttsEngine.js';
import { StudioAudioEngine } from './audioEngine.js';
import { exportCubismPSD } from './psdExporter.js';
import { I18N } from './i18n.js';

const TOUCH_LINES = {
  headpat: ['摸头好舒服喵～ ♪', '咕噜咕噜… 再摸一下嘛♡', '喵呜～ 乖巧蹭蹭', '头发要被揉乱啦♡'],
  cheek: ['呀！不要戳脸蛋啦 >_<', '软软的吧？不许捏！', '呜呜… 鼓腮警告！', '好痒呀喵～'],
  boing: ['弹跳！弹性满分喵～', '哇啊！吓了一跳啦♪', '轻飘飘跳起来了～', '裙摆飞起来啦！'],
};

function pickRandom(list) {
  return list[Math.floor(Math.random() * list.length)];
}

// 14-Layer Fine-Split Transparent RGBA Manifest (GitHub Pages static fallback)
const DEFAULT_LAYER_MANIFEST = [
  { filename: '00_back_hair.png', url: './layers/00_back_hair.png' },
  { filename: '01_cat_tail.png', url: './layers/01_cat_tail.png' },
  { filename: '02_torso_legs.png', url: './layers/02_torso_legs.png' },
  { filename: '03_skirt.png', url: './layers/03_skirt.png' },
  { filename: '04_arms.png', url: './layers/04_arms.png' },
  { filename: '05_cat_ears.png', url: './layers/05_cat_ears.png' },
  { filename: '06_face.png', url: './layers/06_face.png' },
  { filename: '07_eyes.png', url: './layers/07_eyes.png' },
  { filename: '08_pupils.png', url: './layers/08_pupils.png' },
  { filename: '09_brows_mouth.png', url: './layers/09_brows_mouth.png' },
  { filename: '10_mouth_open.png', url: './layers/10_mouth_open.png' },
  { filename: '11_side_hair.png', url: './layers/11_side_hair.png' },
  { filename: '12_front_bangs.png', url: './layers/12_front_bangs.png' },
  { filename: '13_accessories.png', url: './layers/13_accessories.png' },
];

const ROLE_META = {
  back_hair: { label: '后发长发', order: 0 },
  cat_tail: { label: '白色猫尾', order: 1 },
  torso_legs: { label: '躯干与双腿', order: 2 },
  skirt: { label: '百褶裙与飘带', order: 3 },
  arms: { label: '左右灯笼袖双臂', order: 4 },
  body: { label: '身体底模', order: 2 },
  cat_ears: { label: '左右猫耳', order: 5 },
  face: { label: '纯净脸蛋', order: 6 },
  eyes: { label: '眼白与睫毛', order: 7 },
  pupils: { label: '蓝紫瞳孔', order: 8 },
  brows_mouth: { label: '眉毛与微笑', order: 9 },
  mouth_open: { label: '原画张嘴', order: 10 },
  side_hair: { label: '左右长鬓发', order: 11 },
  front_hair: { label: '中心前刘海', order: 12 },
  accessories: { label: '头饰蝴蝶结', order: 13 },
};

const PARAM_GROUPS = {
  head: ['angleX', 'angleY', 'angleZ', 'bodyZ', 'armSwing', 'earDroop'],
  eyes: ['eyeLOpen', 'eyeROpen', 'eyeLSmile', 'eyeRSmile', 'eyeBallX', 'eyeBallY', 'starryEye', 'heartEye', 'dizzyEye', 'tearLevel'],
  face: ['browY', 'browAngle', 'browCurve', 'mouthOpen', 'mouthForm', 'mouthStyle', 'cheekPuff', 'blush'],
};

const PARAM_READOUT_MAP = {
  angleX: 'valAngleX',
  angleY: 'valAngleY',
  angleZ: 'valAngleZ',
  bodyZ: 'valBodyZ',
  armSwing: 'valArmSwing',
  earDroop: 'valEarDroop',
  eyeLOpen: 'valEyeL',
  eyeROpen: 'valEyeR',
  eyeLSmile: 'valEyeSmile',
  eyeBallX: 'valEyeBallX',
  eyeBallY: 'valEyeBallY',
  starryEye: 'valStarryEye',
  heartEye: 'valHeartEye',
  dizzyEye: 'valDizzyEye',
  tearLevel: 'valTearLevel',
  browY: 'valBrowY',
  browAngle: 'valBrowAngle',
  browCurve: 'valBrowCurve',
  mouthOpen: 'valMouthOpen',
  mouthForm: 'valMouthForm',
  cheekPuff: 'valCheekPuff',
  blush: 'valBlush',
  wind: 'valWind',
};

function inferLayerRole(filename, fallbackIdx) {
  const n = filename.toLowerCase();
  if (n.includes('back_hair') || n.includes('silver_long_hair')) return 'back_hair';
  if (n.includes('cat_tail') || n.includes('tail')) return 'cat_tail';
  if (n.includes('torso')) return 'torso_legs';
  if (n.includes('skirt')) return 'skirt';
  if (n.includes('arm')) return 'arms';
  if (n.includes('body')) return 'body';
  if (n.includes('cat_ear') || n.includes('ears')) return 'cat_ears';
  if (n.includes('face') || n.includes('facial')) return 'face';
  if (n.includes('pupil')) return 'pupils';
  if (n.includes('eye') && !n.includes('brow')) return 'eyes';
  if (n.includes('mouth_open')) return 'mouth_open';
  if (n.includes('brow') || n.includes('smile') || n.includes('mouth')) return 'brows_mouth';
  if (n.includes('side_hair')) return 'side_hair';
  if (n.includes('front_hair') || n.includes('front_bangs') || n.includes('bangs')) return 'front_hair';
  if (n.includes('accessor') || n.includes('headwear') || n.includes('ribbon')) return 'accessories';

  const byOrder = ['back_hair', 'body', 'face', 'eyes', 'pupils', 'brows_mouth', 'front_hair', 'accessories'];
  return byOrder[fallbackIdx] || 'custom';
}

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`无法加载图片: ${url}`));
    img.src = url;
  });
}

function formatParamValue(param, val) {
  if (param === 'angleX' || param === 'angleY' || param === 'angleZ' || param === 'bodyZ') {
    return `${val.toFixed(1)}°`;
  }
  return val.toFixed(2);
}

class Live2DStudioApp {
  constructor() {
    this.canvas = document.getElementById('live2dCanvas');
    this.pivotCanvas = document.getElementById('pivotCanvas');
    this.stageWrap = document.getElementById('stageWrap');
    this.studioShell = document.getElementById('studioShell');

    this.renderer = new Live2DWebGLRenderer(this.canvas, this.pivotCanvas);
    this.physics = new Live2DPhysicsEngine();
    this.audio = new StudioAudioEngine();

    this.keySettings = { ...DEFAULT_KEY_SETTINGS };
    this.layers = [];
    this.linkEyes = true;
    this.cleanUI = false;
    this.ttsMode = 'browser';
    this.lang = 'zh';
    this.leftCollapsed = false;
    this.rightCollapsed = false;
    this.mobileSheet = 'none';
    this.autoShowActive = false;
    this.autoShowTime = 0;
    this._autoShowStage = -1;
    this._exportingPsd = false;

    // URL OBS mode (?obs=1) & Automated 20s Demo Video Recorder (?recordDemo=1)
    const urlParams = new URLSearchParams(window.location.search);
    this.obsMode = urlParams.get('obs') === '1' || urlParams.get('obs') === 'true';
    this.recordDemoMode = urlParams.get('recordDemo') === '1';
    this._onFrameRendered = null;

    // Pointer drag pan vs click-to-touch interaction & background double-tap reset
    this.dragging = false;
    this.lastPointer = { x: 0, y: 0 };
    this.pointerDownPos = { x: 0, y: 0 };
    this.pointerMovedDist = 0;
    this._lastBgTapTime = 0;

    // FPS telemetry
    this.fpsAcc = { frames: 0, lastReport: performance.now(), fps: 60 };

    // ARKit 52 Face & Voice Tracker
    this.faceTracker = new FaceAndVoiceTracker({
      videoEl: document.getElementById('webcamVideo'),
      overlayCanvas: document.getElementById('faceOverlayCanvas'),
      onStatus: (state, msg) => this._handleTrackStatus(state, msg),
      onTrackUpdate: (data) => this._handleTrackUpdate(data),
      onMicLevel: (lvl) => this._updateMicMeter(lvl),
    });

    // Dual-Mode TTS Speech Engine
    this.tts = new TTSSpeechEngine({
      onLipSync: (openAmt, active) => this.physics.setTTSLipSync(openAmt, active),
      onStateChange: (state, msg) => this._handleTtsState(state, msg),
      onVoicesLoaded: (voices) => this._populateTtsVoices(voices),
    });

    this._buildDynamicWardrobeUI();
    this._restoreLocalSettings();
    this._bindUI();
    this._applyObsModeIfRequested();
    this._updateUndoRedoButtons();
    this._startLoop();
    this._bootLayers();
  }

  _showToast(message, type = 'info') {
    if (this.obsMode) return;
    const host = document.getElementById('toastHost');
    if (!host) return;
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = message;
    host.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.25s ease';
      setTimeout(() => el.remove(), 260);
    }, 3000);
  }

  _setLoading(visible, title = '', sub = '', pct = 0) {
    const overlay = document.getElementById('loadingOverlay');
    if (!overlay) return;
    if (!visible) {
      overlay.classList.add('hidden');
      return;
    }
    overlay.classList.remove('hidden');
    if (title) document.getElementById('loadingTitle').textContent = title;
    if (sub) document.getElementById('loadingSub').textContent = sub;
    document.getElementById('loadingFill').style.width = `${Math.round(pct)}%`;
  }

  _applyObsModeIfRequested() {
    if (!this.obsMode) return;
    document.body.classList.add('obs-mode');
    this.studioShell.classList.add('clean-ui', 'obs-mode');
    this.renderer.bgMode = 'obs';
    this.cleanUI = true;
  }

  _restoreLocalSettings() {
    // Restore saved theme
    const savedTheme = localStorage.getItem('neko_theme');
    if (savedTheme === 'dark') {
      document.documentElement.setAttribute('data-theme', 'dark');
      document.getElementById('btnThemeToggle').textContent = '☀';
    }
    const savedLang = localStorage.getItem('neko_lang');
    if (savedLang === 'en' || savedLang === 'zh') {
      this._applyLanguage(savedLang, false);
    }
    // Restore local-only Cloud TTS API key & URL
    const savedUrl = localStorage.getItem('neko_tts_url');
    const savedKey = localStorage.getItem('neko_tts_key');
    const savedModel = localStorage.getItem('neko_tts_model');
    const savedVoice = localStorage.getItem('neko_tts_voice');
    if (savedUrl) document.getElementById('ttsCloudUrl').value = savedUrl;
    if (savedKey) document.getElementById('ttsCloudKey').value = savedKey;
    if (savedModel) document.getElementById('ttsCloudModel').value = savedModel;
    if (savedVoice) document.getElementById('ttsCloudVoice').value = savedVoice;
  }

  /* ---------- Build Dynamic 10 Expressions + Original Cosmetics UI ---------- */

  _buildDynamicWardrobeUI() {
    // 1. 10 Rich Expression Buttons
    const exprGrid = document.getElementById('exprGrid');
    exprGrid.innerHTML = '';
    for (const preset of EXPRESSION_LIST) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `expr-btn${preset.id === 'idle' ? ' active' : ''}`;
      btn.dataset.preset = preset.id;
      btn.innerHTML = `<span class="e-ico">${preset.icon}</span><span>${preset.name}</span>`;
      btn.addEventListener('click', () => {
        if (this.autoShowActive) this._setAutoShow(false);
        this._setPreset(preset.id);
        if (!this.recordDemoMode) this.audio.playClick();
      });
      exprGrid.appendChild(btn);
    }

    // 1b. One-Click Animated Motion Buttons
    const motionGrid = document.getElementById('motionGrid');
    if (motionGrid) {
      motionGrid.innerHTML = '';
      for (const m of MOTION_LIST) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'motion-btn';
        btn.dataset.motion = m.id;
        btn.innerHTML = `<span class="m-ico">${m.icon}</span><span>${m.name}</span>`;
        btn.addEventListener('click', () => {
          if (this.autoShowActive) this._setAutoShow(false);
          const started = this.physics.playMotion(m.id);
          this._syncMotionButtons();
          if (!this.recordDemoMode) this.audio.playClick();
          if (started && m.id === 'sway') {
            this._showToast('已开启节拍摇摆循环 ♪（再次点击或点停止退出）');
          }
        });
        motionGrid.appendChild(btn);
      }
    }

    // 2. 7 Stocking Styles (WebGL2 Shader!)
    const stockingGrid = document.getElementById('stockingGrid');
    stockingGrid.innerHTML = '';
    for (const st of STOCKING_STYLES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `cos-btn${st.shaderId === 0 ? ' active' : ''}`;
      btn.dataset.stocking = String(st.shaderId);
      btn.title = st.desc;
      btn.textContent = st.name;
      btn.addEventListener('click', () => {
        if (this.autoShowActive) this._setAutoShow(false);
        this.renderer.stockingShaderId = st.shaderId;
        stockingGrid.querySelectorAll('.cos-btn').forEach((b) => b.classList.toggle('active', b === btn));
        if (!this.recordDemoMode) this.audio.playClick();
        // Auto-frame full-body gently if zoomed on face so user immediately sees the new stockings!
        if (this.renderer.cameraPreset === 'face') {
          this._setCameraView('full');
          this._showToast(`已换上「${st.name}」，已切回全身视角预览`);
        }
      });
      stockingGrid.appendChild(btn);
    }

    // 3. 7 Fun Headtop / Hairstyles
    const headtopGrid = document.getElementById('headtopGrid');
    headtopGrid.innerHTML = '';
    for (const ht of HEADTOP_STYLES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `cos-btn${ht.id === 'none' ? ' active' : ''}`;
      btn.dataset.headtop = ht.id;
      btn.innerHTML = `<span>${ht.icon}</span><span>${ht.name}</span>`;
      btn.addEventListener('click', () => {
        if (this.autoShowActive) this._setAutoShow(false);
        this.renderer.headtopStyle = ht.id;
        headtopGrid.querySelectorAll('.cos-btn').forEach((b) => b.classList.toggle('active', b === btn));
        this.physics.springs.headPropBounce.impulse(-16);
        if (!this.recordDemoMode) this.audio.playClick();
      });
      headtopGrid.appendChild(btn);
    }

    // 4. 6 Multi-Toggle Mood Props
    const propGrid = document.getElementById('propGrid');
    propGrid.innerHTML = '';
    for (const prop of MOOD_PROPS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cos-btn prop-btn';
      btn.dataset.prop = prop.id;
      btn.innerHTML = `<span>${prop.icon}</span><span>${prop.name}</span>`;
      btn.addEventListener('click', () => {
        const next = !this.renderer.activeProps[prop.id];
        this.renderer.activeProps[prop.id] = next;
        btn.classList.toggle('active', next);
        if (!this.recordDemoMode) this.audio.playClick();
      });
      propGrid.appendChild(btn);
    }

    // 5. TTS Sample Phrase Buttons (Chinese & English only)
    const ttsSamples = document.getElementById('ttsSamples');
    ttsSamples.innerHTML = '';
    for (const item of SAMPLE_PHRASES) {
      const phrase = typeof item === 'string' ? item : item.text;
      const lang = typeof item === 'string' ? 'zh' : item.lang;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tts-sample-btn';
      btn.textContent = lang === 'en' ? `🔤 ${phrase}` : `💬 ${phrase}`;
      btn.addEventListener('click', () => {
        document.getElementById('ttsTextInput').value = phrase;
        // Auto-select matching Chinese or English voice if available
        const sel = document.getElementById('ttsVoiceSelect');
        if (sel && this.tts.voices.length > 0) {
          const match = this.tts.voices.find((v) => (v.lang || '').toLowerCase().startsWith(lang));
          if (match) sel.value = match.voiceURI;
        }
        this._triggerTtsSpeak();
      });
      ttsSamples.appendChild(btn);
    }
  }

  /* ---------- Layer Discovery, Chroma Keying & GPU Upload ---------- */

  async _discoverLayerSources() {
    try {
      const resp = await fetch('/api/layers', { cache: 'no-store' });
      if (resp.ok) {
        const json = await resp.json();
        if (Array.isArray(json.files) && json.files.length > 0) return json.files;
      }
    } catch (_) {}
    return DEFAULT_LAYER_MANIFEST;
  }

  async _bootLayers(customFiles = null) {
    this._setLoading(true, '正在加载分层图像并执行绿幕去底...', '扫描 ./layers/ 目录...', 6);
    const tStart = performance.now();

    let sources = [];
    if (customFiles && customFiles.length) {
      sources = Array.from(customFiles)
        .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
        .map((file) => ({
          filename: file.name,
          url: URL.createObjectURL(file),
        }));
    } else {
      sources = await this._discoverLayerSources();
    }

    const prepared = sources.map((s, idx) => {
      const role = inferLayerRole(s.filename, idx);
      const numMatch = s.filename.match(/^(\d+)/);
      const seq = numMatch ? parseInt(numMatch[1], 10) : (ROLE_META[role]?.order ?? idx);
      return { ...s, role, seq };
    });
    prepared.sort((a, b) => a.seq - b.seq);

    const newLayers = [];
    let totalKeyMs = 0;

    for (let i = 0; i < prepared.length; i++) {
      const item = prepared[i];
      const meta = ROLE_META[item.role] || { label: item.filename.replace(/\.[^.]+$/, '') };
      const idxStr = String(i).padStart(2, '0');
      this._setLoading(
        true,
        `正在绿幕去底与网格构建 (${i + 1}/${prepared.length})`,
        `${idxStr} ${meta.label} — ${item.filename}`,
        12 + ((i + 0.35) / prepared.length) * 82
      );
      await new Promise((r) => setTimeout(r, 10));

      try {
        const img = await loadImage(item.url);
        const keyed = processGreenScreenImage(img, this.keySettings);
        totalKeyMs += keyed.elapsedMs;
        const thumbUrl = createLayerThumbnail(keyed.canvas, keyed.bbox);
        const subParts = extractLayerSubParts(item.role, keyed.canvas);

        newLayers.push({
          id: `layer_${idxStr}`,
          index: idxStr,
          role: item.role,
          name: meta.label,
          filename: item.filename,
          sourceImg: img,
          canvas: keyed.canvas,
          bbox: keyed.bbox,
          thumbUrl,
          subParts,
          visible: true,
          offsetX: 0,
          offsetY: 0,
        });
      } catch (err) {
        console.error('[Layers] Load/key error:', item.filename, err);
        if (String(err).includes('SecurityError') || String(err).includes('tainted')) {
          this._setLoading(false);
          this._showToast('检测到 file:// 跨域限制，请双击 start_server.bat 启动本地服务，或导入本地图层', 'error');
          return;
        }
      }
    }

    this.layers = newLayers;
    this.renderer.setLayers(this.layers);

    // Warm up one clean render and reset FPS accumulator so cold GPU upload never spikes FPS down to 2
    const warm = this.physics.step(0.016);
    this.renderer.render(warm.params, warm.physics, 0.016, this.physics.activePresetId, this.physics.time);
    this.fpsAcc = { frames: 0, lastReport: performance.now(), fps: 60 };
    const fpsEl = document.getElementById('hudFps');
    if (fpsEl) fpsEl.textContent = '60';

    const layerBadge = document.getElementById('layerCountBadge');
    if (layerBadge) layerBadge.textContent = `${this.layers.length}/14`;
    const keyBadge = document.getElementById('keyTimeBadge');
    if (keyBadge) keyBadge.textContent = `${Math.round(totalKeyMs)} ms`;
    document.getElementById('hudMeshInfo').textContent = `WebGL2 · ${this.renderer.totalTriangles} Tris`;

    this._setLoading(true, 'WebGL2 网格就绪', `已合成 ${this.layers.length} 层（${this.renderer.totalTriangles} 三角面）`, 100);
    setTimeout(() => this._setLoading(false), 160);

    if (this.layers.length > 0) {
      this._showToast(`WebGL2 引擎就绪（${Math.round(performance.now() - tStart)}ms）`, 'success');
      if (!this.obsMode && !this.recordDemoMode && !sessionStorage.getItem('neko_welcomed')) {
        sessionStorage.setItem('neko_welcomed', '1');
        setTimeout(() => {
          this._showToast(I18N[this.lang]?.welcomeTip || I18N.zh.welcomeTip, 'info');
        }, 1200);
      }
      if (this.recordDemoMode) {
        setTimeout(() => this._runAutoDemoRecording(), 350);
      }
    } else {
      this._showToast('未能自动加载 ./layers/ 资源，请检查目录文件', 'error');
    }
  }

  async _reprocessChromaKey() {
    if (!this.layers.length) return;
    this._setLoading(true, '正在按新参数重新绿幕抠像...', '像素级处理中...', 15);
    let totalMs = 0;

    for (let i = 0; i < this.layers.length; i++) {
      const layer = this.layers[i];
      this._setLoading(
        true,
        `重新抠像 (${i + 1}/${this.layers.length})`,
        `${layer.index} ${layer.name}`,
        15 + ((i + 1) / this.layers.length) * 80
      );
      await new Promise((r) => setTimeout(r, 10));

      const keyed = processGreenScreenImage(layer.sourceImg, this.keySettings);
      totalMs += keyed.elapsedMs;
      layer.canvas = keyed.canvas;
      layer.bbox = keyed.bbox;
      layer.thumbUrl = createLayerThumbnail(keyed.canvas, keyed.bbox);
      layer.subParts = extractLayerSubParts(layer.role, keyed.canvas);
    }

    this.renderer.setLayers(this.layers);
    this._renderLayerList();
    document.getElementById('keyTimeBadge').textContent = `${Math.round(totalMs)} ms`;
    this._setLoading(false);
    this._showToast(`重新抠像完成（${Math.round(totalMs)}ms）`, 'success');
  }

  _renderLayerList() {
    const list = document.getElementById('layerList');
    if (!list) return;
    list.innerHTML = '';

    for (const layer of [...this.layers].reverse()) {
      const item = document.createElement('div');
      item.className = `layer-item${layer.visible ? '' : ' hidden-layer'}`;
      item.innerHTML = `
        <div class="layer-main-row">
          <input type="checkbox" class="layer-check" ${layer.visible ? 'checked' : ''} />
          <img class="layer-thumb" src="${layer.thumbUrl}" alt="${layer.name}" />
          <div class="layer-meta">
            <div class="layer-title-line">
              <span class="layer-idx">${layer.index}</span>
              <span class="layer-name">${layer.name}</span>
            </div>
            <div class="layer-file" title="${layer.filename}">${layer.filename}</div>
          </div>
          <button class="layer-nudge-btn" type="button" title="微调图层 X/Y 偏移">⇄</button>
        </div>
        <div class="layer-offset-drawer">
          <label class="offset-mini">
            <span>X: <b class="ox-val">${layer.offsetX}</b>px</span>
            <input type="range" class="ox-range" min="-160" max="160" step="1" value="${layer.offsetX}" />
          </label>
          <label class="offset-mini">
            <span>Y: <b class="oy-val">${layer.offsetY}</b>px</span>
            <input type="range" class="oy-range" min="-160" max="160" step="1" value="${layer.offsetY}" />
          </label>
        </div>
      `;

      const chk = item.querySelector('.layer-check');
      chk.addEventListener('change', () => {
        layer.visible = chk.checked;
        item.classList.toggle('hidden-layer', !layer.visible);
      });
      item.querySelector('.layer-nudge-btn').addEventListener('click', () => {
        item.classList.toggle('expanded');
      });
      const oxRange = item.querySelector('.ox-range');
      const oyRange = item.querySelector('.oy-range');
      oxRange.addEventListener('input', () => {
        layer.offsetX = Number(oxRange.value);
        item.querySelector('.ox-val').textContent = layer.offsetX;
      });
      oyRange.addEventListener('input', () => {
        layer.offsetY = Number(oyRange.value);
        item.querySelector('.oy-val').textContent = layer.offsetY;
      });
      item.addEventListener('mouseenter', () => {
        this.renderer.highlightedLayerId = layer.id;
      });
      item.addEventListener('mouseleave', () => {
        if (this.renderer.highlightedLayerId === layer.id) this.renderer.highlightedLayerId = null;
      });
      list.appendChild(item);
    }
  }

  /* ---------- Parameter, Preset & Undo/Redo Sync ---------- */

  _syncSlidersFromUserParams() {
    const p = this.physics.userParams;
    document.querySelectorAll('.param-slider').forEach((slider) => {
      const key = slider.dataset.param;
      if (key in p && typeof p[key] === 'number') {
        slider.value = p[key];
        this._updateSliderReadout(key, p[key]);
      }
    });
  }

  _updateSliderReadout(key, val) {
    const outId = PARAM_READOUT_MAP[key];
    if (!outId) return;
    const el = document.getElementById(outId);
    if (el) el.textContent = formatParamValue(key, Number(val));
  }

  _updateUndoRedoButtons() {
    document.getElementById('btnUndo').disabled = !this.physics.canUndo();
    document.getElementById('btnRedo').disabled = !this.physics.canRedo();
  }

  _highlightPresetButton(presetId) {
    document.querySelectorAll('.expr-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.preset === presetId);
    });
  }

  _setPreset(presetId) {
    if (!EXPRESSION_PRESETS[presetId]) return;
    this.physics.applyPreset(presetId, true);
    if (presetId === 'wink') {
      this.linkEyes = false;
      document.getElementById('chkLinkEyes').checked = false;
    }
    this._highlightPresetButton(presetId);
    this._syncSlidersFromUserParams();
    this._updateUndoRedoButtons();
  }

  _setCameraView(cam) {
    this.renderer.setCameraPreset(cam);
    document.querySelectorAll('[data-cam]').forEach((b) => b.classList.toggle('active', b.dataset.cam === cam));
    const t = I18N[this.lang] || I18N.zh;
    const camLabels = { full: t.camFull, half: t.camHalf, face: t.camFace };
    document.getElementById('hudCam').textContent = camLabels[cam] || CAMERA_PRESETS[cam]?.label || cam;
  }

  _syncMotionButtons() {
    const activeId = this.physics.activeMotion?.id || '';
    document.querySelectorAll('.motion-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.motion === activeId);
    });
  }

  _syncCosmeticButtons() {
    document.querySelectorAll('#stockingGrid .cos-btn').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.stocking) === this.renderer.stockingShaderId);
    });
    document.querySelectorAll('#headtopGrid .cos-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.headtop === this.renderer.headtopStyle);
    });
  }

  _setHipWave(enabled, silent = false) {
    this.physics.options.hipWave = !!enabled;
    const chk = document.getElementById('chkHipWave');
    if (chk) chk.checked = !!enabled;
    const btn = document.getElementById('btnHipWaveQuick');
    if (btn) btn.classList.toggle('active', !!enabled);
    if (!silent) {
      this._showToast(enabled ? '已开启 S型脊柱扭腰律动 〰' : '已关闭 S型律动');
    }
  }

  _applyLanguage(lang, save = true) {
    const l = lang === 'en' ? 'en' : 'zh';
    this.lang = l;
    const t = I18N[l];
    if (save) localStorage.setItem('neko_lang', l);
    document.documentElement.lang = l === 'en' ? 'en' : 'zh-CN';

    const langBtn = document.getElementById('btnLangToggle');
    if (langBtn) langBtn.textContent = l === 'zh' ? 'EN' : '中文';

    const setText = (sel, txt) => {
      const el = document.querySelector(sel);
      if (el && txt !== undefined) el.textContent = txt;
    };

    setText('.brand-sub', t.brandSub);
    setText('[data-cam="full"]', t.camFull);
    setText('[data-cam="half"]', t.camHalf);
    setText('[data-cam="face"]', t.camFace);
    setText('[data-bg="studio"]', t.bgStudio);
    setText('[data-bg="grid"]', t.bgGrid);
    setText('[data-bg="checker"]', t.bgChecker);
    setText('[data-bg="greenscreen"]', t.bgGreen);
    setText('#btnUploadBg', t.bgUpload);

    const setBtnWithIco = (id, ico, txt) => {
      const el = document.getElementById(id);
      if (el) el.innerHTML = `<span class="ico">${ico}</span> ${txt}`;
    };
    setBtnWithIco('btnToggleWire', '⊞', t.wireframe);
    setBtnWithIco('btnTogglePivot', '◎', t.pivots);
    setBtnWithIco('btnAlignAll', '⌖', t.align);
    setBtnWithIco('btnSnapshot', '⤓', t.snapshot);
    setBtnWithIco('btnDesktopPip', '❐', t.pip);

    setText('#btnFaceTrackTopText', this.faceTracker?.active ? t.faceTrackOff : t.faceTrackOn);
    setText('#modeLabel', this.faceTracker?.active ? t.modeLive : this.physics?.options.autonomous ? t.modeAuto : t.modeManual);

    const setStagePill = (id, ico, txt) => {
      const el = document.getElementById(id);
      if (el) el.innerHTML = `<span class="ad-ico">${ico}</span><span class="ad-txt">${txt}</span>`;
    };
    setStagePill('btnAutoShow', this.autoShowActive ? '■' : '▶', this.autoShowActive ? t.autoShowStop : t.autoShow);
    setStagePill('btnHipWaveQuick', '〰', t.hipWave);
    setStagePill('btnBoingQuick', '⤴', t.boing);
    setStagePill('btnBgmToggle', this.audio?.bgmPlaying ? '♫' : '♪', this.audio?.bgmPlaying ? t.musicOn : t.music);
    setStagePill('btnParticlesToggle', '✨', t.particles);
    setStagePill('btnExportPsd', '⤓', t.exportPsd);
    setText('#stageHudBl span', t.stageHint);
    setText('#btnRestoreUI', t.restoreUi);

    // Left dock headings & dynamic buttons
    const leftCards = document.querySelectorAll('#leftPaneWardrobe .panel-card .panel-head h2');
    if (leftCards[0]) leftCards[0].textContent = t.secExpr;
    if (leftCards[1]) leftCards[1].textContent = t.secMotion;
    if (leftCards[2]) leftCards[2].innerHTML = `${t.secStocking} <span class="badge-pill soft">Shader</span>`;
    if (leftCards[3]) leftCards[3].textContent = t.secHeadtop;
    if (leftCards[4]) leftCards[4].textContent = t.secProps;
    setText('#btnStopMotion', t.btnStop);
    setText('#btnClearProps', t.btnClearProps);

    document.querySelectorAll('.expr-btn').forEach((b) => {
      const name = t.exprNames[b.dataset.preset];
      const sp = b.querySelector('span:last-child');
      if (name && sp) sp.textContent = name;
    });
    document.querySelectorAll('.motion-btn').forEach((b) => {
      const name = t.motionNames[b.dataset.motion];
      const sp = b.querySelector('span:last-child');
      if (name && sp) sp.textContent = name;
    });
    document.querySelectorAll('#stockingGrid .cos-btn').forEach((b) => {
      const name = t.stockingNames[Number(b.dataset.stocking)];
      if (name) b.textContent = name;
    });
    document.querySelectorAll('#headtopGrid .cos-btn').forEach((b) => {
      const name = t.headtopNames[b.dataset.headtop];
      const sp = b.querySelector('span:last-child');
      if (name && sp) sp.textContent = name;
    });
    document.querySelectorAll('#propGrid .prop-btn').forEach((b) => {
      const name = t.propNames[b.dataset.prop];
      const sp = b.querySelector('span:last-child');
      if (name && sp) sp.textContent = name;
    });

    // Right dock tabs & headers
    setText('[data-right-tab="params"]', t.tabParams);
    setText('[data-right-tab="physics"]', t.tabPhysics);
    setText('[data-right-tab="tracking"]', t.tabTracking);
    setText('[data-right-tab="tts"]', t.tabTts);

    const paramHeads = document.querySelectorAll('#rightPaneParams .panel-head h2');
    if (paramHeads[0]) paramHeads[0].textContent = t.secHeadBody;
    if (paramHeads[1]) paramHeads[1].textContent = t.secEyes;
    if (paramHeads[2]) paramHeads[2].textContent = t.secFace;
    document.querySelectorAll('[data-reset-group]').forEach((b) => { b.textContent = t.btnReset; });
    setText('#btnResetAllParams', t.btnResetAll);
    setText('#btnManualBlink', t.btnBlink);

    const phyHeads = document.querySelectorAll('#rightPanePhysics .panel-head h2');
    if (phyHeads[0]) phyHeads[0].textContent = t.secPhysics;
    if (phyHeads[1]) phyHeads[1].textContent = t.secTelemetry;
    setText('#btnBreezeToggle', t.btnBreeze);
    setText('#btnResetPhysics', t.btnResetPhy);

    const trackHeads = document.querySelectorAll('#rightPaneTracking .panel-head h2');
    if (trackHeads[0]) trackHeads[0].textContent = t.secDualMode;
    if (trackHeads[1]) trackHeads[1].textContent = t.secObs;
    setText('#btnCalibrate', t.btnCalibrate);
    setText('#btnPrivacyMode', t.btnPrivacy);
    setText('#btnCopyObsLink', t.btnCopyObs);

    setText('#rightPaneTts .panel-head h2', t.secTts);
    setText('#btnTtsSpeak', t.btnSpeak);
    setText('#btnTtsStop', t.btnTtsStop);
    setText('[data-tts-mode="browser"]', t.ttsBrowser);
    setText('[data-tts-mode="cloud"]', t.ttsCloud);
    setText('#lblSysVoice', t.lblSysVoice);
    setText('#lblLinkEyes', t.lblLinkEyes);
    setText('#hudEngineKey', t.hudEngine);
    setText('#hudCamKey', t.hudView);
    setText('#phyTelemetryBadge', t.badgeTelemetry);
    setText('#obsHintText', t.obsHint);

    const camKeyMap = { full: t.camFull, half: t.camHalf, face: t.camFace };
    if (this.renderer?.cameraPreset && camKeyMap[this.renderer.cameraPreset]) {
      setText('#hudCam', camKeyMap[this.renderer.cameraPreset]);
    }

    const ttsInput = document.getElementById('ttsTextInput');
    if (ttsInput && t.ttsPlaceholder) ttsInput.placeholder = t.ttsPlaceholder;

    // Translate all data-i18n slider, switch, and telemetry labels in one pass
    if (t.labels) {
      document.querySelectorAll('[data-i18n]').forEach((el) => {
        const key = el.getAttribute('data-i18n');
        if (key && t.labels[key]) el.textContent = t.labels[key];
      });
    }

    // Mobile bottom nav
    setText('[data-mobile-sheet="left"] .mn-lbl', t.mobStyle);
    setText('[data-mobile-sheet="right"] .mn-lbl', t.mobParams);
    setText('#btnMobileAutoShow .mn-lbl', this.autoShowActive ? t.autoShowStop : t.mobDemo);
    setText('[data-mobile-sheet="none"] .mn-lbl', t.mobStage);
  }

  _setLeftDockCollapsed(collapsed) {
    this.leftCollapsed = !!collapsed;
    document.getElementById('dockLeft')?.classList.toggle('collapsed', this.leftCollapsed);
    this.studioShell.classList.toggle('left-collapsed', this.leftCollapsed);
    const btn = document.getElementById('btnToggleLeftDock');
    if (btn) {
      btn.classList.toggle('active', !this.leftCollapsed);
      btn.setAttribute('aria-pressed', String(!this.leftCollapsed));
    }
  }

  _setRightDockCollapsed(collapsed) {
    this.rightCollapsed = !!collapsed;
    document.getElementById('dockRight')?.classList.toggle('collapsed', this.rightCollapsed);
    this.studioShell.classList.toggle('right-collapsed', this.rightCollapsed);
    const btn = document.getElementById('btnToggleRightDock');
    if (btn) {
      btn.classList.toggle('active', !this.rightCollapsed);
      btn.setAttribute('aria-pressed', String(!this.rightCollapsed));
    }
  }

  _setMobileSheet(sheet) {
    const target = sheet === this.mobileSheet && sheet !== 'none' ? 'none' : sheet;
    this.mobileSheet = target;
    document.getElementById('dockLeft')?.classList.toggle('mobile-open', target === 'left');
    document.getElementById('dockRight')?.classList.toggle('mobile-open', target === 'right');
    this.studioShell.classList.toggle('mobile-sheet-open', target !== 'none');
    document.querySelectorAll('[data-mobile-sheet]').forEach((b) => {
      b.classList.toggle('active', b.dataset.mobileSheet === target);
    });
  }

  _setAutoShow(enabled) {
    this.autoShowActive = !!enabled;
    this.autoShowTime = 0;
    this._autoShowStage = -1;

    const deskBtn = document.getElementById('btnAutoShow');
    if (deskBtn) {
      deskBtn.classList.toggle('active', this.autoShowActive);
      deskBtn.innerHTML = this.autoShowActive
        ? '<span class="ad-ico">■</span><span class="ad-txt">停止演示</span>'
        : '<span class="ad-ico">▶</span><span class="ad-txt">自动演示</span>';
    }
    const mobBtn = document.getElementById('btnMobileAutoShow');
    if (mobBtn) {
      mobBtn.classList.toggle('active', this.autoShowActive);
      const ico = mobBtn.querySelector('.mn-ico');
      const lbl = mobBtn.querySelector('.mn-lbl');
      if (ico) ico.textContent = this.autoShowActive ? '■' : '▶';
      if (lbl) lbl.textContent = this.autoShowActive ? '停止演示' : '自动演示';
    }

    if (this.autoShowActive) {
      if (this.mobileSheet !== 'none') this._setMobileSheet('none');
      this.physics.stopMotion();
      this._syncMotionButtons();
      this._showToast('已开启全功能自动演示（点击角色或任意表情可随时接管）', 'success');
    } else {
      this._setHipWave(false, true);
      this.renderer.showWireframe = false;
      this.renderer.showPivots = false;
      document.getElementById('btnToggleWire')?.classList.remove('active');
      document.getElementById('btnTogglePivot')?.classList.remove('active');
      this.physics.options.breezeBoost = false;
      document.getElementById('btnBreezeToggle')?.classList.remove('active');
      this._setPreset('idle');
    }
  }

  _stepAutoShow(dt) {
    if (!this.autoShowActive) return;
    const CYCLE = 22.0;
    this.autoShowTime = (this.autoShowTime + dt) % CYCLE;
    const t = this.autoShowTime;
    const rect = this.canvas.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.45;

    const enterStage = (id, fn) => {
      if (this._autoShowStage !== id) {
        this._autoShowStage = id;
        fn();
      }
    };

    if (t < 4.5) {
      enterStage(0, () => {
        this.renderer.showWireframe = false;
        this.renderer.showPivots = false;
        document.getElementById('btnToggleWire')?.classList.remove('active');
        document.getElementById('btnTogglePivot')?.classList.remove('active');
        this.renderer.stockingShaderId = 0;
        this.renderer.headtopStyle = 'none';
        this._syncCosmeticButtons();
        this._setCameraView('full');
        this._setPreset('idle');
        this._setHipWave(true, true);
      });
      const p = t / 4.5;
      this.physics.setUserParam('angleX', Math.sin(p * Math.PI * 2) * 24);
      this.physics.setUserParam('angleY', Math.sin(p * Math.PI * 4) * 10);
      this.physics.setUserParam('angleZ', Math.sin(p * Math.PI * 2) * 7);
    } else if (t < 8.5) {
      enterStage(1, () => {
        this._setHipWave(false, true);
        this._setCameraView('half');
        this._setPreset('smile');
        this.physics.playMotion('wave');
        this._syncMotionButtons();
      });
      if (t >= 6.4) {
        enterStage(2, () => {
          this._setPreset('starry');
          this.physics.triggerBoingJump(0.85);
          this.renderer.spawnTouchBurst(cx, cy - rect.height * 0.12, 'headpat', '星芒闪耀喵～ ✨');
        });
      }
    } else if (t < 13.0) {
      enterStage(3, () => {
        this.physics.stopMotion();
        this._syncMotionButtons();
        this._setCameraView('full');
        this._setPreset('wink');
        this._setHipWave(true, true);
        this.renderer.stockingShaderId = 1;
        this.renderer.headtopStyle = 'mini_hat';
        this._syncCosmeticButtons();
        this.physics.springs.headPropBounce.impulse(-18);
      });
      if (t >= 10.0 && t < 11.5) {
        enterStage(4, () => {
          this.renderer.stockingShaderId = 4;
          this.renderer.headtopStyle = 'cyber_ears';
          this._syncCosmeticButtons();
          this.physics.triggerBoingJump(0.95);
          this.renderer.spawnTouchBurst(cx, cy, 'boing', '蕾丝黑丝 + 霓虹耳机 ♪');
        });
      } else if (t >= 11.5) {
        enterStage(5, () => {
          this.renderer.stockingShaderId = 5;
          this.renderer.headtopStyle = 'devil_halo';
          this._syncCosmeticButtons();
          this.physics.springs.headPropBounce.impulse(-16);
        });
      }
    } else if (t < 17.5) {
      enterStage(6, () => {
        this._setHipWave(false, true);
        this._setCameraView('face');
        this._setPreset('cry');
      });
      if (t >= 14.6 && t < 16.0) {
        enterStage(7, () => this._setPreset('smug'));
      } else if (t >= 16.0) {
        enterStage(8, () => {
          this._setPreset('pout');
          this.renderer.spawnTouchBurst(cx + 35, cy, 'cheek', '鼓腮卖萌中 >_<');
        });
      }
    } else if (t < 20.5) {
      enterStage(9, () => {
        this._setCameraView('full');
        this._setPreset('idle');
        this.renderer.stockingShaderId = 0;
        this.renderer.headtopStyle = 'none';
        this._syncCosmeticButtons();
        this.renderer.showWireframe = true;
        this.renderer.showPivots = true;
        document.getElementById('btnToggleWire')?.classList.add('active');
        document.getElementById('btnTogglePivot')?.classList.add('active');
        this.physics.options.breezeBoost = true;
        document.getElementById('btnBreezeToggle')?.classList.add('active');
      });
      const w = t - 17.5;
      this.physics.setUserParam('angleX', Math.sin(w * 2.4) * 22);
      this.physics.setUserParam('armSwing', Math.sin(w * 2.8) * 0.72);
    } else {
      enterStage(10, () => {
        this.renderer.showWireframe = false;
        this.renderer.showPivots = false;
        document.getElementById('btnToggleWire')?.classList.remove('active');
        document.getElementById('btnTogglePivot')?.classList.remove('active');
        this.physics.options.breezeBoost = false;
        document.getElementById('btnBreezeToggle')?.classList.remove('active');
        this._setCameraView('half');
        this._setPreset('love');
        this.physics.triggerHeadpat();
        this.renderer.spawnTouchBurst(cx, cy - rect.height * 0.2, 'headpat', '摸摸头好开心喵♡');
      });
    }
  }

  async _handleExportPsd() {
    if (this._exportingPsd) return;
    if (!this.layers.length) {
      this._showToast('图层尚未加载完成，请稍候再导出 PSD', 'error');
      return;
    }
    this._exportingPsd = true;
    const btn = document.getElementById('btnExportPsd');
    if (btn) btn.disabled = true;

    try {
      this._setLoading(true, '正在打包 Live2D Cubism 标准 PSD...', '准备 14 层透明分组...', 4);
      const blob = await exportCubismPSD(this.layers, (pct, msg) => {
        this._setLoading(true, '正在打包 Live2D Cubism 标准 PSD...', msg, pct);
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'NEKO_Live2D_14Layers.psd';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      const mb = (blob.size / (1024 * 1024)).toFixed(2);
      this._showToast(`已导出 14 层 Cubism 标准分组 PSD（${mb} MB）`, 'success');
    } catch (err) {
      console.error('[PSD Export]', err);
      this._showToast(`PSD 导出失败: ${err.message}`, 'error');
    } finally {
      this._setLoading(false);
      this._exportingPsd = false;
      if (btn) btn.disabled = false;
    }
  }

  /* ---------- Face Tracking, Calibration & Privacy Mode ---------- */

  async _setFaceTrackingEnabled(enabled) {
    const topBtn = document.getElementById('btnFaceTrackTop');
    const topText = document.getElementById('btnFaceTrackTopText');
    const sideChk = document.getElementById('chkFaceTrack');
    const pipCard = document.getElementById('pipCard');

    if (enabled) {
      topBtn.disabled = true;
      sideChk.disabled = true;
      topText.textContent = '启动中...';

      const ok = await this.faceTracker.start();
      topBtn.disabled = false;
      sideChk.disabled = false;

      if (ok) {
        this.physics.options.faceTracking = true;
        topBtn.classList.add('active');
        topBtn.setAttribute('aria-pressed', 'true');
        topText.textContent = '关闭面捕';
        sideChk.checked = true;
        pipCard.classList.remove('hidden');
        this._updateModeBadges(true);
        this._showToast('已开启 MediaPipe ARKit 52 面捕与麦克风口播', 'success');
      } else {
        this.physics.options.faceTracking = false;
        topBtn.classList.remove('active');
        topBtn.setAttribute('aria-pressed', 'false');
        topText.textContent = '开启面捕';
        sideChk.checked = false;
        pipCard.classList.add('hidden');
        this._updateModeBadges(false);
      }
    } else {
      this.faceTracker.stop();
      this.physics.options.faceTracking = false;
      topBtn.classList.remove('active');
      topBtn.setAttribute('aria-pressed', 'false');
      topText.textContent = '开启面捕';
      sideChk.checked = false;
      pipCard.classList.add('hidden');
      this._updateModeBadges(false);
      this._showToast('已释放摄像头与麦克风，平滑回归自主活动模式');
    }
  }

  _updateModeBadges(faceTrackOn) {
    const modeBadge = document.getElementById('modeBadge');
    const modeDot = document.getElementById('modeDot');
    const modeLabel = document.getElementById('modeLabel');
    const trackPill = document.getElementById('trackStatusPill');

    if (faceTrackOn) {
      modeBadge.classList.add('live-mode');
      modeDot.className = 'status-dot live';
      modeLabel.textContent = '面捕口播中';
      trackPill.textContent = '面捕 + 口播';
      trackPill.classList.add('live');
    } else {
      modeBadge.classList.remove('live-mode');
      modeDot.className = 'status-dot auto';
      modeLabel.textContent = this.physics.options.autonomous ? '自主活动' : '手动调参';
      trackPill.textContent = this.physics.options.autonomous ? '自主活动' : '手动模式';
      trackPill.classList.remove('live');
    }
  }

  _togglePrivacyMode() {
    const next = !this.faceTracker.config.privacyMode;
    this.faceTracker.config.privacyMode = next;
    document.getElementById('btnPrivacyMode').classList.toggle('active', next);
    document.getElementById('btnPipPrivacy').classList.toggle('active', next);
    this._showToast(next ? '已开启隐私点云模式（隐藏真人画面）' : '已关闭隐私点云模式');
  }

  _handleTrackStatus(state, message) {
    const sub = document.getElementById('trackSubText');
    if (sub) sub.textContent = message;
    if (state === 'error') this._showToast(message, 'error');
    else if (state === 'warning') this._showToast(message, 'info');
  }

  _handleTrackUpdate(data) {
    this.physics.updateFaceTracking(data);
    const tag = document.getElementById('pipFaceTag');
    if (tag) {
      if (data.hasFace) {
        tag.textContent = `已锁定 · 转头 ${data.angleX.toFixed(0)}°`;
        tag.classList.add('detected');
      } else if (this.faceTracker.active) {
        tag.textContent = '等待识别人脸...';
        tag.classList.remove('detected');
      }
    }
  }

  _updateMicMeter(level) {
    const pct = Math.round(level * 100);
    document.getElementById('micMeterFill').style.width = `${pct}%`;
    document.getElementById('micPct').textContent = `${pct}%`;
  }

  /* ---------- TTS Speech & Lip-Sync ---------- */

  _populateTtsVoices(voices) {
    const sel = document.getElementById('ttsVoiceSelect');
    if (!sel) return;
    sel.innerHTML = '';
    const zhVoices = voices.filter((v) => (v.lang || '').toLowerCase().startsWith('zh'));
    const enVoices = voices.filter((v) => (v.lang || '').toLowerCase().startsWith('en'));

    const addGroup = (label, list) => {
      if (!list.length) return;
      const grp = document.createElement('optgroup');
      grp.label = label;
      for (const v of list) {
        const opt = document.createElement('option');
        opt.value = v.voiceURI;
        opt.textContent = `${v.name} (${v.lang})`;
        grp.appendChild(opt);
      }
      sel.appendChild(grp);
    };

    addGroup('标准普通话 (Mandarin)', zhVoices);
    addGroup('标准英语 (English)', enVoices);

    if (!zhVoices.length && !enVoices.length) {
      const opt = document.createElement('option');
      opt.value = '';
      opt.textContent = '未检测到标准普通话/英语系统音色';
      sel.appendChild(opt);
    }
  }

  _handleTtsState(state, message) {
    const badge = document.getElementById('ttsStatusBadge');
    if (badge) {
      badge.textContent = state === 'speaking' ? '朗读中' : state === 'loading' ? '合成中' : '待机';
      badge.classList.toggle('live', state === 'speaking');
    }
    if (state === 'error') this._showToast(message, 'error');
  }

  _triggerTtsSpeak() {
    const text = document.getElementById('ttsTextInput').value;
    if (!text.trim()) {
      this._showToast('请输入要朗读的文本', 'error');
      return;
    }
    if (this.ttsMode === 'browser') {
      this.tts.speakBrowser(text, {
        voiceURI: document.getElementById('ttsVoiceSelect').value,
        rate: Number(document.getElementById('sliderTtsRate').value),
        pitch: Number(document.getElementById('sliderTtsPitch').value),
      });
    } else {
      const baseUrl = document.getElementById('ttsCloudUrl').value;
      const apiKey = document.getElementById('ttsCloudKey').value;
      const model = document.getElementById('ttsCloudModel').value;
      const voice = document.getElementById('ttsCloudVoice').value;
      const speed = Number(document.getElementById('sliderCloudSpeed').value);
      localStorage.setItem('neko_tts_url', baseUrl);
      localStorage.setItem('neko_tts_key', apiKey);
      localStorage.setItem('neko_tts_model', model);
      localStorage.setItem('neko_tts_voice', voice);
      this.tts.speakCloud(text, { baseUrl, apiKey, model, voice, speed });
    }
  }

  /* ---------- Desktop Pet PiP, Clean Mode, OBS Source & Snapshot ---------- */

  async _toggleDesktopPip() {
    if (!('pictureInPictureEnabled' in document)) {
      this._showToast('当前浏览器不支持置顶小窗（Picture-in-Picture）', 'error');
      return;
    }
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
        return;
      }
      const pipVid = document.getElementById('pipStreamVideo');
      if (!pipVid.srcObject) {
        pipVid.srcObject = this.canvas.captureStream(60);
      }
      await pipVid.play();
      await pipVid.requestPictureInPicture();
      this._showToast('已弹出置顶小窗（可拖到屏幕任意角落当桌宠！）', 'success');
    } catch (err) {
      this._showToast(`无法开启置顶小窗: ${err.message}`, 'error');
    }
  }

  _setCleanUI(enabled) {
    if (this.obsMode) return;
    this.cleanUI = enabled;
    this.studioShell.classList.toggle('clean-ui', enabled);
    document.getElementById('btnRestoreUI').classList.toggle('hidden', !enabled);
    document.getElementById('btnCleanUI').classList.toggle('active', enabled);
  }

  async _copyObsLink() {
    const u = new URL(window.location.href);
    u.searchParams.set('obs', '1');
    const urlStr = u.toString();
    try {
      await navigator.clipboard.writeText(urlStr);
      this._showToast('已复制 OBS 透明源链接（粘贴到 OBS 浏览器源即可真透明）', 'success');
    } catch (_) {
      window.prompt('请手动复制 OBS 透明源链接：', urlStr);
    }
  }

  _exportSnapshot() {
    const link = document.createElement('a');
    link.download = `neko_live2d_${Date.now()}.png`;
    link.href = this.canvas.toDataURL('image/png');
    link.click();
    this._showToast('已导出高清 WebGL2 PNG 快照', 'success');
  }

  /* ---------- UI Event Binding ---------- */

  _bindUI() {
    // Dock Tab Switchers (Left & Right)
    document.querySelectorAll('[data-left-tab]').forEach((tab) => {
      tab.addEventListener('click', () => {
        const key = tab.dataset.leftTab;
        document.querySelectorAll('[data-left-tab]').forEach((t) => t.classList.toggle('active', t === tab));
        document.getElementById('leftPaneWardrobe').classList.toggle('active', key === 'wardrobe');
        document.getElementById('leftPaneLayers').classList.toggle('active', key === 'layers');
      });
    });

    document.querySelectorAll('[data-right-tab]').forEach((tab) => {
      tab.addEventListener('click', () => {
        const key = tab.dataset.rightTab;
        document.querySelectorAll('[data-right-tab]').forEach((t) => t.classList.toggle('active', t === tab));
        document.getElementById('rightPaneParams').classList.toggle('active', key === 'params');
        document.getElementById('rightPanePhysics').classList.toggle('active', key === 'physics');
        document.getElementById('rightPaneTracking').classList.toggle('active', key === 'tracking');
        document.getElementById('rightPaneTts').classList.toggle('active', key === 'tts');
      });
    });

    // Camera Views
    document.querySelectorAll('[data-cam]').forEach((btn) => {
      btn.addEventListener('click', () => this._setCameraView(btn.dataset.cam));
    });

    // Backgrounds + Custom Upload
    document.querySelectorAll('[data-bg]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.renderer.bgMode = btn.dataset.bg;
        document.querySelectorAll('[data-bg], #btnUploadBg').forEach((b) => b.classList.toggle('active', b === btn));
      });
    });

    const bgFileInput = document.getElementById('bgFileInput');
    document.getElementById('btnUploadBg').addEventListener('click', () => bgFileInput.click());
    bgFileInput.addEventListener('change', async () => {
      const file = bgFileInput.files?.[0];
      if (!file) return;
      try {
        const img = await loadImage(URL.createObjectURL(file));
        this.renderer.setCustomBackgroundImage(img);
        document.querySelectorAll('[data-bg]').forEach((b) => b.classList.remove('active'));
        document.getElementById('btnUploadBg').classList.add('active');
        this._showToast('已切换为自定义背景图', 'success');
      } catch (err) {
        this._showToast('加载自定义背景失败', 'error');
      }
      bgFileInput.value = '';
    });

    // Topbar Pro Tools
    const btnWire = document.getElementById('btnToggleWire');
    btnWire.addEventListener('click', () => {
      this.renderer.showWireframe = !this.renderer.showWireframe;
      btnWire.classList.toggle('active', this.renderer.showWireframe);
    });

    const btnPivot = document.getElementById('btnTogglePivot');
    btnPivot.addEventListener('click', () => {
      this.renderer.showPivots = !this.renderer.showPivots;
      btnPivot.classList.toggle('active', this.renderer.showPivots);
    });

    document.getElementById('btnAlignAll').addEventListener('click', () => {
      this.renderer.resetAlignment();
      this._showToast('已一键重置镜头对齐', 'success');
    });

    document.getElementById('btnUndo').addEventListener('click', () => {
      const snap = this.physics.undo();
      if (snap) {
        this._highlightPresetButton(snap.presetId);
        this._syncSlidersFromUserParams();
        this._updateUndoRedoButtons();
      }
    });

    document.getElementById('btnRedo').addEventListener('click', () => {
      const snap = this.physics.redo();
      if (snap) {
        this._highlightPresetButton(snap.presetId);
        this._syncSlidersFromUserParams();
        this._updateUndoRedoButtons();
      }
    });

    document.getElementById('btnSnapshot').addEventListener('click', () => this._exportSnapshot());
    document.getElementById('btnDesktopPip').addEventListener('click', () => this._toggleDesktopPip());
    document.getElementById('btnCleanUI').addEventListener('click', () => this._setCleanUI(!this.cleanUI));
    document.getElementById('btnRestoreUI').addEventListener('click', () => this._setCleanUI(false));

    // Light / Dark Theme Toggle
    const btnTheme = document.getElementById('btnThemeToggle');
    btnTheme.addEventListener('click', () => {
      const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
      const next = isDark ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      btnTheme.textContent = next === 'dark' ? '☀' : '☾';
      localStorage.setItem('neko_theme', next);
    });

    // Global Keyboard Shortcuts (H = Clean UI, Ctrl+Z / Ctrl+Y = Undo/Redo)
    window.addEventListener('keydown', (e) => {
      const tag = (e.target?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (e.key === 'h' || e.key === 'H') {
        this._setCleanUI(!this.cleanUI);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        document.getElementById('btnUndo').click();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        document.getElementById('btnRedo').click();
      }
    });

    // Topbar Language Toggle (中文 / EN)
    document.getElementById('btnLangToggle')?.addEventListener('click', () => {
      const next = this.lang === 'zh' ? 'en' : 'zh';
      this._applyLanguage(next, true);
      this._showToast(next === 'en' ? 'Switched UI to English' : '已切换为中文界面');
    });

    // Topbar Panel Collapse Toggles (Desktop Big-Stage Mode)
    document.getElementById('btnToggleLeftDock')?.addEventListener('click', () => {
      this._setLeftDockCollapsed(!this.leftCollapsed);
    });
    document.getElementById('btnToggleRightDock')?.addEventListener('click', () => {
      this._setRightDockCollapsed(!this.rightCollapsed);
    });

    // Mobile Bottom Navigation Sheet Switchers
    document.querySelectorAll('[data-mobile-sheet]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._setMobileSheet(btn.dataset.mobileSheet);
      });
    });
    document.getElementById('btnMobileAutoShow')?.addEventListener('click', () => {
      this._setAutoShow(!this.autoShowActive);
    });

    // Quick Stage Action Dock (Auto Show, S-Curve Hip Wave, Boing Jump, Music-Box BGM, Particles, Cubism PSD)
    document.getElementById('btnAutoShow')?.addEventListener('click', () => {
      this._setAutoShow(!this.autoShowActive);
    });

    document.getElementById('btnHipWaveQuick')?.addEventListener('click', () => {
      this._setHipWave(!this.physics.options.hipWave);
      if (!this.recordDemoMode) this.audio.playClick();
    });

    document.getElementById('btnBoingQuick')?.addEventListener('click', () => {
      if (this.autoShowActive) this._setAutoShow(false);
      this.physics.triggerBoingJump(1.08);
      this.audio.playBoing();
      const lines = I18N[this.lang]?.touchLines || TOUCH_LINES;
      const rect = this.canvas.getBoundingClientRect();
      this.renderer.spawnTouchBurst(
        rect.left + rect.width * 0.5,
        rect.top + rect.height * 0.52,
        'boing',
        pickRandom(lines.boing)
      );
    });

    const btnBgm = document.getElementById('btnBgmToggle');
    btnBgm?.addEventListener('click', () => {
      const playing = this.audio.toggleBgm();
      btnBgm.classList.toggle('active', playing);
      btnBgm.innerHTML = playing
        ? '<span class="ad-ico">♫</span><span class="ad-txt">播放中</span>'
        : '<span class="ad-ico">♪</span><span class="ad-txt">音乐</span>';
      this._showToast(playing ? '已开启治愈八音盒氛围音乐 ♫' : '已暂停背景音乐');
    });

    const btnParticles = document.getElementById('btnParticlesToggle');
    btnParticles?.addEventListener('click', () => {
      this.renderer.showParticles = !this.renderer.showParticles;
      btnParticles.classList.toggle('active', this.renderer.showParticles);
      if (!this.recordDemoMode) this.audio.playClick();
    });

    document.getElementById('btnExportPsd')?.addEventListener('click', () => {
      this._handleExportPsd();
    });

    document.getElementById('btnStopMotion')?.addEventListener('click', () => {
      this.physics.stopMotion();
      this._syncMotionButtons();
    });

    // Left Wardrobe Quick Buttons
    const btnBreeze = document.getElementById('btnBreezeToggle');
    btnBreeze.addEventListener('click', () => {
      this.physics.options.breezeBoost = !this.physics.options.breezeBoost;
      btnBreeze.classList.toggle('active', this.physics.options.breezeBoost);
      this._showToast(this.physics.options.breezeBoost ? '微风拂发模式已开启 〰' : '微风模式已关闭');
    });

    document.getElementById('btnClearProps').addEventListener('click', () => {
      for (const k of Object.keys(this.renderer.activeProps)) this.renderer.activeProps[k] = false;
      document.querySelectorAll('.prop-btn').forEach((b) => b.classList.remove('active'));
    });

    // Right Tab 1: Parameters, Group Resets & Link Eyes
    document.getElementById('btnResetAllParams').addEventListener('click', () => {
      this._setPreset('idle');
      this.linkEyes = true;
      document.getElementById('chkLinkEyes').checked = true;
      this._showToast('已复位全部表情与姿态参数');
    });

    document.querySelectorAll('[data-reset-group]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const keys = PARAM_GROUPS[btn.dataset.resetGroup];
        if (!keys) return;
        this.physics.resetGroup(keys);
        this._syncSlidersFromUserParams();
        this._updateUndoRedoButtons();
      });
    });

    document.getElementById('btnManualBlink').addEventListener('click', () => this.physics.triggerBlinkNow());
    document.getElementById('chkLinkEyes').addEventListener('change', (e) => {
      this.linkEyes = e.target.checked;
    });

    document.querySelectorAll('.param-slider').forEach((slider) => {
      const key = slider.dataset.param;
      slider.addEventListener('input', () => {
        const v = Number(slider.value);
        this.physics.setUserParam(key, v);
        this._updateSliderReadout(key, v);

        // Mirror linked eye open & smile
        if (this.linkEyes && (key === 'eyeLOpen' || key === 'eyeROpen')) {
          const peer = key === 'eyeLOpen' ? 'eyeROpen' : 'eyeLOpen';
          this.physics.setUserParam(peer, v);
          const peerEl = document.querySelector(`.param-slider[data-param="${peer}"]`);
          if (peerEl) peerEl.value = v;
          this._updateSliderReadout(peer, v);
        } else if (key === 'eyeLSmile') {
          this.physics.setUserParam('eyeRSmile', v);
        }

        if (key === 'mouthOpen' && v > 0.08) {
          this.physics.setUserParam('mouthStyle', 'normal');
        }
        this._highlightPresetButton('');
      });

      slider.addEventListener('change', () => {
        this.physics.pushHistory();
        this._updateUndoRedoButtons();
      });

      slider.addEventListener('dblclick', () => {
        const def = BASE_PARAMS[key] ?? 0;
        slider.value = def;
        this.physics.setUserParam(key, def);
        if (key === 'eyeLSmile') this.physics.setUserParam('eyeRSmile', def);
        this._updateSliderReadout(key, def);
        this.physics.pushHistory();
        this._updateUndoRedoButtons();
      });
    });

    // Right Tab 2: Physics, S-Curve Hip Wave & Audio Controls
    document.getElementById('chkNaturalBreath').addEventListener('change', (e) => {
      this.physics.options.naturalBreath = e.target.checked;
    });
    document.getElementById('chkAutoBlink').addEventListener('change', (e) => {
      this.physics.options.autoBlink = e.target.checked;
    });
    document.getElementById('chkHipWave')?.addEventListener('change', (e) => {
      this._setHipWave(e.target.checked);
    });
    document.getElementById('chkSfx')?.addEventListener('change', (e) => {
      this.audio.setSfxEnabled(e.target.checked);
    });

    const bindPhySlider = (id, outId, optKey, fmt = (v) => v.toFixed(2)) => {
      const el = document.getElementById(id);
      const out = document.getElementById(outId);
      if (!el || !out) return;
      el.addEventListener('input', () => {
        const v = Number(el.value);
        this.physics.options[optKey] = v;
        out.textContent = fmt(v);
      });
    };
    bindPhySlider('sliderHipAmp', 'valHipAmp', 'hipWaveAmp');
    bindPhySlider('sliderHipSpeed', 'valHipSpeed', 'hipWaveSpeed', (v) => `${v.toFixed(2)}x`);
    bindPhySlider('sliderPhyBust', 'valPhyBust', 'bustElasticity');
    bindPhySlider('sliderPhyJelly', 'valPhyJelly', 'jellyEye');
    bindPhySlider('sliderPhyHair', 'valPhyHair', 'hairElasticity');
    bindPhySlider('sliderPhySkirt', 'valPhySkirt', 'clothSkirt');
    bindPhySlider('sliderPhyAcc', 'valPhyAcc', 'accessoryBounce');
    bindPhySlider('sliderPhyEar', 'valPhyEar', 'earElasticity');
    bindPhySlider('sliderPhyDamp', 'valPhyDamp', 'dampingScale');
    bindPhySlider('sliderPhyBreathRate', 'valPhyBreathRate', 'breathRate', (v) => `${v.toFixed(2)}x`);
    bindPhySlider('sliderPhyBlinkInt', 'valPhyBlinkInt', 'blinkInterval', (v) => `${v.toFixed(2)}s`);

    const sliderBgmVol = document.getElementById('sliderBgmVol');
    sliderBgmVol?.addEventListener('input', () => {
      const v = Number(sliderBgmVol.value);
      this.audio.setBgmVolume(v);
      const out = document.getElementById('valBgmVol');
      if (out) out.textContent = `${Math.round(v * 100)}%`;
    });

    document.getElementById('btnResetPhysics').addEventListener('click', () => {
      this.physics.resetPhysicsOptions();
      document.getElementById('chkNaturalBreath').checked = true;
      document.getElementById('chkAutoBlink').checked = true;
      this._setHipWave(false, true);
      document.getElementById('btnBreezeToggle').classList.remove('active');
      const setVal = (id, outId, val, txt) => {
        const el = document.getElementById(id);
        const out = document.getElementById(outId);
        if (el) el.value = val;
        if (out) out.textContent = txt;
      };
      setVal('sliderHipAmp', 'valHipAmp', 1.0, '1.00');
      setVal('sliderHipSpeed', 'valHipSpeed', 1.0, '1.00x');
      setVal('sliderPhyBust', 'valPhyBust', 0.75, '0.75');
      setVal('sliderPhyJelly', 'valPhyJelly', 1.15, '1.15');
      setVal('sliderPhyHair', 'valPhyHair', 1.05, '1.05');
      setVal('sliderPhySkirt', 'valPhySkirt', 1.2, '1.20');
      setVal('sliderPhyAcc', 'valPhyAcc', 1.15, '1.15');
      setVal('sliderPhyEar', 'valPhyEar', 1.1, '1.10');
      setVal('sliderPhyDamp', 'valPhyDamp', 0.85, '0.85');
      setVal('sliderPhyBreathRate', 'valPhyBreathRate', 1.0, '1.00x');
      setVal('sliderPhyBlinkInt', 'valPhyBlinkInt', 3.4, '3.40s');
      this._syncSlidersFromUserParams();
      this._showToast('已重置全部物理与律动参数');
    });

    // Right Tab 3: Dual Mode, Face Tracking, Calibration, Privacy & OBS
    document.getElementById('chkAutonomous').addEventListener('change', (e) => {
      this.physics.options.autonomous = e.target.checked;
      this._updateModeBadges(this.physics.options.faceTracking);
    });
    document.getElementById('chkMouseFollow').addEventListener('change', (e) => {
      this.physics.options.mouseFollow = e.target.checked;
    });
    document.getElementById('btnFaceTrackTop').addEventListener('click', () => {
      this._setFaceTrackingEnabled(!this.faceTracker.active);
    });
    document.getElementById('chkFaceTrack').addEventListener('change', (e) => {
      this._setFaceTrackingEnabled(e.target.checked);
    });
    document.getElementById('btnCloseFaceTrack').addEventListener('click', () => {
      this._setFaceTrackingEnabled(false);
    });

    const doCalibrate = () => {
      this.faceTracker.calibrate();
      this._showToast('已将当前坐姿校准为中心基准点 ⌖', 'success');
    };
    document.getElementById('btnCalibrate').addEventListener('click', doCalibrate);
    document.getElementById('btnPipCalibrate').addEventListener('click', doCalibrate);
    document.getElementById('btnPrivacyMode').addEventListener('click', () => this._togglePrivacyMode());
    document.getElementById('btnPipPrivacy').addEventListener('click', () => this._togglePrivacyMode());

    const videoEl = document.getElementById('webcamVideo');
    videoEl.classList.add('mirrored');
    document.getElementById('chkMicLipSync').addEventListener('change', (e) => {
      this.faceTracker.config.micEnabled = e.target.checked;
    });
    document.getElementById('chkMirrorCam').addEventListener('change', (e) => {
      this.faceTracker.config.mirror = e.target.checked;
      videoEl.classList.toggle('mirrored', e.target.checked);
    });
    document.getElementById('chkShowMesh').addEventListener('change', (e) => {
      this.faceTracker.config.showMesh = e.target.checked;
    });

    const bindFtSlider = (id, outId, cfgKey, fmt = (v) => v.toFixed(2)) => {
      const el = document.getElementById(id);
      const out = document.getElementById(outId);
      el.addEventListener('input', () => {
        const v = Number(el.value);
        this.faceTracker.config[cfgKey] = v;
        out.textContent = fmt(v);
      });
    };
    bindFtSlider('sliderFtSmooth', 'valFtSmooth', 'smoothing');
    bindFtSlider('sliderFtHeadGain', 'valFtHeadGain', 'headGain');
    bindFtSlider('sliderFtExprGain', 'valFtExprGain', 'exprGain');
    bindFtSlider('sliderMicSens', 'valMicSens', 'micSensitivity', (v) => `${v.toFixed(1)}x`);

    document.getElementById('btnCopyObsLink').addEventListener('click', () => this._copyObsLink());

    // Right Tab 4: TTS Speech Controls
    document.getElementById('btnTtsSpeak').addEventListener('click', () => this._triggerTtsSpeak());
    document.getElementById('btnTtsStop').addEventListener('click', () => this.tts.stop());
    document.getElementById('ttsTextInput').addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        this._triggerTtsSpeak();
      }
    });

    document.querySelectorAll('[data-tts-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.ttsMode = btn.dataset.ttsMode;
        document.querySelectorAll('[data-tts-mode]').forEach((b) => b.classList.toggle('active', b === btn));
        document.getElementById('ttsPaneBrowser').classList.toggle('active', this.ttsMode === 'browser');
        document.getElementById('ttsPaneCloud').classList.toggle('active', this.ttsMode === 'cloud');
      });
    });

    document.getElementById('sliderTtsRate').addEventListener('input', (e) => {
      document.getElementById('valTtsRate').textContent = `${Number(e.target.value).toFixed(2)}x`;
    });
    document.getElementById('sliderTtsPitch').addEventListener('input', (e) => {
      document.getElementById('valTtsPitch').textContent = `${Number(e.target.value).toFixed(2)}x`;
    });
    document.getElementById('sliderCloudSpeed').addEventListener('input', (e) => {
      document.getElementById('valCloudSpeed').textContent = `${Number(e.target.value).toFixed(2)}x`;
    });

    document.querySelectorAll('#cloudProviderPills [data-provider]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const prov = CLOUD_TTS_PROVIDERS[btn.dataset.provider];
        if (!prov) return;
        document.querySelectorAll('#cloudProviderPills [data-provider]').forEach((b) => {
          b.classList.toggle('active', b === btn);
          b.classList.toggle('primary-soft', b === btn);
        });
        document.getElementById('ttsCloudUrl').value = prov.baseUrl;
        document.getElementById('ttsCloudModel').value = prov.model;
        document.getElementById('ttsCloudVoice').value = prov.voices[0];
      });
    });

    // Stage Mouse Gaze, Direct Touch Interaction (Headpat / Cheek Poke / Boing Jump), Drag Pan, Wheel Zoom & File Drag-Drop
    this.stageWrap.addEventListener('pointerdown', (e) => {
      if (e.target !== this.canvas) return;
      this.dragging = true;
      this.lastPointer = { x: e.clientX, y: e.clientY };
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
      this.pointerMovedDist = 0;
      this.canvas.setPointerCapture(e.pointerId);
    });

    this.stageWrap.addEventListener('pointermove', (e) => {
      const rect = this.stageWrap.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      this.physics.setMouseNormalized(nx, ny, true);

      if (this.dragging) {
        const dxCss = e.clientX - this.lastPointer.x;
        const dyCss = e.clientY - this.lastPointer.y;
        this.pointerMovedDist += Math.hypot(dxCss, dyCss);
        this.lastPointer = { x: e.clientX, y: e.clientY };
        // Wait for > 5px movement before panning so quick taps stay crisp!
        if (this.pointerMovedDist > 5) {
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          this.renderer.panBy(dxCss * dpr, dyCss * dpr);
        }
      } else if (e.target === this.canvas) {
        const hit = this.renderer.hitTestZone(e.clientX, e.clientY);
        this.stageWrap.style.cursor = hit ? 'pointer' : 'grab';
      }
    });

    this.stageWrap.addEventListener('pointerup', (e) => {
      const wasTap = this.dragging && this.pointerMovedDist < 7 && e.target === this.canvas;
      this.dragging = false;
      if (!wasTap || this.obsMode) return;

      const hit = this.renderer.hitTestZone(e.clientX, e.clientY);
      if (!hit) {
        // Double-tap empty stage background to reset camera zoom & pan (especially handy on mobile!)
        const now = performance.now();
        if (now - this._lastBgTapTime < 320) {
          this._lastBgTapTime = 0;
          this.renderer.resetAlignment();
          this._showToast(I18N[this.lang]?.resetCamToast || I18N.zh.resetCamToast, 'success');
        } else {
          this._lastBgTapTime = now;
        }
        return;
      }

      const lines = I18N[this.lang]?.touchLines || TOUCH_LINES;
      if (this.autoShowActive) this._setAutoShow(false);
      if (hit.zone === 'headpat') {
        this.physics.triggerHeadpat();
        this.audio.playHeadpat();
        this.renderer.spawnTouchBurst(e.clientX, e.clientY, 'headpat', pickRandom(lines.headpat));
      } else if (hit.zone === 'cheek_left' || hit.zone === 'cheek_right') {
        const side = hit.zone === 'cheek_left' ? -1 : 1;
        this.physics.triggerCheekPoke(side);
        this.audio.playCheekPoke();
        this.renderer.spawnTouchBurst(e.clientX, e.clientY, 'cheek', pickRandom(lines.cheek));
      } else if (hit.zone === 'body_boing') {
        this.physics.triggerBoingJump(1.0);
        this.audio.playBoing();
        this.renderer.spawnTouchBurst(e.clientX, e.clientY, 'boing', pickRandom(lines.boing));
      }
    });

    this.stageWrap.addEventListener('pointercancel', () => {
      this.dragging = false;
    });

    this.stageWrap.addEventListener('pointerleave', () => {
      this.dragging = false;
      this.stageWrap.style.cursor = 'grab';
      this.physics.setMouseNormalized(0, 0, false);
    });

    this.stageWrap.addEventListener(
      'wheel',
      (e) => {
        if (e.target !== this.canvas) return;
        e.preventDefault();
        this.renderer.zoomBy(e.deltaY < 0 ? 1.1 : 0.91);
      },
      { passive: false }
    );

    this.stageWrap.addEventListener('dragover', (e) => e.preventDefault());
    this.stageWrap.addEventListener('drop', (e) => {
      e.preventDefault();
      if (e.dataTransfer?.files?.length) this._bootLayers(e.dataTransfer.files);
    });
  }

  _updatePhysicsMeters(p) {
    const setBar = (id, val, scale) => {
      const el = document.getElementById(id);
      if (!el) return;
      const norm = Math.max(-1, Math.min(1, val / scale));
      const pct = Math.abs(norm) * 50;
      el.style.width = `${pct.toFixed(1)}%`;
      el.style.left = norm >= 0 ? '50%' : `${(50 - pct).toFixed(1)}%`;
    };
    setBar('pmBackMid', p.backHairMid, 24);
    setBar('pmBackTip', p.backHairTip, 34);
    setBar('pmFront', p.frontHair, 16);
    setBar('pmSideHair', (p.sideHairL + p.sideHairR) * 0.5, 24);
    setBar('pmArms', (p.armL + p.armR) * 0.5, 18);
    setBar('pmRibbon', p.ribbonAngle, 30);
    setBar('pmEarL', p.earL, 14);
    setBar('pmEarR', p.earR, 14);
    setBar('pmTail', p.catTail, 30);
    setBar('pmSkirt', p.skirtSway, 24);
    setBar('pmHipWave', p.hipSway, 28);
    setBar('pmBust', p.bustY, 12);
    setBar('pmJelly', p.jellyEyeX + p.jellyEyeY, 8);
    setBar('pmHeadProp', p.headPropBounce, 12);
  }

  _startLoop() {
    let prev = performance.now();
    let phyTick = 0;

    const frame = (now) => {
      const dt = (now - prev) * 0.001;
      prev = now;

      if (this.autoShowActive) this._stepAutoShow(Math.min(dt, 0.05));

      const prevMotionId = this.physics.activeMotion?.id || '';
      const { params, physics } = this.physics.step(dt);
      if (prevMotionId && !this.physics.activeMotion?.id) {
        this._syncMotionButtons();
      }
      this.renderer.render(params, physics, dt, this.physics.activePresetId, this.physics.time);
      if (this._onFrameRendered) this._onFrameRendered(now);

      // Update live physics bars at ~20Hz only when Physics tab is open
      phyTick++;
      if ((phyTick & 2) === 0 && document.getElementById('rightPanePhysics').classList.contains('active')) {
        this._updatePhysicsMeters(physics);
      }

      // FPS counter
      this.fpsAcc.frames++;
      if (now - this.fpsAcc.lastReport >= 500) {
        this.fpsAcc.fps = Math.round((this.fpsAcc.frames * 1000) / (now - this.fpsAcc.lastReport));
        this.fpsAcc.frames = 0;
        this.fpsAcc.lastReport = now;
        const fpsEl = document.getElementById('hudFps');
        if (fpsEl) fpsEl.textContent = String(this.fpsAcc.fps);
      }

      requestAnimationFrame(frame);
    };

    requestAnimationFrame(frame);
  }

  /**
   * Automated 20-Second 60FPS 1080x1080 Choreographed Demo Video Recorder (?recordDemo=1).
   * Showcases: 3D Spherical Yaw/Pitch, 10 Expressions + Airplane Ears + Translucent Brows,
   * Real-Time GLSL Stocking Shaders + Painterly Cosmetics, and 5,048-Tri Wireframe + 16 Bone Pivots!
   */
  _runAutoDemoRecording() {
    if (this._demoRecordingStarted) return;
    this._demoRecordingStarted = true;

    this._setCleanUI(true);
    const restoreBtn = document.getElementById('btnRestoreUI');
    if (restoreBtn) restoreBtn.classList.add('hidden');
    const toastHost = document.getElementById('toastHost');
    if (toastHost) toastHost.style.display = 'none';

    const size = 1080;
    const recCanvas = document.createElement('canvas');
    recCanvas.width = size;
    recCanvas.height = size;
    const ctx = recCanvas.getContext('2d');

    const mimeCandidates = [
      'video/mp4;codecs=avc1.42E01E',
      'video/mp4;codecs=avc1',
      'video/mp4',
      'video/webm;codecs=vp9',
      'video/webm;codecs=vp8',
      'video/webm',
    ];
    let mimeType = '';
    for (const m of mimeCandidates) {
      if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m)) {
        mimeType = m;
        break;
      }
    }
    const ext = mimeType.includes('mp4') ? 'mp4' : 'webm';
    const filename = `neko_live2d_demo_20s.${ext}`;

    const chunks = [];
    const stream = recCanvas.captureStream(60);
    const recorder = new MediaRecorder(
      stream,
      mimeType ? { mimeType, videoBitsPerSecond: 8_000_000 } : { videoBitsPerSecond: 8_000_000 }
    );
    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };

    // Prepare clean deterministic choreography state
    this.physics.options.autonomous = false;
    this.physics.options.mouseFollow = false;
    this.physics.options.naturalBreath = true;
    this.physics.options.autoBlink = true;
    this.physics.options.breezeBoost = false;
    this.physics.applyPreset('idle', false);
    this.physics.setUserParam('wind', 0.28);
    this.renderer.bgMode = 'studio';
    this.renderer.stockingShaderId = 0;
    this.renderer.headtopStyle = 'none';
    for (const k of Object.keys(this.renderer.activeProps)) this.renderer.activeProps[k] = false;
    this.renderer.showWireframe = false;
    this.renderer.showPivots = false;
    this.renderer.setCameraPreset('full');

    const fired = new Set();
    const once = (key, fn) => {
      if (!fired.has(key)) {
        fired.add(key);
        fn();
      }
    };

    const DURATION = 20.4;
    let startTime = null;

    recorder.onstop = async () => {
      this._onFrameRendered = null;
      const blob = new Blob(chunks, { type: mimeType || `video/${ext}` });
      const mb = (blob.size / (1024 * 1024)).toFixed(2);
      let savedPath = '';

      // Primary: save video directly to the user's Windows Desktop via local server /api/save-demo!
      try {
        const resp = await fetch(`/api/save-demo?filename=${encodeURIComponent(filename)}`, {
          method: 'POST',
          headers: { 'Content-Type': blob.type || 'application/octet-stream' },
          body: blob,
        });
        if (resp.ok) {
          const json = await resp.json();
          if (json?.ok && json?.path) savedPath = json.path;
        }
      } catch (_) {}

      // Fallback to browser download if running on a static host (e.g., GitHub Pages)
      if (!savedPath) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
      }

      const banner = document.createElement('div');
      banner.id = 'demoRecordDone';
      banner.style.cssText =
        'position:fixed;top:16px;left:50%;transform:translateX(-50%);z-index:9999;background:rgba(15,23,42,0.94);color:#f8fafc;border:1.5px solid #34d399;border-radius:12px;padding:12px 20px;font:600 14px "PingFang SC","Microsoft YaHei",sans-serif;box-shadow:0 8px 28px rgba(0,0,0,0.45);';
      banner.textContent = savedPath
        ? `✅ 20秒演示视频已直接保存到桌面：${savedPath} (${mb} MB)`
        : `RECORD_DONE | ${filename} | ${mimeType || 'default'} | ${mb} MB | ${DURATION.toFixed(1)}s`;
      document.body.appendChild(banner);
    };

    recorder.start(100);

    this._onFrameRendered = (now) => {
      if (startTime === null) startTime = now;
      const t = (now - startTime) * 0.001;
      let caption = 'NEKO·Live2D Studio · 14 Layers · Zero-SDK WebGL2';

      if (t < 1.8) {
        caption = 'NEKO·Live2D Studio · 14 Layers · Zero-SDK WebGL2';
      } else if (t < 6.0) {
        once('phase2', () => {
          this.renderer.setCameraPreset('half');
          this.physics.setUserParam('wind', 0.22);
        });
        caption = 'True 3D Spherical Yaw & Pitch · 15-Chain Spring Physics';
        if (t < 3.8) {
          const p = (t - 1.8) / 2.0;
          const ax = -28.0 * Math.sin(p * Math.PI * 2);
          this.physics.setUserParam('angleX', ax);
          this.physics.setUserParam('angleZ', ax * 0.22);
          this.physics.setUserParam('angleY', 0);
        } else if (t < 5.6) {
          const p = (t - 3.8) / 1.8;
          const ay = 26.0 * Math.sin(p * Math.PI * 2);
          this.physics.setUserParam('angleX', 0);
          this.physics.setUserParam('angleZ', 0);
          this.physics.setUserParam('angleY', ay);
        } else {
          this.physics.setUserParam('angleX', 0);
          this.physics.setUserParam('angleY', 0);
          this.physics.setUserParam('angleZ', 0);
        }
      } else if (t < 10.8) {
        once('p3_smile', () => {
          this.renderer.setCameraPreset('face');
          this.physics.applyPreset('smile', false);
        });
        if (t >= 7.2) once('p3_star', () => this.physics.applyPreset('starry', false));
        if (t >= 8.4) once('p3_cry', () => this.physics.applyPreset('cry', false));
        if (t >= 9.6) once('p3_smug', () => this.physics.applyPreset('smug', false));
        caption = '10 Expressions · Stencil Eye Clipping · Translucent Brows';
      } else if (t < 15.6) {
        once('p4_1', () => {
          this.physics.applyPreset('idle', false);
          this.renderer.setCameraPreset('full');
          this.physics.options.hipWave = true;
          this.physics.setUserParam('armSwing', 0.85);
          this.renderer.stockingShaderId = 1;
          this.renderer.headtopStyle = 'mini_hat';
          this.physics.springs.headPropBounce.impulse(-16);
        });
        if (t >= 12.0) {
          once('p4_2', () => {
            this.renderer.stockingShaderId = 4;
            this.renderer.headtopStyle = 'cyber_ears';
            this.physics.setUserParam('armSwing', -0.45);
            this.physics.triggerBoingJump(0.95);
          });
        }
        if (t >= 13.2) {
          once('p4_3', () => {
            this.renderer.stockingShaderId = 5;
            this.renderer.headtopStyle = 'devil_halo';
            this.renderer.activeProps.glasses = true;
            this.physics.setUserParam('armSwing', 0.65);
          });
        }
        if (t >= 14.4) {
          once('p4_4', () => {
            this.renderer.stockingShaderId = 6;
            this.renderer.headtopStyle = 'twin_buns';
            this.renderer.activeProps.glasses = false;
            this.physics.setUserParam('armSwing', 0.0);
          });
        }
        caption = 'Real-Time GLSL Stocking Shaders & Painterly Cosmetics';
      } else if (t < 19.0) {
        once('p5_wire', () => {
          this.physics.options.hipWave = false;
          this.renderer.stockingShaderId = 0;
          this.renderer.headtopStyle = 'none';
          this.renderer.showWireframe = true;
          this.renderer.showPivots = true;
          this.physics.options.breezeBoost = true;
        });
        if (t >= 17.2) once('p5_half', () => this.renderer.setCameraPreset('half'));
        const w = t - 15.6;
        this.physics.setUserParam('angleX', Math.sin(w * 2.3) * 24);
        this.physics.setUserParam('bodyZ', Math.sin(w * 2.0) * 10);
        this.physics.setUserParam('armSwing', Math.sin(w * 2.7) * 0.72);
        this.physics.setUserParam('earDroop', Math.max(0, Math.sin(w * 2.9)) * 0.92);
        caption = '5,048 Tris Live WebGL2 FFD Mesh & 16 Bone Pivots';
      } else {
        once('p6_fin', () => {
          this.renderer.showWireframe = false;
          this.renderer.showPivots = false;
          this.physics.options.breezeBoost = false;
          this.renderer.setCameraPreset('half');
          this.physics.applyPreset('wink', false);
        });
        caption = 'NEKO·Live2D Studio · Pure Browser WebGL2 · 140+ FPS';
      }

      // Composite live WebGL2 canvas + Pivot HUD canvas (cover-fit cleanly into 1080x1080)
      const sw = this.canvas.width;
      const sh = this.canvas.height;
      const side = Math.min(sw, sh);
      const sx = (sw - side) * 0.5;
      const sy = (sh - side) * 0.5;
      ctx.clearRect(0, 0, size, size);
      ctx.drawImage(this.canvas, sx, sy, side, side, 0, 0, size, size);
      if (this.pivotCanvas) {
        ctx.drawImage(this.pivotCanvas, sx, sy, side, side, 0, 0, size, size);
      }

      // Sleek top-left minimal WebGL2 badge
      ctx.save();
      ctx.font = '700 18px "Segoe UI", "PingFang SC", sans-serif';
      const topTxt = 'NEKO·Live2D · WebGL2 · 14 Layers · 5,048 Tris';
      const topW = ctx.measureText(topTxt).width + 32;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.58)';
      ctx.strokeStyle = 'rgba(147, 197, 253, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(24, 24, topW, 40, 12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e2e8f0';
      ctx.textBaseline = 'middle';
      ctx.fillText(topTxt, 40, 45);

      // Sleek bottom-center phase caption pill
      ctx.font = '700 22px "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif';
      const capW = ctx.measureText(caption).width + 48;
      const capX = (size - capW) * 0.5;
      const capY = size - 74;
      ctx.fillStyle = 'rgba(12, 18, 36, 0.72)';
      ctx.strokeStyle = 'rgba(96, 165, 250, 0.55)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(capX, capY, capW, 48, 24);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.textAlign = 'center';
      ctx.fillText(caption, size * 0.5, capY + 25);
      ctx.restore();

      if (t >= DURATION && recorder.state === 'recording') {
        recorder.stop();
      }
    };
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__live2dStudio = new Live2DStudioApp();
});
