/**
 * faceTracker.js
 * Independent Webcam MediaPipe Face Landmarker (ARKit 52) + Web Audio Microphone Lip-Sync.
 * Features:
 * - Lazy-loaded @mediapipe/tasks-vision (zero startup overhead)
 * - 1-Click Neutral Head Pose Calibration (一键校准)
 * - Privacy Point-Cloud Mode (隐私模式: hides RGB webcam, shows glowing 3D landmark mesh)
 * - Adjustable Smoothing, Head Gain, Expression Gain, Mic Sensitivity, Mirror
 * - Cheek Puff, Eye Blink L/R, Eye Gaze, Brows, Smile, Head Yaw/Pitch/Roll, Mic Volume Lip-Sync
 * - Full hardware stream release when toggled OFF
 */

const MEDIAPIPE_BUNDLE_URL =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/vision_bundle.mjs';
const MEDIAPIPE_WASM_URL =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm';
const FACE_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

export class FaceAndVoiceTracker {
  constructor({ videoEl, overlayCanvas, onStatus, onTrackUpdate, onMicLevel }) {
    this.videoEl = videoEl;
    this.overlayCanvas = overlayCanvas;
    this.overlayCtx = overlayCanvas ? overlayCanvas.getContext('2d') : null;
    this.onStatus = onStatus || (() => {});
    this.onTrackUpdate = onTrackUpdate || (() => {});
    this.onMicLevel = onMicLevel || (() => {});

    this.active = false;
    this.loading = false;
    this.faceLandmarker = null;
    this.stream = null;
    this.audioCtx = null;
    this.analyser = null;
    this.micData = null;
    this.rafId = null;
    this.lastVideoTime = -1;

    this.config = {
      mirror: true,
      privacyMode: false,
      showMesh: true,
      micEnabled: true,
      micSensitivity: 1.4,
      smoothing: 0.35,  // 0.1..0.85
      headGain: 1.15,   // 0.5..2.0
      exprGain: 1.15,   // 0.5..2.0
    };

    // Neutral calibration offsets (captured on 1-click Calibrate)
    this.calibration = { yaw: 0, pitch: 0, roll: 0 };
    this.lastRawPose = { yaw: 0, pitch: 0, roll: 0 };

    this.smooth = {
      angleX: 0,
      angleY: 0,
      angleZ: 0,
      eyeLOpen: 1,
      eyeROpen: 1,
      eyeBallX: 0,
      eyeBallY: 0,
      browY: 0,
      browAngle: 0,
      mouthOpen: 0,
      mouthForm: 0.25,
      cheekPuff: 0,
      micOpen: 0,
    };
  }

  calibrate() {
    this.calibration.yaw = this.lastRawPose.yaw;
    this.calibration.pitch = this.lastRawPose.pitch;
    this.calibration.roll = this.lastRawPose.roll;
  }

  resetCalibration() {
    this.calibration = { yaw: 0, pitch: 0, roll: 0 };
  }

  async _ensureLandmarker() {
    if (this.faceLandmarker) return this.faceLandmarker;
    this.onStatus('loading', '正在加载 MediaPipe ARKit 52 面捕模型...');

    const vision = await import(MEDIAPIPE_BUNDLE_URL);
    const filesetResolver = await vision.FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_URL);

    try {
      this.faceLandmarker = await vision.FaceLandmarker.createFromOptions(filesetResolver, {
        baseOptions: {
          modelAssetPath: FACE_MODEL_URL,
          delegate: 'GPU',
        },
        outputFaceBlendshapes: true,
        outputFacialTransformationMatrixes: true,
        runningMode: 'VIDEO',
        numFaces: 1,
      });
    } catch (gpuErr) {
      console.warn('[FaceTracker] GPU delegate unavailable, falling back to CPU:', gpuErr);
      this.faceLandmarker = await vision.FaceLandmarker.createFromOptions(filesetResolver, {
        baseOptions: {
          modelAssetPath: FACE_MODEL_URL,
          delegate: 'CPU',
        },
        outputFaceBlendshapes: true,
        outputFacialTransformationMatrixes: true,
        runningMode: 'VIDEO',
        numFaces: 1,
      });
    }

    return this.faceLandmarker;
  }

  async start() {
    if (this.active || this.loading) return true;
    this.loading = true;
    this.onStatus('loading', '请求摄像头与麦克风权限...');

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      this.loading = false;
      this.onStatus('error', '当前浏览器不支持媒体设备访问（请使用 localhost / HTTPS）');
      return false;
    }

    let hasVideo = false;
    let hasAudio = false;

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      hasVideo = this.stream.getVideoTracks().length > 0;
      hasAudio = this.stream.getAudioTracks().length > 0;
    } catch (err) {
      try {
        this.stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
          audio: false,
        });
        hasVideo = true;
      } catch (_) {
        try {
          this.stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
          hasAudio = true;
        } catch (_) {
          this.loading = false;
          const msg =
            err?.name === 'NotAllowedError'
              ? '摄像头/麦克风权限被拒绝，请在浏览器地址栏允许访问'
              : '未检测到可用摄像头或麦克风设备';
          this.onStatus('error', msg);
          return false;
        }
      }
    }

    if (hasAudio) {
      try {
        const AudioContextCls = window.AudioContext || window.webkitAudioContext;
        this.audioCtx = new AudioContextCls();
        const source = this.audioCtx.createMediaStreamSource(this.stream);
        this.analyser = this.audioCtx.createAnalyser();
        this.analyser.fftSize = 512;
        this.analyser.smoothingTimeConstant = 0.42;
        source.connect(this.analyser);
        this.micData = new Uint8Array(this.analyser.fftSize);
      } catch (audioInitErr) {
        console.warn('[FaceTracker] AudioContext init warning:', audioInitErr);
      }
    }

    if (hasVideo && this.videoEl) {
      this.videoEl.srcObject = this.stream;
      await new Promise((resolve) => {
        if (this.videoEl.readyState >= 2) resolve();
        else this.videoEl.onloadedmetadata = () => resolve();
      });
      await this.videoEl.play().catch(() => {});

      try {
        await this._ensureLandmarker();
      } catch (mpErr) {
        console.error('[FaceTracker] MediaPipe load failed:', mpErr);
        if (!hasAudio) {
          this.stop();
          this.loading = false;
          this.onStatus('error', 'MediaPipe 面捕模型加载失败（请检查网络连接）');
          return false;
        }
        this.onStatus('warning', '面捕模型加载失败，已启用纯麦克风口播驱动');
      }
    }

    this.loading = false;
    this.active = true;
    this.lastVideoTime = -1;

    if (hasVideo && this.faceLandmarker && hasAudio) {
      this.onStatus('active', 'ARKit 面捕 + 麦克风口播运行中');
    } else if (hasVideo && this.faceLandmarker) {
      this.onStatus('active', '摄像头面捕运行中（无麦克风）');
    } else if (hasAudio) {
      this.onStatus('active', '麦克风口播运行中（无摄像头）');
    }

    this._loop();
    return true;
  }

  stop() {
    this.active = false;
    this.loading = false;

    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    if (this.stream) {
      for (const track of this.stream.getTracks()) {
        try {
          track.stop();
        } catch (_) {}
      }
      this.stream = null;
    }

    if (this.videoEl) {
      this.videoEl.pause();
      this.videoEl.srcObject = null;
    }

    if (this.audioCtx) {
      this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
      this.analyser = null;
      this.micData = null;
    }

    if (this.overlayCtx && this.overlayCanvas) {
      this.overlayCtx.clearRect(0, 0, this.overlayCanvas.width, this.overlayCanvas.height);
    }

    this.smooth.micOpen = 0;
    this.onMicLevel(0);
    this.onTrackUpdate({ hasFace: false, mouthOpen: 0, cheekPuff: 0 });
    this.onStatus('idle', '已释放摄像头与麦克风，平滑回归自主活动模式');
  }

  _readMicrophoneLevel() {
    if (!this.analyser || !this.micData || !this.config.micEnabled) {
      this.smooth.micOpen = lerp(this.smooth.micOpen, 0, 0.25);
      this.onMicLevel(0);
      return this.smooth.micOpen;
    }

    this.analyser.getByteTimeDomainData(this.micData);
    let sumSq = 0;
    for (let i = 0; i < this.micData.length; i++) {
      const v = (this.micData[i] - 128) / 128;
      sumSq += v * v;
    }
    const rms = Math.sqrt(sumSq / this.micData.length);
    const noiseFloor = 0.015;
    const rawLevel = clamp((rms - noiseFloor) * 6.8 * this.config.micSensitivity, 0, 1);
    const envRate = rawLevel > this.smooth.micOpen ? 0.62 : 0.24;
    this.smooth.micOpen = lerp(this.smooth.micOpen, rawLevel, envRate);

    this.onMicLevel(this.smooth.micOpen);
    return this.smooth.micOpen;
  }

  _drawPreviewOverlay(landmarks) {
    if (!this.overlayCtx || !this.overlayCanvas) return;
    const w = this.overlayCanvas.width;
    const h = this.overlayCanvas.height;
    const ctx = this.overlayCtx;
    ctx.clearRect(0, 0, w, h);

    // Privacy Mode: fill opaque dark-blue cyber grid backdrop so real camera face is 100% hidden!
    if (this.config.privacyMode) {
      const bg = ctx.createRadialGradient(w * 0.5, h * 0.5, 10, w * 0.5, h * 0.5, w * 0.72);
      bg.addColorStop(0, '#13203d');
      bg.addColorStop(1, '#091022');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(59, 130, 246, 0.14)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx < w; gx += 20) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
        ctx.stroke();
      }
      for (let gy = 0; gy < h; gy += 20) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
        ctx.stroke();
      }
    }

    if (!landmarks || !landmarks.length || (!this.config.showMesh && !this.config.privacyMode)) return;

    ctx.save();
    if (this.config.mirror) {
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
    }

    // Draw rich glowing 3D point cloud when privacyMode or showMesh is active
    const stride = this.config.privacyMode ? 3 : 6;
    ctx.fillStyle = this.config.privacyMode ? 'rgba(96, 165, 250, 0.92)' : 'rgba(96, 165, 250, 0.72)';
    for (let i = 0; i < landmarks.length; i += stride) {
      const pt = landmarks[i];
      ctx.beginPath();
      ctx.arc(pt.x * w, pt.y * h, this.config.privacyMode ? 1.7 : 1.4, 0, Math.PI * 2);
      ctx.fill();
    }

    const drawLoop = (indices, color, close = true) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = this.config.privacyMode ? 1.8 : 1.4;
      ctx.beginPath();
      indices.forEach((idx, k) => {
        const pt = landmarks[idx];
        if (!pt) return;
        if (k === 0) ctx.moveTo(pt.x * w, pt.y * h);
        else ctx.lineTo(pt.x * w, pt.y * h);
      });
      if (close) ctx.closePath();
      ctx.stroke();
    };

    // Face contour + eyes + brows + lips
    drawLoop(
      [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109],
      'rgba(56, 189, 248, 0.75)',
      true
    );
    drawLoop([33, 160, 159, 158, 133, 153, 145, 144], 'rgba(52, 211, 153, 0.92)', true);
    drawLoop([362, 385, 386, 387, 263, 373, 374, 380], 'rgba(52, 211, 153, 0.92)', true);
    drawLoop([70, 63, 105, 66, 107], 'rgba(251, 191, 36, 0.85)', false);
    drawLoop([336, 296, 334, 293, 300], 'rgba(251, 191, 36, 0.85)', false);
    drawLoop([61, 40, 13, 270, 291, 321, 14, 91], 'rgba(251, 113, 133, 0.9)', true);

    ctx.restore();
  }

  _extractHeadPose(matrixData, landmarks) {
    let yawDeg = 0;
    let pitchDeg = 0;
    let rollDeg = 0;

    if (matrixData && matrixData.length >= 16) {
      const r10 = matrixData[1];
      const r11 = matrixData[5];
      const r02 = matrixData[8];
      const r12 = matrixData[9];
      const r22 = matrixData[10];
      const rad2deg = 180 / Math.PI;
      pitchDeg = Math.asin(clamp(-r12, -1, 1)) * rad2deg;
      yawDeg = Math.atan2(r02, r22) * rad2deg;
      rollDeg = Math.atan2(r10, r11) * rad2deg;
    } else if (landmarks && landmarks.length > 300) {
      const nose = landmarks[1];
      const eyeL = landmarks[33];
      const eyeR = landmarks[263];
      const eyeMidX = (eyeL.x + eyeR.x) * 0.5;
      const eyeMidY = (eyeL.y + eyeR.y) * 0.5;
      const eyeDist = Math.max(0.05, Math.hypot(eyeR.x - eyeL.x, eyeR.y - eyeL.y));
      yawDeg = ((nose.x - eyeMidX) / eyeDist) * 58;
      pitchDeg = -((nose.y - eyeMidY) / eyeDist - 0.34) * 52;
      rollDeg = Math.atan2(eyeR.y - eyeL.y, eyeR.x - eyeL.x) * (180 / Math.PI);
    }

    this.lastRawPose = { yaw: yawDeg, pitch: pitchDeg, roll: rollDeg };

    // Subtract neutral calibration offset & apply headGain
    const calYaw = yawDeg - this.calibration.yaw;
    const calPitch = pitchDeg - this.calibration.pitch;
    const calRoll = rollDeg - this.calibration.roll;
    const gain = this.config.headGain;
    const mirrorSign = this.config.mirror ? -1 : 1;

    return {
      angleX: clamp(calYaw * gain * mirrorSign, -30, 30),
      angleY: clamp(calPitch * gain, -28, 28),
      angleZ: clamp(calRoll * gain * mirrorSign, -25, 25),
    };
  }

  _loop() {
    if (!this.active) return;

    const micOpen = this._readMicrophoneLevel();
    const alpha = clamp(1.0 - this.config.smoothing * 0.85, 0.14, 0.86);
    const exprG = this.config.exprGain;

    let hasFace = false;
    let jawOpen = 0;

    if (
      this.faceLandmarker &&
      this.videoEl &&
      this.videoEl.readyState >= 2 &&
      this.videoEl.currentTime !== this.lastVideoTime
    ) {
      this.lastVideoTime = this.videoEl.currentTime;
      try {
        const res = this.faceLandmarker.detectForVideo(this.videoEl, performance.now());
        if (res.faceLandmarks && res.faceLandmarks.length > 0) {
          hasFace = true;
          const lm = res.faceLandmarks[0];
          this._drawPreviewOverlay(lm);

          const matData = res.facialTransformationMatrixes?.[0]?.data;
          const pose = this._extractHeadPose(matData, lm);

          const bs = {};
          const cats = res.faceBlendshapes?.[0]?.categories || [];
          for (let i = 0; i < cats.length; i++) {
            bs[cats[i].categoryName] = cats[i].score;
          }

          // Eye blinks
          const rawBlinkL = (bs.eyeBlinkLeft || 0) * exprG;
          const rawBlinkR = (bs.eyeBlinkRight || 0) * exprG;
          const openUserL = 1.0 - clamp((rawBlinkL - 0.15) / 0.44, 0, 1);
          const openUserR = 1.0 - clamp((rawBlinkR - 0.15) / 0.44, 0, 1);
          const eyeLTarget = this.config.mirror ? openUserR : openUserL;
          const eyeRTarget = this.config.mirror ? openUserL : openUserR;

          // Eye gaze
          const lookRight = ((bs.eyeLookOutRight || 0) + (bs.eyeLookInLeft || 0)) * 0.5;
          const lookLeft = ((bs.eyeLookOutLeft || 0) + (bs.eyeLookInRight || 0)) * 0.5;
          const lookUp = ((bs.eyeLookUpLeft || 0) + (bs.eyeLookUpRight || 0)) * 0.5;
          const lookDown = ((bs.eyeLookDownLeft || 0) + (bs.eyeLookDownRight || 0)) * 0.5;
          const mirrorSign = this.config.mirror ? -1 : 1;
          const gazeX = clamp((lookRight - lookLeft) * 2.2 * exprG * mirrorSign, -1, 1);
          const gazeY = clamp((lookDown - lookUp) * 2.0 * exprG, -1, 1);

          // Brows
          const browUp = (bs.browInnerUp || 0) * 0.65 + ((bs.browOuterUpLeft || 0) + (bs.browOuterUpRight || 0)) * 0.35;
          const browDown = ((bs.browDownLeft || 0) + (bs.browDownRight || 0)) * 0.5;
          const browYTarget = clamp((browUp - browDown) * 1.8 * exprG, -1, 1);
          const browAngleTarget = clamp(((bs.browInnerUp || 0) * 1.2 - browDown * 0.9) * exprG, -1, 1);

          // Mouth smile, jawOpen, and cheekPuff!
          const smile = ((bs.mouthSmileLeft || 0) + (bs.mouthSmileRight || 0)) * 0.5;
          jawOpen = clamp(((bs.jawOpen || 0) - 0.06) * 2.1 * exprG, 0, 1);
          const mouthFormTarget = clamp(smile * 1.4 * exprG - 0.05, -0.5, 1.0);
          const cheekPuffTarget = clamp(((bs.cheekPuff || 0) - 0.12) * 1.8 * exprG, 0, 1);

          this.smooth.angleX = lerp(this.smooth.angleX, pose.angleX, alpha);
          this.smooth.angleY = lerp(this.smooth.angleY, pose.angleY, alpha);
          this.smooth.angleZ = lerp(this.smooth.angleZ, pose.angleZ, alpha);
          this.smooth.eyeLOpen = lerp(this.smooth.eyeLOpen, eyeLTarget, Math.min(0.88, alpha * 1.45));
          this.smooth.eyeROpen = lerp(this.smooth.eyeROpen, eyeRTarget, Math.min(0.88, alpha * 1.45));
          this.smooth.eyeBallX = lerp(this.smooth.eyeBallX, gazeX, alpha);
          this.smooth.eyeBallY = lerp(this.smooth.eyeBallY, gazeY, alpha);
          this.smooth.browY = lerp(this.smooth.browY, browYTarget, alpha);
          this.smooth.browAngle = lerp(this.smooth.browAngle, browAngleTarget, alpha);
          this.smooth.mouthForm = lerp(this.smooth.mouthForm, mouthFormTarget, alpha);
          this.smooth.cheekPuff = lerp(this.smooth.cheekPuff, cheekPuffTarget, alpha);
        } else {
          this._drawPreviewOverlay(null);
        }
      } catch (detErr) {
        console.warn('[FaceTracker] Frame detection warning:', detErr);
      }
    }

    const combinedMouth = this.config.micEnabled
      ? Math.max(micOpen, jawOpen * 0.65)
      : jawOpen;
    this.smooth.mouthOpen = lerp(this.smooth.mouthOpen, combinedMouth, 0.58);

    this.onTrackUpdate({
      hasFace,
      angleX: this.smooth.angleX,
      angleY: this.smooth.angleY,
      angleZ: this.smooth.angleZ,
      eyeLOpen: this.smooth.eyeLOpen,
      eyeROpen: this.smooth.eyeROpen,
      eyeBallX: this.smooth.eyeBallX,
      eyeBallY: this.smooth.eyeBallY,
      browY: this.smooth.browY,
      browAngle: this.smooth.browAngle,
      mouthOpen: this.smooth.mouthOpen,
      mouthForm: this.smooth.mouthForm,
      cheekPuff: this.smooth.cheekPuff,
    });

    this.rafId = requestAnimationFrame(() => this._loop());
  }
}
