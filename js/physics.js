/**
 * physics.js
 * 10 Rich Anime Expressions + Multi-Chain Coupled 2nd-Order Spring Physics Engine
 * Upgraded for 14 Fine-Split Layers:
 *  - Independent Arm L/R swing & expressive arm gestures!
 *  - Independent Cat Ear L/R radar twitch & droop!
 *  - Independent Side Hair L/R & Front Bangs & Back Hair Mid/Tip!
 *  - Independent Pleated Skirt cloth wave & Fluffy Cat Tail wagging!
 *  - Elastic Jelly Eyes & Headtop Prop Bounce + Undo/Redo History!
 */

export const BASE_PARAMS = {
  angleX: 0,
  angleY: 0,
  angleZ: 0,
  bodyZ: 0,
  armSwing: 0,      // Expressive arm pose (-1 = shy tucked in, +1 = cheerful raised out)
  eyeLOpen: 1.0,
  eyeROpen: 1.0,
  eyeLSmile: 0.0,
  eyeRSmile: 0.0,
  eyeBallX: 0.0,
  eyeBallY: 0.0,
  starryEye: 0.0,
  heartEye: 0.0,
  dizzyEye: 0.0,
  tearLevel: 0.0,
  browY: 0.0,
  browAngle: 0.0,
  browCurve: 0.0,
  mouthOpen: 0.0,
  mouthForm: 0.25,
  mouthStyle: 'normal', // normal | cat | pout | wavy | o
  cheekPuff: 0.0,
  blush: 0.16,
  earDroop: 0.0,
  tailSpeed: 1.0,
  wind: 0.12,
};

export const EXPRESSION_PRESETS = {
  idle: {
    id: 'idle',
    name: '默认待机',
    icon: '✦',
    params: { ...BASE_PARAMS },
  },
  smile: {
    id: 'smile',
    name: '温柔微笑',
    icon: '✿',
    params: {
      ...BASE_PARAMS,
      angleX: 4.5,
      angleY: -3.0,
      angleZ: 5.5,
      bodyZ: 2.2,
      armSwing: 0.28,
      eyeLOpen: 0.0,
      eyeROpen: 0.0,
      eyeLSmile: 1.0,
      eyeRSmile: 1.0,
      browY: 0.35,
      browAngle: 0.22,
      browCurve: 0.55,
      mouthOpen: 0.42,
      mouthForm: 0.92,
      blush: 0.58,
      earDroop: -0.18,
      tailSpeed: 1.55,
    },
  },
  wink: {
    id: 'wink',
    name: '俏皮眨眼',
    icon: '★',
    params: {
      ...BASE_PARAMS,
      angleX: -9.5,
      angleY: 4.0,
      angleZ: -9.5,
      bodyZ: -3.4,
      armSwing: 0.52,
      eyeLOpen: 1.0,
      eyeROpen: 0.0,
      eyeLSmile: 0.15,
      eyeRSmile: 0.95,
      eyeBallX: 0.3,
      eyeBallY: -0.08,
      browY: 0.44,
      browAngle: 0.2,
      browCurve: 0.35,
      mouthOpen: 0.56,
      mouthForm: 0.9,
      blush: 0.48,
      earDroop: -0.28,
      tailSpeed: 1.9,
    },
  },
  starry: {
    id: 'starry',
    name: '星芒惊喜',
    icon: '✧',
    params: {
      ...BASE_PARAMS,
      angleX: 2.0,
      angleY: 7.5,
      angleZ: -3.5,
      bodyZ: 1.6,
      armSwing: 0.85,
      eyeLOpen: 1.0,
      eyeROpen: 1.0,
      eyeBallY: -0.15,
      starryEye: 1.0,
      browY: 0.78,
      browAngle: 0.18,
      browCurve: 0.75,
      mouthOpen: 0.78,
      mouthForm: 0.82,
      mouthStyle: 'normal',
      blush: 0.52,
      earDroop: -0.58,
      tailSpeed: 2.45,
    },
  },
  shy_puff: {
    id: 'shy_puff',
    name: '鼓腮害羞',
    icon: '♡',
    params: {
      ...BASE_PARAMS,
      angleX: -14.0,
      angleY: -6.5,
      angleZ: 13.0,
      bodyZ: 4.2,
      armSwing: -0.68,
      eyeLOpen: 0.86,
      eyeROpen: 0.86,
      eyeBallX: -0.56,
      eyeBallY: 0.22,
      browY: -0.28,
      browAngle: 0.62,
      browCurve: -0.2,
      mouthOpen: 0.0,
      mouthForm: -0.45,
      mouthStyle: 'pout',
      cheekPuff: 0.92,
      blush: 0.98,
      earDroop: 0.78,
      tailSpeed: 0.65,
    },
  },
  heart: {
    id: 'heart',
    name: '爱心心动',
    icon: '♥',
    params: {
      ...BASE_PARAMS,
      angleX: 7.5,
      angleY: -4.0,
      angleZ: 8.5,
      bodyZ: 3.0,
      armSwing: 0.45,
      eyeLOpen: 0.95,
      eyeROpen: 0.95,
      eyeLSmile: 0.28,
      eyeRSmile: 0.28,
      heartEye: 1.0,
      browY: 0.36,
      browAngle: 0.38,
      browCurve: 0.45,
      mouthOpen: 0.35,
      mouthForm: 0.95,
      mouthStyle: 'cat',
      blush: 1.0,
      earDroop: -0.36,
      tailSpeed: 2.7,
    },
  },
  cry: {
    id: 'cry',
    name: '委屈哭哭',
    icon: '💧',
    params: {
      ...BASE_PARAMS,
      angleX: -5.0,
      angleY: -9.5,
      angleZ: 7.5,
      bodyZ: -2.2,
      armSwing: -0.58,
      eyeLOpen: 0.68,
      eyeROpen: 0.68,
      eyeBallY: 0.28,
      tearLevel: 1.0,
      browY: 0.28,
      browAngle: 0.88,
      browCurve: -0.45,
      mouthOpen: 0.16,
      mouthForm: -0.78,
      mouthStyle: 'wavy',
      blush: 0.68,
      earDroop: 0.98,
      tailSpeed: 0.35,
    },
  },
  smug: {
    id: 'smug',
    name: '得意坏笑',
    icon: '😼',
    params: {
      ...BASE_PARAMS,
      angleX: 13.5,
      angleY: 5.5,
      angleZ: -8.0,
      bodyZ: -3.5,
      armSwing: 0.32,
      eyeLOpen: 0.58,
      eyeROpen: 0.68,
      eyeBallX: -0.42,
      eyeBallY: 0.08,
      browY: -0.18,
      browAngle: -0.68,
      browCurve: 0.3,
      mouthOpen: 0.08,
      mouthForm: 0.85,
      mouthStyle: 'cat',
      blush: 0.25,
      earDroop: -0.38,
      tailSpeed: 1.75,
    },
  },
  sleepy: {
    id: 'sleepy',
    name: '犯困打盹',
    icon: '💤',
    params: {
      ...BASE_PARAMS,
      angleX: -4.0,
      angleY: -12.0,
      angleZ: 10.5,
      bodyZ: 3.5,
      armSwing: -0.25,
      eyeLOpen: 0.38,
      eyeROpen: 0.38,
      eyeBallY: 0.32,
      browY: -0.36,
      browAngle: 0.35,
      browCurve: -0.25,
      mouthOpen: 0.26,
      mouthForm: -0.1,
      mouthStyle: 'o',
      blush: 0.34,
      earDroop: 0.88,
      tailSpeed: 0.32,
    },
  },
  dizzy: {
    id: 'dizzy',
    name: '晕眩混乱',
    icon: '@',
    params: {
      ...BASE_PARAMS,
      angleX: 9.0,
      angleY: 3.0,
      angleZ: -14.5,
      bodyZ: -5.0,
      armSwing: 0.65,
      eyeLOpen: 0.92,
      eyeROpen: 0.92,
      dizzyEye: 1.0,
      browY: 0.45,
      browAngle: 0.72,
      browCurve: -0.65,
      mouthOpen: 0.22,
      mouthForm: -0.5,
      mouthStyle: 'wavy',
      blush: 0.72,
      earDroop: 0.85,
      tailSpeed: 2.2,
    },
  },
};

export const EXPRESSION_LIST = Object.values(EXPRESSION_PRESETS);

export const MOTION_LIST = [
  { id: 'nod', name: '点头问好', icon: '↕', duration: 2.2, loop: false },
  { id: 'tilt', name: '歪头卖萌', icon: '↺', duration: 2.6, loop: false },
  { id: 'wave', name: '开心挥手', icon: '✋', duration: 2.8, loop: false },
  { id: 'sway', name: '节拍摇摆', icon: '♪', duration: 999, loop: true },
  { id: 'yawn', name: '困困哈欠', icon: '💤', duration: 3.0, loop: false },
];

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

class Spring1D {
  constructor(stiffness = 38, damping = 5.2) {
    this.value = 0;
    this.velocity = 0;
    this.stiffness = stiffness;
    this.damping = damping;
  }

  step(target, dt, stiffnessScale = 1.0, dampingScale = 1.0) {
    const k = Math.max(4, this.stiffness * stiffnessScale);
    const c = Math.max(0.8, this.damping * Math.sqrt(Math.max(0.15, stiffnessScale)) * dampingScale);
    const force = (target - this.value) * k - this.velocity * c;
    this.velocity += force * dt;
    this.value += this.velocity * dt;
    return this.value;
  }

  impulse(dv) {
    this.velocity += dv;
  }

  reset() {
    this.value = 0;
    this.velocity = 0;
  }
}

export class Live2DPhysicsEngine {
  constructor() {
    this.time = 0;
    this.activePresetId = 'idle';

    this.userParams = { ...BASE_PARAMS };
    this.baseParams = { ...BASE_PARAMS };
    this.liveParams = { ...BASE_PARAMS, breath: 0 };

    this.options = {
      autonomous: true,
      mouseFollow: true,
      autoBlink: true,
      naturalBreath: true,
      breezeBoost: false,
      faceTracking: false,
      faceTrackingBlend: 0,

      jellyEye: 1.15,
      hairElasticity: 1.05,
      dampingScale: 0.85,
      clothSkirt: 1.2,
      accessoryBounce: 1.15,
      earElasticity: 1.1,
      bustElasticity: 0.75,
      breathRate: 1.0,
      blinkInterval: 3.4,

      // S-Curve Vertical Spine Hip Wave ("腰くねくね")
      hipWave: false,
      hipWaveAmp: 1.0,
      hipWaveSpeed: 1.0,
    };

    // Active Touch Interaction Reaction (headpat | cheek_poke | boing) & One-Click Motion Clip
    this.reaction = { type: null, timer: 0, duration: 1.4, side: 1 };
    this.activeMotion = { id: null, timer: 0, duration: 0, loop: false };

    this.mouse = { x: 0, y: 0, active: false, smoothX: 0, smoothY: 0 };

    this.faceTrackParams = {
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
      hasFace: false,
    };

    this.ttsMouthOpen = 0;
    this.ttsActive = false;

    this.blink = {
      timer: 2.4,
      phase: 'open',
      progress: 0,
      factor: 1.0,
      doubleBlinkPending: false,
    };

    this.saccade = {
      timer: 2.2,
      targetX: 0,
      targetY: 0,
      curX: 0,
      curY: 0,
    };

    // 15 Coupled 2nd-Order Spring Pendulums for 14 fine-split layers!
    this.springs = {
      backHairMid: new Spring1D(30, 4.2),
      backHairTip: new Spring1D(18, 2.9),
      frontHair: new Spring1D(46, 5.4),
      sideHairL: new Spring1D(34, 4.2),
      sideHairR: new Spring1D(36, 4.3),
      ribbonAngle: new Spring1D(24, 3.1),
      ribbonWave: new Spring1D(17, 2.5),
      earL: new Spring1D(72, 5.6),
      earR: new Spring1D(68, 5.5),
      armL: new Spring1D(28, 4.2),
      armR: new Spring1D(28, 4.2),
      catTail: new Spring1D(22, 2.7),
      skirtSway: new Spring1D(26, 3.6),
      jellyEyeX: new Spring1D(95, 5.2),
      jellyEyeY: new Spring1D(95, 5.2),
      headPropBounce: new Spring1D(52, 4.5),
      jumpY: new Spring1D(82, 6.2),
      bustY: new Spring1D(64, 4.4),
      bustX: new Spring1D(56, 4.8),
    };

    this.prevHeadX = 0;
    this.prevHeadY = 0;
    this.prevHeadZ = 0;
    this.prevEyeX = 0;
    this.prevEyeY = 0;
    this.prevBreath = 0;
    this.prevJumpY = 0;
    this.hipWaveBlend = 0;

    this.physicsState = {
      breath: 0,
      backHairMid: 0,
      backHairTip: 0,
      frontHair: 0,
      sideHair: 0,
      sideHairL: 0,
      sideHairR: 0,
      ribbonAngle: 0,
      ribbonWave: 0,
      catEars: 0,
      earL: 0,
      earR: 0,
      armL: 0,
      armR: 0,
      catTail: 0,
      skirtSway: 0,
      jellyEyeX: 0,
      jellyEyeY: 0,
      headPropBounce: 0,
      jumpY: 0,
      bustY: 0,
      bustX: 0,
      hipSway: 0,
      chestCounter: 0,
      hipPhase: 0,
      windPhase: 0,
      tailPhase: 0,
    };

    this.history = [{ presetId: 'idle', params: { ...BASE_PARAMS } }];
    this.historyIndex = 0;
  }

  pushHistory() {
    const snap = { presetId: this.activePresetId, params: { ...this.userParams } };
    this.history = this.history.slice(0, this.historyIndex + 1);
    this.history.push(snap);
    if (this.history.length > 40) this.history.shift();
    else this.historyIndex++;
  }

  canUndo() { return this.historyIndex > 0; }
  canRedo() { return this.historyIndex < this.history.length - 1; }

  undo() {
    if (!this.canUndo()) return null;
    this.historyIndex--;
    const snap = this.history[this.historyIndex];
    this.activePresetId = snap.presetId;
    Object.assign(this.userParams, snap.params);
    return snap;
  }

  redo() {
    if (!this.canRedo()) return null;
    this.historyIndex++;
    const snap = this.history[this.historyIndex];
    this.activePresetId = snap.presetId;
    Object.assign(this.userParams, snap.params);
    return snap;
  }

  applyPreset(presetId, recordHistory = true) {
    const preset = EXPRESSION_PRESETS[presetId];
    if (!preset) return;
    const prevX = this.baseParams.angleX;
    const prevZ = this.baseParams.angleZ;
    this.activePresetId = presetId;
    Object.assign(this.userParams, preset.params);

    const dZ = preset.params.angleZ - prevZ;
    const dX = preset.params.angleX - prevX;
    this.springs.frontHair.impulse(dZ * 0.55);
    this.springs.sideHairL.impulse(dZ * 0.85 - dX * 0.3);
    this.springs.sideHairR.impulse(dZ * 0.85 + dX * 0.3);
    this.springs.backHairMid.impulse(dX * 0.42);
    this.springs.ribbonAngle.impulse(dZ * 0.85);
    this.springs.earL.impulse((preset.params.earDroop - this.baseParams.earDroop) * -18 + 7);
    this.springs.earR.impulse((preset.params.earDroop - this.baseParams.earDroop) * -18 - 5);
    this.springs.armL.impulse((preset.params.armSwing - this.baseParams.armSwing) * 14);
    this.springs.armR.impulse((preset.params.armSwing - this.baseParams.armSwing) * 14);
    this.springs.jellyEyeY.impulse(8.0);
    this.springs.headPropBounce.impulse(-14.0);

    if (recordHistory) this.pushHistory();
  }

  setUserParam(key, value) {
    if (key in this.userParams) {
      this.userParams[key] = value;
      if (typeof value === 'number') this.baseParams[key] = lerp(this.baseParams[key], value, 0.58);
      else this.baseParams[key] = value;
    }
  }

  resetGroup(keys) {
    for (const k of keys) {
      if (k in BASE_PARAMS) this.userParams[k] = BASE_PARAMS[k];
    }
    this.pushHistory();
  }

  resetPhysicsOptions() {
    this.options.naturalBreath = true;
    this.options.autoBlink = true;
    this.options.breezeBoost = false;
    this.options.jellyEye = 1.15;
    this.options.hairElasticity = 1.05;
    this.options.dampingScale = 0.85;
    this.options.clothSkirt = 1.2;
    this.options.accessoryBounce = 1.15;
    this.options.earElasticity = 1.1;
    this.options.bustElasticity = 0.75;
    this.options.breathRate = 1.0;
    this.options.blinkInterval = 3.4;
    this.options.hipWave = false;
    this.options.hipWaveAmp = 1.0;
    this.options.hipWaveSpeed = 1.0;
    this.userParams.wind = BASE_PARAMS.wind;
    for (const s of Object.values(this.springs)) s.reset();
  }

  /* ---------- Direct Character Touch Reactions & One-Click Motions ---------- */

  triggerBoingJump(power = 1.0) {
    // Classic playful anime "縦にびょん" vertical pop + cascading multi-spring inertia!
    this.springs.jumpY.impulse(-420 * power);
    this.springs.bustY.impulse(78 * power * this.options.bustElasticity);
    this.springs.frontHair.impulse(14 * power);
    this.springs.sideHairL.impulse(-22 * power);
    this.springs.sideHairR.impulse(22 * power);
    this.springs.backHairMid.impulse(18 * power);
    this.springs.backHairTip.impulse(28 * power);
    this.springs.skirtSway.impulse((Math.random() > 0.5 ? 1 : -1) * 26 * power);
    this.springs.earL.impulse(22 * power);
    this.springs.earR.impulse(22 * power);
    this.springs.armL.impulse(32 * power);
    this.springs.armR.impulse(32 * power);
    this.springs.catTail.impulse(35 * power);
    this.springs.headPropBounce.impulse(-28 * power);
    this.springs.jellyEyeY.impulse(12 * power);
  }

  triggerHeadpat() {
    this.reaction = { type: 'headpat', timer: 0, duration: 1.65, side: 1 };
    this.springs.jumpY.impulse(125); // Soft happy sink under palm!
    this.springs.earL.impulse(-26);
    this.springs.earR.impulse(-24);
    this.springs.frontHair.impulse(8);
    this.springs.headPropBounce.impulse(18);
    this.springs.catTail.impulse(42);
  }

  triggerCheekPoke(side = 1) {
    this.reaction = { type: 'cheek_poke', timer: 0, duration: 1.5, side };
    this.springs.sideHairL.impulse(-side * 24);
    this.springs.sideHairR.impulse(-side * 24);
    this.springs.earL.impulse(-16);
    this.springs.earR.impulse(-16);
    this.springs.ribbonAngle.impulse(-side * 22);
    this.springs.jellyEyeX.impulse(-side * 10);
  }

  playMotion(motionId) {
    const m = MOTION_LIST.find((x) => x.id === motionId);
    if (!m) {
      this.activeMotion = { id: null, timer: 0, duration: 0, loop: false };
      return false;
    }
    if (m.loop && this.activeMotion.id === motionId) {
      this.activeMotion = { id: null, timer: 0, duration: 0, loop: false };
      return false;
    }
    this.activeMotion = { id: m.id, timer: 0, duration: m.duration, loop: m.loop };
    return true;
  }

  stopMotion() {
    this.activeMotion = { id: null, timer: 0, duration: 0, loop: false };
  }

  setMouseNormalized(nx, ny, active) {
    this.mouse.x = clamp(nx, -1, 1);
    this.mouse.y = clamp(ny, -1, 1);
    this.mouse.active = active;
  }

  updateFaceTracking(data) {
    Object.assign(this.faceTrackParams, data);
  }

  setTTSLipSync(openAmount, active) {
    this.ttsMouthOpen = clamp(openAmount, 0, 1);
    this.ttsActive = !!active;
  }

  triggerBlinkNow() {
    this.blink.phase = 'closing';
    this.blink.progress = 0;
    this.blink.doubleBlinkPending = false;
  }

  _updateBlink(dt) {
    if (!this.options.autoBlink || !this.options.autonomous) {
      this.blink.factor = lerp(this.blink.factor, 1.0, Math.min(1, dt * 14));
      return;
    }

    const b = this.blink;
    const baseInterval = clamp(this.options.blinkInterval, 1.2, 7.0);

    if (b.phase === 'open') {
      b.factor = 1.0;
      b.timer -= dt;
      if (b.timer <= 0) {
        b.phase = 'closing';
        b.progress = 0;
        b.doubleBlinkPending = Math.random() < 0.22;
      }
    } else if (b.phase === 'closing') {
      b.progress += dt / 0.082;
      b.factor = clamp(1.0 - b.progress * b.progress, 0, 1);
      if (b.progress >= 1.0) {
        b.phase = 'closed';
        b.progress = 0;
        b.factor = 0;
      }
    } else if (b.phase === 'closed') {
      b.progress += dt / 0.042;
      b.factor = 0;
      if (b.progress >= 1.0) {
        b.phase = 'opening';
        b.progress = 0;
        this.springs.jellyEyeY.impulse(-4.5 * this.options.jellyEye);
      }
    } else if (b.phase === 'opening') {
      b.progress += dt / 0.12;
      const t = clamp(b.progress, 0, 1);
      b.factor = 1.0 - (1.0 - t) * (1.0 - t);
      if (b.progress >= 1.0) {
        b.factor = 1.0;
        if (b.doubleBlinkPending) {
          b.doubleBlinkPending = false;
          b.phase = 'open';
          b.timer = 0.13;
        } else {
          b.phase = 'open';
          b.timer = baseInterval * (0.68 + Math.random() * 0.65);
        }
      }
    }
  }

  step(rawDt) {
    const dt = Math.min(0.05, Math.max(0.001, rawDt));
    this.time += dt;

    const smoothRate = Math.min(1, dt * 8.5);
    for (const k of Object.keys(this.userParams)) {
      const uv = this.userParams[k];
      if (typeof uv === 'number') this.baseParams[k] = lerp(this.baseParams[k], uv, smoothRate);
      else this.baseParams[k] = uv;
    }

    const targetFt = this.options.faceTracking ? 1.0 : 0.0;
    this.options.faceTrackingBlend = lerp(this.options.faceTrackingBlend, targetFt, Math.min(1, dt * 5.5));
    const ftW = this.options.faceTrackingBlend;

    const breathPhase = this.time * 1.65 * this.options.breathRate;
    const rawBreath = 0.5 + 0.5 * Math.sin(breathPhase - 0.25 * Math.sin(breathPhase));
    const breath = this.options.naturalBreath ? rawBreath : 0;

    this._updateBlink(dt);

    const mouseTargetX = this.mouse.active && this.options.mouseFollow ? this.mouse.x : 0;
    const mouseTargetY = this.mouse.active && this.options.mouseFollow ? this.mouse.y : 0;
    this.mouse.smoothX = lerp(this.mouse.smoothX, mouseTargetX, Math.min(1, dt * 6.5));
    this.mouse.smoothY = lerp(this.mouse.smoothY, mouseTargetY, Math.min(1, dt * 6.5));

    this.saccade.timer -= dt;
    if (this.saccade.timer <= 0) {
      this.saccade.timer = 1.9 + Math.random() * 2.8;
      if (Math.random() < 0.45) {
        this.saccade.targetX = 0;
        this.saccade.targetY = 0;
      } else {
        this.saccade.targetX = (Math.random() - 0.5) * 0.44;
        this.saccade.targetY = (Math.random() - 0.5) * 0.24;
      }
    }
    this.saccade.curX = lerp(this.saccade.curX, this.saccade.targetX, Math.min(1, dt * 4.2));
    this.saccade.curY = lerp(this.saccade.curY, this.saccade.targetY, Math.min(1, dt * 4.2));

    const autoW = this.options.autonomous ? 1.0 : 0.0;
    const sleepySway = this.baseParams.earDroop > 0.7 && this.baseParams.eyeLOpen < 0.45 ? Math.sin(this.time * 0.9) * 3.5 : 0;
    const dizzyWobble = this.baseParams.dizzyEye * Math.sin(this.time * 6.2) * 3.8;
    const cryTremble = this.baseParams.tearLevel * Math.sin(this.time * 16.0) * 0.85;

    // 1. Evaluate Interactive Touch Reaction Overlays (Headpat & Cheek Poke)
    let reactAngleX = 0, reactAngleY = 0, reactAngleZ = 0;
    let reactBlush = 0, reactCheekPuff = 0, reactEarDroop = 0;
    let reactEyeCloseW = 0, reactEyeSmile = 0, reactMouthStyle = null, reactMouthOpen = 0;
    if (this.reaction.type) {
      this.reaction.timer += dt;
      const p = this.reaction.timer / Math.max(0.1, this.reaction.duration);
      if (p >= 1.0) {
        this.reaction.type = null;
      } else {
        // Smooth attack (0..0.18) -> hold -> soft decay (0.68..1.0)
        const env = p < 0.18 ? p / 0.18 : p > 0.68 ? (1.0 - p) / 0.32 : 1.0;
        const smoothEnv = env * env * (3 - 2 * env);
        if (this.reaction.type === 'headpat') {
          reactAngleY = -7.5 * smoothEnv;
          reactAngleZ = Math.sin(this.reaction.timer * 7.5) * 5.2 * smoothEnv;
          reactEyeCloseW = smoothEnv;
          reactEyeSmile = smoothEnv;
          reactBlush = 0.55 * smoothEnv;
          reactEarDroop = 0.36 * smoothEnv;
          reactMouthOpen = 0.24 * smoothEnv;
        } else if (this.reaction.type === 'cheek_poke') {
          const s = this.reaction.side;
          reactAngleX = -s * 14.0 * smoothEnv;
          reactAngleZ = s * 9.5 * smoothEnv;
          reactCheekPuff = 0.95 * smoothEnv;
          reactBlush = 0.68 * smoothEnv;
          reactEarDroop = 0.62 * smoothEnv;
          if (smoothEnv > 0.35) reactMouthStyle = 'pout';
        }
      }
    }

    // 2. Evaluate One-Click Animated Motions (nod | tilt | wave | sway | yawn)
    let motX = 0, motY = 0, motZ = 0, motBodyZ = 0, motArm = 0, motEyeClose = 0, motMouthOpen = 0, motEarDroop = 0, motHipBoost = 0;
    let motMouthStyle = null;
    if (this.activeMotion.id) {
      this.activeMotion.timer += dt;
      const mt = this.activeMotion.timer;
      if (!this.activeMotion.loop && mt >= this.activeMotion.duration) {
        this.activeMotion.id = null;
      } else {
        const mid = this.activeMotion.id;
        const env = this.activeMotion.loop
          ? Math.min(1, mt / 0.4)
          : mt < 0.22
          ? mt / 0.22
          : mt > this.activeMotion.duration - 0.38
          ? Math.max(0, (this.activeMotion.duration - mt) / 0.38)
          : 1.0;

        if (mid === 'nod') {
          motY = -16.0 * Math.sin(mt * 5.8) * env;
          motArm = 0.42 * env;
          motMouthOpen = 0.28 * env;
        } else if (mid === 'tilt') {
          motZ = 19.0 * Math.sin(mt * 2.4) * env;
          motX = -10.0 * Math.sin(mt * 2.4) * env;
          motEarDroop = -0.32 * env;
          motArm = 0.35 * env;
        } else if (mid === 'wave') {
          motArm = (0.65 + 0.32 * Math.sin(mt * 8.5)) * env;
          motBodyZ = 4.5 * Math.sin(mt * 4.25) * env;
          motZ = -6.0 * Math.sin(mt * 4.25) * env;
          motMouthOpen = 0.42 * env;
        } else if (mid === 'sway') {
          motHipBoost = env;
          motZ = Math.sin(mt * 3.1) * 7.5 * env;
          motX = Math.cos(mt * 1.55) * 9.0 * env;
          motArm = (0.28 + 0.34 * Math.sin(mt * 3.1)) * env;
        } else if (mid === 'yawn') {
          const peak = Math.sin(clamp(mt / this.activeMotion.duration, 0, 1) * Math.PI);
          motY = 12.0 * peak;
          motZ = 8.0 * peak;
          motEyeClose = 0.82 * peak;
          motMouthOpen = 0.78 * peak;
          motEarDroop = 0.85 * peak;
          if (peak > 0.25) motMouthStyle = 'o';
        }
      }
    }

    // 3. S-Curve Vertical Spine Hip Wave ("腰くねくね")
    const hipWaveActive = this.options.hipWave || motHipBoost > 0.01;
    this.hipWaveBlend = lerp(this.hipWaveBlend, hipWaveActive ? 1.0 : 0.0, Math.min(1, dt * 4.5));
    const hipSpeed = 2.85 * this.options.hipWaveSpeed;
    this.physicsState.hipPhase += dt * hipSpeed;
    const hipAmp = this.options.hipWaveAmp * this.hipWaveBlend * (motHipBoost > 0.01 ? Math.max(1.0, motHipBoost) : 1.0);
    const hipSway = Math.sin(this.physicsState.hipPhase) * 26.0 * hipAmp;
    const chestCounter = Math.sin(this.physicsState.hipPhase - 0.85) * 14.0 * hipAmp;
    const hipBodyZ = Math.sin(this.physicsState.hipPhase - 0.35) * 5.2 * hipAmp;
    const hipHeadZ = -Math.sin(this.physicsState.hipPhase - 0.55) * 4.2 * hipAmp;

    const idleHeadX = autoW * (Math.sin(this.time * 0.58) * 3.2 + Math.sin(this.time * 1.13) * 1.1) + dizzyWobble;
    const idleHeadY = autoW * (Math.sin(this.time * 0.82 + 0.8) * 2.1 + (breath - 0.5) * 2.4) + cryTremble;
    const idleHeadZ = autoW * (Math.sin(this.time * 0.46 + 0.5) * 2.3) + sleepySway + dizzyWobble * 0.6;
    const idleBodyZ = autoW * (Math.sin(this.time * 0.46 - 0.4) * 1.5) + sleepySway * 0.35;

    const mouseHeadX = autoW * (this.options.mouseFollow ? this.mouse.smoothX * 12.5 : 0);
    const mouseHeadY = autoW * (this.options.mouseFollow ? -this.mouse.smoothY * 8.0 : 0);
    const mouseHeadZ = autoW * (this.options.mouseFollow ? this.mouse.smoothX * 4.0 : 0);
    const mouseEyeX = autoW * (this.options.mouseFollow && this.mouse.active ? this.mouse.smoothX * 0.88 : this.saccade.curX);
    const mouseEyeY = autoW * (this.options.mouseFollow && this.mouse.active ? this.mouse.smoothY * 0.68 : this.saccade.curY);

    const autoAngleX = clamp(this.baseParams.angleX + idleHeadX + mouseHeadX + reactAngleX + motX, -32, 32);
    const autoAngleY = clamp(this.baseParams.angleY + idleHeadY + mouseHeadY + reactAngleY + motY, -30, 30);
    const autoAngleZ = clamp(this.baseParams.angleZ + idleHeadZ + mouseHeadZ + reactAngleZ + motZ + hipHeadZ, -30, 30);
    const autoBodyZ = clamp(this.baseParams.bodyZ + idleBodyZ + this.mouse.smoothX * 1.6 * autoW + motBodyZ + hipBodyZ, -15, 15);
    const eyeCloseMul = (1.0 - reactEyeCloseW) * (1.0 - motEyeClose);
    const autoEyeL = clamp(this.baseParams.eyeLOpen * this.blink.factor * eyeCloseMul, 0, 1);
    const autoEyeR = clamp(this.baseParams.eyeROpen * this.blink.factor * eyeCloseMul, 0, 1);
    const autoEyeBallX = clamp(this.baseParams.eyeBallX + mouseEyeX, -1, 1);
    const autoEyeBallY = clamp(this.baseParams.eyeBallY + mouseEyeY, -1, 1);
    const autoBrowY = clamp(this.baseParams.browY + (breath - 0.5) * 0.06, -1, 1);

    const ft = this.faceTrackParams;
    const facePoseW = ft.hasFace ? ftW : 0;

    this.liveParams.angleX = lerp(autoAngleX, clamp(ft.angleX + this.baseParams.angleX * 0.25, -32, 32), facePoseW);
    this.liveParams.angleY = lerp(autoAngleY, clamp(ft.angleY + this.baseParams.angleY * 0.25, -30, 30), facePoseW);
    this.liveParams.angleZ = lerp(autoAngleZ, clamp(ft.angleZ + this.baseParams.angleZ * 0.25, -30, 30), facePoseW);
    this.liveParams.bodyZ = lerp(autoBodyZ, clamp(ft.angleX * 0.22 + ft.angleZ * 0.25, -15, 15), facePoseW);
    this.liveParams.armSwing = clamp(this.baseParams.armSwing + motArm, -1, 1);
    this.liveParams.eyeLOpen = lerp(autoEyeL, clamp(ft.eyeLOpen, 0, 1), facePoseW);
    this.liveParams.eyeROpen = lerp(autoEyeR, clamp(ft.eyeROpen, 0, 1), facePoseW);
    this.liveParams.eyeLSmile = clamp(Math.max(this.baseParams.eyeLSmile, reactEyeSmile), 0, 1);
    this.liveParams.eyeRSmile = clamp(Math.max(this.baseParams.eyeRSmile, reactEyeSmile), 0, 1);
    this.liveParams.eyeBallX = lerp(autoEyeBallX, clamp(ft.eyeBallX, -1, 1), facePoseW);
    this.liveParams.eyeBallY = lerp(autoEyeBallY, clamp(ft.eyeBallY, -1, 1), facePoseW);
    this.liveParams.starryEye = clamp(this.baseParams.starryEye, 0, 1);
    this.liveParams.heartEye = clamp(this.baseParams.heartEye, 0, 1);
    this.liveParams.dizzyEye = clamp(this.baseParams.dizzyEye, 0, 1);
    this.liveParams.tearLevel = clamp(this.baseParams.tearLevel, 0, 1);
    this.liveParams.browY = lerp(autoBrowY, clamp(ft.browY + this.baseParams.browY * 0.3, -1, 1), facePoseW);
    this.liveParams.browAngle = lerp(this.baseParams.browAngle, clamp(ft.browAngle + this.baseParams.browAngle * 0.3, -1, 1), facePoseW);
    this.liveParams.browCurve = clamp(this.baseParams.browCurve, -1, 1);

    const micAndSliderMouth = lerp(this.baseParams.mouthOpen, Math.max(ft.mouthOpen, this.baseParams.mouthOpen), ftW);
    this.liveParams.mouthOpen = clamp(
      Math.max(this.ttsActive ? this.ttsMouthOpen : 0, micAndSliderMouth, reactMouthOpen, motMouthOpen),
      0,
      1
    );
    this.liveParams.mouthForm = lerp(this.baseParams.mouthForm, clamp(ft.mouthForm, -1, 1), facePoseW);
    this.liveParams.mouthStyle = this.ttsActive
      ? 'normal'
      : reactMouthStyle || motMouthStyle || this.baseParams.mouthStyle;
    this.liveParams.cheekPuff = lerp(
      clamp(Math.max(this.baseParams.cheekPuff, reactCheekPuff), 0, 1),
      Math.max(this.baseParams.cheekPuff, ft.cheekPuff || 0),
      facePoseW
    );
    this.liveParams.blush = clamp(Math.max(this.baseParams.blush, reactBlush), 0, 1);
    this.liveParams.earDroop = clamp(this.baseParams.earDroop + reactEarDroop + motEarDroop, -0.7, 1.0);
    this.liveParams.tailSpeed = clamp(this.baseParams.tailSpeed, 0.2, 3.0);
    this.liveParams.wind = clamp(this.options.breezeBoost ? Math.max(this.baseParams.wind, 0.88) : this.baseParams.wind, 0, 1);
    this.liveParams.breath = breath;

    // Coupled 2nd-Order Spring Pendulums
    const headVelX = (this.liveParams.angleX - this.prevHeadX) / dt;
    const headVelY = (this.liveParams.angleY - this.prevHeadY) / dt;
    const headVelZ = (this.liveParams.angleZ - this.prevHeadZ) / dt;
    const eyeVelX = (this.liveParams.eyeBallX - this.prevEyeX) / dt;
    const eyeVelY = (this.liveParams.eyeBallY - this.prevEyeY) / dt;

    this.prevHeadX = this.liveParams.angleX;
    this.prevHeadY = this.liveParams.angleY;
    this.prevHeadZ = this.liveParams.angleZ;
    this.prevEyeX = this.liveParams.eyeBallX;
    this.prevEyeY = this.liveParams.eyeBallY;

    const damp = this.options.dampingScale;
    const hairEl = this.options.hairElasticity;
    const accEl = this.options.accessoryBounce;
    const clothEl = this.options.clothSkirt;
    const earEl = this.options.earElasticity;
    const jellyEl = this.options.jellyEye;

    const windAmt = this.liveParams.wind;
    const gust =
      windAmt *
      (0.68 +
        0.38 * Math.sin(this.time * 1.95) +
        0.24 * Math.sin(this.time * 3.5 + 1.1) +
        0.15 * Math.sin(this.time * 5.8 + 2.3));

    const backMidTgt = (-this.liveParams.angleZ * 0.52 - this.liveParams.angleX * 0.26 - headVelX * 0.042 - headVelZ * 0.075 + gust * 20) * hairEl;
    const backMid = this.springs.backHairMid.step(backMidTgt, dt, 1.0, damp);
    const backTipTgt = (backMid * 1.25 + gust * 18 + Math.sin(this.time * 2.2) * (2.5 + windAmt * 9)) * hairEl;
    const backTip = this.springs.backHairTip.step(backTipTgt, dt, 1.0, damp);

    const frontTgt = (-this.liveParams.angleZ * 0.32 - headVelX * 0.032 - headVelZ * 0.05 + gust * 12) * hairEl;
    const sideLTgt = (-this.liveParams.angleZ * 0.62 - headVelX * 0.06 - headVelZ * 0.08 + gust * 20 + Math.sin(this.time * 2.4) * 2.5) * hairEl;
    const sideRTgt = (-this.liveParams.angleZ * 0.62 - headVelX * 0.055 - headVelZ * 0.08 + gust * 22 + Math.sin(this.time * 2.4 + 0.8) * 2.5) * hairEl;

    const ribTgt = (-this.liveParams.angleZ * 0.88 - headVelZ * 0.14 - headVelX * 0.06 + gust * 28 + Math.sin(this.time * 2.4) * (2.0 + windAmt * 6)) * accEl;
    const ribWaveTgt = (gust * 24 - headVelZ * 0.1 + Math.sin(this.time * 3.2 + 0.7) * (2.0 + windAmt * 9)) * accEl;

    // Independent Left & Right Cat Ear radar twitch + expressive droop!
    const twitchL = Math.sin(this.time * 1.35) > 0.965 ? Math.sin(this.time * 24) * 5.2 : 0;
    const twitchR = Math.sin(this.time * 1.35 + 2.4) > 0.965 ? Math.sin(this.time * 22) * 5.2 : 0;
    const earBase = (breath - 0.5) * 3.0 - headVelY * 0.035;
    const earL = this.springs.earL.step((earBase + twitchL - this.liveParams.angleZ * 0.18) * earEl, dt, 1.0, damp);
    const earR = this.springs.earR.step((earBase + twitchR + this.liveParams.angleZ * 0.18) * earEl, dt, 1.0, damp);

    // Independent Left & Right Arm Swing (balanced symmetric arm pose + gentle body sway!)
    const armBreath = (breath - 0.5) * 3.8 + Math.sin(this.time * 0.95) * 1.8 * autoW;
    const armLTgt = (this.liveParams.armSwing * 13.5 + armBreath - this.liveParams.bodyZ * 0.28) * clothEl;
    const armRTgt = (this.liveParams.armSwing * 13.5 + armBreath + this.liveParams.bodyZ * 0.28) * clothEl;

    // Independent Expressive Cat Tail wagging!
    this.physicsState.tailPhase += dt * (2.35 * this.liveParams.tailSpeed);
    const tailWagTgt =
      (Math.sin(this.physicsState.tailPhase) * (18 + this.liveParams.tailSpeed * 11) - this.liveParams.bodyZ * 1.4 + gust * 14) *
      accEl;

    // Independent Pleated Skirt cloth wave (coupled with Hip Wave!)
    const skirtTgt = (-this.liveParams.bodyZ * 2.0 + hipSway * 0.72 - headVelX * 0.035 + gust * 22 + Math.sin(this.time * 1.85) * 3.5) * clothEl;

    // Vertical Boing Jump spring + Independent Soft-Body Bust Bounce (coupled with breath, jump & hip wave!)
    const jumpY = clamp(this.springs.jumpY.step(0, dt, 1.0, damp), -72, 42);
    const jumpVel = (jumpY - this.prevJumpY) / dt;
    const breathVel = (breath - this.prevBreath) / dt;
    this.prevJumpY = jumpY;
    this.prevBreath = breath;

    const bustEl = this.options.bustElasticity;
    const bustYTgt = clamp((-jumpVel * 0.055 - breathVel * 5.2 + Math.abs(hipSway) * 0.14) * bustEl, -14, 14);
    const bustXTgt = clamp((hipSway * 0.24 - chestCounter * 0.18 - this.liveParams.bodyZ * 0.35) * bustEl, -10, 10);
    const bustY = this.springs.bustY.step(bustYTgt, dt, 1.0, damp * 0.86);
    const bustX = this.springs.bustX.step(bustXTgt, dt, 1.0, damp * 0.88);

    const jellyXTgt = clamp((-eyeVelX * 0.35 - headVelX * 0.015) * jellyEl, -6, 6);
    const jellyYTgt = clamp((-eyeVelY * 0.35 - headVelY * 0.015 + (breath - 0.5) * 0.6) * jellyEl, -6, 6);
    const propBounceTgt = ((breath - 0.5) * 5.0 - headVelY * 0.05 - jumpVel * 0.025) * accEl;

    this.physicsState.breath = breath;
    this.physicsState.backHairMid = backMid;
    this.physicsState.backHairTip = backTip;
    this.physicsState.frontHair = this.springs.frontHair.step(frontTgt, dt, 1.0, damp);
    this.physicsState.sideHairL = this.springs.sideHairL.step(sideLTgt, dt, 1.0, damp);
    this.physicsState.sideHairR = this.springs.sideHairR.step(sideRTgt, dt, 1.0, damp);
    this.physicsState.sideHair = (this.physicsState.sideHairL + this.physicsState.sideHairR) * 0.5;
    this.physicsState.ribbonAngle = this.springs.ribbonAngle.step(ribTgt, dt, 1.0, damp);
    this.physicsState.ribbonWave = this.springs.ribbonWave.step(ribWaveTgt, dt, 1.0, damp);
    this.physicsState.earL = earL;
    this.physicsState.earR = earR;
    this.physicsState.catEars = (earL + earR) * 0.5;
    this.physicsState.armL = this.springs.armL.step(armLTgt, dt, 1.0, damp);
    this.physicsState.armR = this.springs.armR.step(armRTgt, dt, 1.0, damp);
    this.physicsState.catTail = this.springs.catTail.step(tailWagTgt + hipSway * 0.35, dt, 1.0, damp);
    this.physicsState.skirtSway = this.springs.skirtSway.step(skirtTgt, dt, 1.0, damp);
    this.physicsState.jellyEyeX = this.springs.jellyEyeX.step(jellyXTgt, dt, 1.0, damp * 0.72);
    this.physicsState.jellyEyeY = this.springs.jellyEyeY.step(jellyYTgt, dt, 1.0, damp * 0.72);
    this.physicsState.headPropBounce = this.springs.headPropBounce.step(propBounceTgt, dt, 1.0, damp);
    this.physicsState.jumpY = jumpY;
    this.physicsState.bustY = bustY;
    this.physicsState.bustX = bustX;
    this.physicsState.hipSway = hipSway;
    this.physicsState.chestCounter = chestCounter;
    this.physicsState.windPhase = this.time * (2.2 + windAmt * 3.4);

    return {
      params: this.liveParams,
      physics: this.physicsState,
    };
  }
}
