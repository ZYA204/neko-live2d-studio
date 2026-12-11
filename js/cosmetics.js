/**
 * cosmetics.js
 * Painterly Anime-Style Character Cosmetics, Headtops, Stocking Styles, and Mood Props
 * crafted with delicate colored lineart (#6a7496), soft cel+airbrush gradients, and zero-clipping anchors
 * tailored to our silver-haired blue-sailor catgirl.
 */

export const STOCKING_STYLES = [
  { id: 'original', shaderId: 0, name: '原版白蓝袜', desc: '清新学院白蓝过膝袜' },
  { id: 'black_sheer', shaderId: 1, name: '暗夜透肉黑丝', desc: '半透明哑光黑丝+柔光光泽' },
  { id: 'white_sheer', shaderId: 2, name: '梦幻透肉白丝', desc: '柔雾珍珠白丝+蕾丝袜口' },
  { id: 'blue_stripe', shaderId: 3, name: '蓝白条纹猫袜', desc: '元气海风条纹过膝袜' },
  { id: 'fishnet', shaderId: 4, name: '蕾丝渔网黑丝', desc: '3D曲面菱格网纹+黑色过膝袜' },
  { id: 'starry', shaderId: 5, name: '渐变星空袜', desc: '蓝紫渐变+闪烁星尘' },
  { id: 'asym', shaderId: 6, name: '甜酷不对称袜', desc: '左透肉黑丝 · 右条纹白袜' },
];

export const HEADTOP_STYLES = [
  { id: 'none', name: '原版银发猫耳', icon: '✦' },
  { id: 'ahoge', name: '超弹大呆毛', icon: '〰' },
  { id: 'twin_buns', name: '双丸子猫娘包', icon: '⋈' },
  { id: 'head_cat', name: '头顶打盹小肥猫', icon: 'ฅ' },
  { id: 'devil_halo', name: '恶魔角+天使环', icon: '✧' },
  { id: 'cyber_ears', name: '赛博霓虹耳机', icon: '☊' },
  { id: 'mini_hat', name: '蓝丝绒小礼帽', icon: '🎩' },
];

export const MOOD_PROPS = [
  { id: 'glasses', name: '蓝框半框眼镜', icon: '👓', defaultOn: false },
  { id: 'cheek_sticker', name: '星光创可贴', icon: '✦', defaultOn: false },
  { id: 'boba_tea', name: '猫耳波霸奶茶', icon: '🧋', defaultOn: false },
  { id: 'mood_bubble', name: '动态情绪气泡', icon: '💭', defaultOn: false },
  { id: 'floating_hearts', name: '漂浮像素爱心', icon: '♡', defaultOn: false },
  { id: 'work_halo', name: '摸鱼电量徽章', icon: '⚡', defaultOn: false },
];

const MOOD_TEXT_BY_PRESET = {
  idle: { badge: '♪', text: '待机摸鱼中...', accent: '#60a5fa' },
  smile: { badge: '✿', text: '今天心情超好~', accent: '#60a5fa' },
  wink: { badge: '★', text: '被我电到了吗？', accent: '#38bdf8' },
  starry: { badge: '✦', text: '哇！发现宝藏！', accent: '#f59e0b' },
  shy_puff: { badge: '♡', text: '哼！别一直盯我看', accent: '#f472b6' },
  heart: { badge: '♥', text: '心动警告 +999', accent: '#fb7185' },
  cry: { badge: '💧', text: '呜呜 委屈巴巴...', accent: '#818cf8' },
  smug: { badge: '✦', text: '哼哼 计划通！', accent: '#8b5cf6' },
  sleepy: { badge: '💤', text: '电量 5% 困困...', accent: '#64748b' },
  dizzy: { badge: '@', text: 'CPU 过载冒烟中', accent: '#ec4899' },
};

// Shared soft anime colored lineart palette matching the silver-hair / pastel-blue illustration
const LINE_HAIR = 'rgba(108, 116, 152, 0.82)';
const LINE_BLUE = 'rgba(84, 114, 178, 0.85)';

/**
 * Draw selected Headtop / Hairstyle accessory in 2048x2048 head-rig coordinates.
 * Rendered inside headtopRegion (x: 640..1408, y: 0..520) with delicate painterly anime shading.
 */
export function drawHeadtopCosmetic(ctx, styleId, time, bouncePx, windSway, earDroop) {
  if (!styleId || styleId === 'none') return;

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (styleId === 'ahoge') {
    // Painterly multi-strand silver anime ahoge curl — compact so it NEVER clips half/face top edge!
    const cx = 1024;
    const cy = 176;
    const sway = windSway * 1.45 + Math.sin(time * 3.1) * 6.5;
    const bob = bouncePx * 0.9;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(sway * 0.0075);

    // Soft silver root blend shadow
    const rootGlow = ctx.createRadialGradient(0, -4, 4, 0, -4, 28);
    rootGlow.addColorStop(0, 'rgba(176, 186, 218, 0.45)');
    rootGlow.addColorStop(1, 'rgba(176, 186, 218, 0.0)');
    ctx.fillStyle = rootGlow;
    ctx.beginPath();
    ctx.arc(0, -4, 28, 0, Math.PI * 2);
    ctx.fill();

    // Main pearl-silver tapered curl (height ~92px)
    const grad = ctx.createLinearGradient(-12, 4, 34, -96);
    grad.addColorStop(0, '#cfd6ec');
    grad.addColorStop(0.35, '#eef2ff');
    grad.addColorStop(0.75, '#ffffff');
    grad.addColorStop(1, '#dde5fb');

    ctx.fillStyle = grad;
    ctx.strokeStyle = LINE_HAIR;
    ctx.lineWidth = 2.4;

    ctx.beginPath();
    ctx.moveTo(-8, 6);
    ctx.bezierCurveTo(-40, -44 - bob * 0.6, -12 + sway * 0.35, -104 - bob, 36 + sway * 0.55, -94 - bob);
    ctx.bezierCurveTo(68 + sway * 0.65, -86 - bob, 72 + sway * 0.48, -48 - bob * 0.7, 38 + sway * 0.32, -48 - bob * 0.7);
    ctx.bezierCurveTo(48 + sway * 0.3, -62 - bob * 0.8, 40 + sway * 0.25, -76 - bob * 0.9, 18 + sway * 0.18, -72 - bob * 0.9);
    ctx.bezierCurveTo(-2, -66 - bob * 0.7, -8, -28 - bob * 0.4, 11, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Secondary delicate wisp strand
    ctx.beginPath();
    ctx.moveTo(-4, 4);
    ctx.bezierCurveTo(-28, -32 - bob * 0.4, -34 + sway * 0.25, -62 - bob * 0.6, -16 + sway * 0.3, -70 - bob * 0.7);
    ctx.bezierCurveTo(-20 + sway * 0.2, -48 - bob * 0.5, -10, -24, 4, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Painterly glossy hair highlight ribbon
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-5, -24);
    ctx.quadraticCurveTo(2 + sway * 0.25, -78 - bob * 0.85, 34 + sway * 0.45, -80 - bob * 0.85);
    ctx.stroke();

    ctx.restore();
  } else if (styleId === 'twin_buns') {
    // Clearly visible twin silver anime odango buns positioned gracefully OUTSIDE her cat ears!
    const buns = [
      { x: 758, y: 186, side: -1 },
      { x: 1290, y: 184, side: 1 },
    ];
    for (const b of buns) {
      ctx.save();
      ctx.translate(b.x, b.y + bouncePx * 0.6);
      ctx.rotate(b.side * (0.24 + earDroop * 0.16) + windSway * 0.0025);

      // Soft ambient drop shadow behind bun
      ctx.fillStyle = 'rgba(78, 90, 134, 0.20)';
      ctx.beginPath();
      ctx.ellipse(-b.side * 8, 12, 54, 48, 0, 0, Math.PI * 2);
      ctx.fill();

      // Trailing translucent sky-blue silk ribbon tails fluttering visibly behind bun
      const tailWave = Math.sin(time * 2.9 + b.side) * 7 + windSway * 0.42;
      const ribGrad = ctx.createLinearGradient(0, 28, b.side * 30, 148);
      ribGrad.addColorStop(0, '#9fc4fc');
      ribGrad.addColorStop(0.55, '#c6defe');
      ribGrad.addColorStop(1, '#8fb8fa');
      ctx.fillStyle = ribGrad;
      ctx.strokeStyle = LINE_BLUE;
      ctx.lineWidth = 2.1;

      ctx.beginPath();
      ctx.moveTo(b.side * 6, 36);
      ctx.quadraticCurveTo(b.side * 30 + tailWave, 92, b.side * 22 + tailWave * 1.4, 152);
      ctx.lineTo(b.side * 6 + tailWave * 1.2, 140);
      ctx.quadraticCurveTo(b.side * 14 + tailWave * 0.6, 88, -b.side * 6, 40);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Secondary shorter ribbon streamer
      ctx.beginPath();
      ctx.moveTo(b.side * 16, 32);
      ctx.quadraticCurveTo(b.side * 52 + tailWave * 0.9, 76, b.side * 46 + tailWave * 1.3, 122);
      ctx.lineTo(b.side * 34 + tailWave * 1.1, 114);
      ctx.quadraticCurveTo(b.side * 38 + tailWave * 0.6, 74, b.side * 8, 36);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Painterly silver hair bun sphere with cool lavender base shadow
      const bunGrad = ctx.createRadialGradient(-14 * b.side, -20, 6, 0, 4, 62);
      bunGrad.addColorStop(0, '#ffffff');
      bunGrad.addColorStop(0.42, '#f2f5ff');
      bunGrad.addColorStop(0.78, '#d4dcf2');
      bunGrad.addColorStop(1, '#aeb9dc');

      ctx.fillStyle = bunGrad;
      ctx.strokeStyle = LINE_HAIR;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, 52, 48, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Soft hair-strand gloss halo & delicate silver swirl creases
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.arc(0, 0, 34, Math.PI * 1.18, Math.PI * 1.72);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(132, 144, 186, 0.45)';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.arc(0, 4, 34, -0.5, Math.PI * 1.05);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-4 * b.side, -4, 19, 0.15, Math.PI * 1.35);
      ctx.stroke();

      // Delicate pastel blue silk bow wrapping the bun base
      const bowGrad = ctx.createLinearGradient(-32, 24, 32, 44);
      bowGrad.addColorStop(0, '#b9d6ff');
      bowGrad.addColorStop(0.5, '#93befd');
      bowGrad.addColorStop(1, '#7eaef9');
      ctx.fillStyle = bowGrad;
      ctx.strokeStyle = LINE_BLUE;
      ctx.lineWidth = 2.0;

      // Left & right bow loops
      ctx.beginPath();
      ctx.ellipse(-b.side * 16, 36, 22, 12, b.side * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(b.side * 22, 34, 22, 12, -b.side * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Center silk knot + tiny pearl bead
      ctx.fillStyle = '#89b7fb';
      ctx.beginPath();
      ctx.arc(b.side * 3, 35, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(b.side * 2, 33.5, 3.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  } else if (styleId === 'head_cat') {
    // Soft watercolor-shaded sleeping white kitten nestled delicately on her crown (zero top crop!)
    const breathCat = Math.sin(time * 2.3) * 0.03;
    ctx.save();
    ctx.translate(1024, 152 + bouncePx * 0.65);
    ctx.rotate(windSway * 0.0018);
    ctx.scale(0.82 * (1.0 + breathCat), 0.82 * (1.0 - breathCat * 0.75));

    // Soft ambient occlusion shadow under belly
    const ao = ctx.createRadialGradient(0, 26, 10, 0, 26, 74);
    ao.addColorStop(0, 'rgba(92, 104, 146, 0.28)');
    ao.addColorStop(1, 'rgba(92, 104, 146, 0.0)');
    ctx.fillStyle = ao;
    ctx.beginPath();
    ctx.ellipse(0, 26, 74, 18, 0, 0, Math.PI * 2);
    ctx.fill();

    // Soft curled kitten tail wagging gently
    const kTail = Math.sin(time * 3.2) * 6;
    ctx.strokeStyle = LINE_HAIR;
    ctx.lineWidth = 15.5;
    ctx.beginPath();
    ctx.moveTo(52, 12);
    ctx.quadraticCurveTo(92, 8 + kTail, 84, -20 + kTail);
    ctx.stroke();
    ctx.strokeStyle = '#f8faff';
    ctx.lineWidth = 11.5;
    ctx.stroke();

    // Plush kitten loaf body with soft pastel rim light
    const bodyGrad = ctx.createRadialGradient(-18, -22, 10, 0, 2, 78);
    bodyGrad.addColorStop(0, '#ffffff');
    bodyGrad.addColorStop(0.68, '#f5f8ff');
    bodyGrad.addColorStop(1, '#d6e1f6');
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = LINE_HAIR;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(0, -4, 70, 44, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Kitten ears matching her pink inner fur palette
    const drawMiniEar = (ex, ey, rot) => {
      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(rot);
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = LINE_HAIR;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-16, 10);
      ctx.quadraticCurveTo(-8, -14, 0, -22);
      ctx.quadraticCurveTo(8, -14, 16, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      const earPink = ctx.createLinearGradient(0, -14, 0, 8);
      earPink.addColorStop(0, '#ffcbd8');
      earPink.addColorStop(1, '#ffe8ef');
      ctx.fillStyle = earPink;
      ctx.beginPath();
      ctx.moveTo(-8, 6);
      ctx.lineTo(0, -11);
      ctx.lineTo(8, 6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };
    drawMiniEar(-36, -38, -0.3);
    drawMiniEar(32, -39, 0.26);

    // Matching delicate pastel blue bow
    ctx.fillStyle = '#9bc4fd';
    ctx.strokeStyle = LINE_BLUE;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.ellipse(-20, -41, 11, 6.5, -0.26, 0, Math.PI * 2);
    ctx.ellipse(-3, -43, 11, 6.5, 0.26, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-11.5, -42, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Soft closed ^ ^ eyes, rosy airbrush cheeks, and delicate w mouth
    ctx.strokeStyle = '#5e556c';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(-20, -5, 8.5, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(19, -5, 8.5, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();

    const cheekGradL = ctx.createRadialGradient(-34, 4, 1, -34, 4, 12);
    cheekGradL.addColorStop(0, 'rgba(255, 152, 178, 0.58)');
    cheekGradL.addColorStop(1, 'rgba(255, 152, 178, 0.0)');
    ctx.fillStyle = cheekGradL;
    ctx.beginPath();
    ctx.arc(-34, 4, 12, 0, Math.PI * 2);
    ctx.fill();

    const cheekGradR = ctx.createRadialGradient(33, 4, 1, 33, 4, 12);
    cheekGradR.addColorStop(0, 'rgba(255, 152, 178, 0.58)');
    cheekGradR.addColorStop(1, 'rgba(255, 152, 178, 0.0)');
    ctx.fillStyle = cheekGradR;
    ctx.beginPath();
    ctx.arc(33, 4, 12, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#6c5a72';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-8, 4);
    ctx.quadraticCurveTo(-4, 10, 0, 5);
    ctx.quadraticCurveTo(4, 10, 8, 4);
    ctx.stroke();

    // Compact soft Zzz drifting neatly beside kitten (never hits top frame!)
    const zFloat = (time * 14) % 24;
    ctx.font = '600 18px "Segoe UI", sans-serif';
    ctx.fillStyle = `rgba(125, 182, 255, ${(1.0 - zFloat / 26) * 0.88})`;
    ctx.fillText('z', 64 + zFloat * 0.35, -24 - zFloat * 0.7);
    ctx.font = '600 13px "Segoe UI", sans-serif';
    ctx.fillText('z', 78 + zFloat * 0.45, -36 - zFloat * 0.6);

    ctx.restore();
  } else if (styleId === 'devil_halo') {
    // Translucent crystalline lavender-blue mini devil horns + lowered soft luminous halo (zero top crop!)
    const bob = Math.sin(time * 2.5) * 5.5 + bouncePx * 0.6;

    // Luminous ice-blue halo sitting cleanly at y = 104 (plenty of headroom in half & face views!)
    ctx.save();
    ctx.translate(1024, 104 + bob);
    ctx.rotate(Math.sin(time * 1.6) * 0.04 + windSway * 0.0018);

    // Outer translucent glow ring
    ctx.shadowColor = 'rgba(125, 196, 255, 0.85)';
    ctx.shadowBlur = 18;
    ctx.strokeStyle = 'rgba(147, 206, 255, 0.85)';
    ctx.lineWidth = 7.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, 82, 16, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Inner porcelain white luminous core
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 82, 16, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Tiny halo star sparkles
    ctx.fillStyle = '#ffffff';
    for (const [sx, sy, sr] of [[-78, -2, 3.5], [76, 3, 3.0], [18, -15, 2.5]]) {
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Sleek, graceful crystalline anime mini horns nestled cleanly between bangs & cat ears
    const horns = [
      { x: 958, y: 178, s: -1 },
      { x: 1090, y: 178, s: 1 },
    ];
    for (const h of horns) {
      ctx.save();
      ctx.translate(h.x, h.y);
      ctx.scale(h.s, 1);

      // Soft root contact shadow on silver hair
      ctx.fillStyle = 'rgba(67, 56, 138, 0.22)';
      ctx.beginPath();
      ctx.ellipse(0, 7, 15, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      const hGrad = ctx.createLinearGradient(-4, 10, 22, -48);
      hGrad.addColorStop(0, '#5b5ea8');
      hGrad.addColorStop(0.45, '#8994e8');
      hGrad.addColorStop(0.82, '#c8d2ff');
      hGrad.addColorStop(1, '#eef2ff');

      ctx.fillStyle = hGrad;
      ctx.strokeStyle = 'rgba(72, 74, 138, 0.85)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-11, 8);
      ctx.quadraticCurveTo(-5, -28, 22, -48);
      ctx.quadraticCurveTo(15, -14, 12, 9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Delicate translucent rim specular
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(-2, -6);
      ctx.quadraticCurveTo(3, -24, 15, -36);
      ctx.stroke();
      ctx.restore();
    }
  } else if (styleId === 'cyber_ears') {
    // Sleek Translucent Pearl-White & Ice-Cyan Cyber Headset:
    //  - Aligns LED cat-ear frames directly with her real cat ears!
    //  - Slim audio headband & right-temple accent (NO collision with left blue hair bow!)
    ctx.save();

    // Slim pearl-white headband arching cleanly along crown
    ctx.strokeStyle = 'rgba(84, 114, 178, 0.72)';
    ctx.lineWidth = 15;
    ctx.beginPath();
    ctx.arc(1024, 344, 198, Math.PI * 1.18, Math.PI * 1.82);
    ctx.stroke();

    const bandGrad = ctx.createLinearGradient(860, 150, 1188, 150);
    bandGrad.addColorStop(0, '#dbeafe');
    bandGrad.addColorStop(0.5, '#ffffff');
    bandGrad.addColorStop(1, '#dbeafe');
    ctx.strokeStyle = bandGrad;
    ctx.lineWidth = 10.5;
    ctx.stroke();

    // Thin glowing ice-cyan fiber strip along headband
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.88)';
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 10;
    ctx.lineWidth = 2.8;
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Holographic translucent triangular cyber-ear frames matched tightly to real cat ear positions & angle
    const ledEars = [
      { x: 856, y: 174, rot: -0.32 },
      { x: 1192, y: 174, rot: 0.32 },
    ];
    for (const e of ledEars) {
      ctx.save();
      ctx.translate(e.x, e.y + bouncePx * 0.25);
      ctx.rotate(e.rot);

      // Soft translucent holographic fill inside frame
      ctx.fillStyle = 'rgba(125, 211, 252, 0.14)';
      ctx.beginPath();
      ctx.moveTo(-34, 34);
      ctx.lineTo(0, -44);
      ctx.lineTo(34, 34);
      ctx.closePath();
      ctx.fill();

      // Delicate glowing cyan outer border
      ctx.strokeStyle = 'rgba(96, 198, 255, 0.92)';
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 12;
      ctx.lineWidth = 3.2;
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Subtle animated audio equalizer bars
      for (let k = -1; k <= 1; k++) {
        const barH = 10 + Math.abs(Math.sin(time * 4.8 + k * 1.35)) * 16;
        ctx.fillStyle = 'rgba(224, 242, 254, 0.88)';
        ctx.beginPath();
        ctx.roundRect(k * 10 - 2.4, 24 - barH, 4.8, barH, 2.4);
        ctx.fill();
      }
      ctx.restore();
    }

    // Slim cyber temple receiver ONLY on the clean right temple (below cat clip, ZERO bow collision!)
    ctx.save();
    ctx.translate(1206, 412);
    ctx.rotate(0.14);
    ctx.fillStyle = 'rgba(248, 250, 255, 0.94)';
    ctx.strokeStyle = LINE_BLUE;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(-12, -26, 24, 52, 12);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#38bdf8';
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 8;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(-5, -14, 10, 28, 5);
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  } else if (styleId === 'mini_hat') {
    // Delicate Anime Sky-Blue Velvet Mini Hat perched cleanly BETWEEN her cat ears (zero ear pierce, zero top crop!)
    ctx.save();
    ctx.translate(996, 152 + bouncePx * 0.55);
    ctx.rotate(-0.13 + windSway * 0.002);
    ctx.scale(0.76, 0.76);

    // Soft contact shadow onto silver crown hair
    const hatAo = ctx.createRadialGradient(0, 28, 8, 0, 28, 86);
    hatAo.addColorStop(0, 'rgba(65, 80, 128, 0.30)');
    hatAo.addColorStop(1, 'rgba(65, 80, 128, 0.0)');
    ctx.fillStyle = hatAo;
    ctx.beginPath();
    ctx.ellipse(0, 28, 86, 22, 0, 0, Math.PI * 2);
    ctx.fill();

    // Scalloped white lace trim around brim
    ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
    ctx.strokeStyle = 'rgba(130, 162, 220, 0.72)';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.ellipse(0, 23, 90, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Soft pastel-blue velvet brim matching sailor collar palette
    const brimGrad = ctx.createLinearGradient(-80, 8, 80, 30);
    brimGrad.addColorStop(0, '#78a5ec');
    brimGrad.addColorStop(0.5, '#a8c9fc');
    brimGrad.addColorStop(1, '#6d99e2');
    ctx.fillStyle = brimGrad;
    ctx.strokeStyle = LINE_BLUE;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 19, 78, 19, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Softly shaded tapered velvet crown
    const crownGrad = ctx.createLinearGradient(-52, -64, 52, 16);
    crownGrad.addColorStop(0, '#6c97e0');
    crownGrad.addColorStop(0.42, '#a7c8fc');
    crownGrad.addColorStop(0.76, '#84b0f4');
    crownGrad.addColorStop(1, '#5e88d4');
    ctx.fillStyle = crownGrad;
    ctx.beginPath();
    ctx.moveTo(-48, 15);
    ctx.lineTo(-54, -56);
    ctx.quadraticCurveTo(0, -70, 54, -56);
    ctx.lineTo(48, 15);
    ctx.quadraticCurveTo(0, 28, -48, 15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Soft airbrush highlight streak on crown
    const sheen = ctx.createLinearGradient(-22, -58, -4, 12);
    sheen.addColorStop(0, 'rgba(255, 255, 255, 0.45)');
    sheen.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = sheen;
    ctx.beginPath();
    ctx.moveTo(-26, -54);
    ctx.lineTo(-8, -58);
    ctx.lineTo(-4, 12);
    ctx.lineTo(-22, 10);
    ctx.closePath();
    ctx.fill();

    // Cream-white satin ribbon band matching sailor stripes
    ctx.fillStyle = '#eff6ff';
    ctx.strokeStyle = LINE_BLUE;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(-49, 12);
    ctx.lineTo(-51, -5);
    ctx.quadraticCurveTo(0, 7, 51, -5);
    ctx.lineTo(49, 12);
    ctx.quadraticCurveTo(0, 24, -49, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cute mini pearl + twin ribbon loops charm on right side of hat band
    ctx.fillStyle = '#9fc5fd';
    ctx.beginPath();
    ctx.ellipse(22, 3, 12, 6, -0.25, 0, Math.PI * 2);
    ctx.ellipse(38, 1, 12, 6, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(30, 2, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  ctx.restore();
}

/**
 * Draw delicate anime face-anchored props (glasses, cheek sticker) in head-space coordinates.
 * Cheek sticker is positioned cleanly below the right glasses rim so both coexist with ZERO collision!
 */
export function drawFaceAnchoredProps(ctx, activeProps, time, eyeL, eyeR, cheekPuff) {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // 1. Delicate Anime Thin-Wire Sky-Blue Half-Rim Glasses
  if (activeProps.glasses) {
    const midX = (eyeL.x + eyeR.x) * 0.5;
    const midY = (eyeL.y + eyeR.y) * 0.5 + 3;
    const halfSpan = Math.abs(eyeR.x - eyeL.x) * 0.5;
    const lensW = 50;
    const lensH = 34;

    ctx.save();
    for (const side of [-1, 1]) {
      const lx = midX + side * halfSpan;

      // Subtle soft rim shadow cast onto upper cheek
      ctx.strokeStyle = 'rgba(130, 96, 118, 0.14)';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.roundRect(lx - lensW, midY - lensH * 0.80 + 4, lensW * 2, lensH * 1.66, [15, 15, 24, 24]);
      ctx.stroke();

      // Ultra-clean crystal glass tint
      const lensGrad = ctx.createLinearGradient(lx - lensW, midY - lensH, lx + lensW, midY + lensH);
      lensGrad.addColorStop(0, 'rgba(219, 234, 254, 0.20)');
      lensGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.04)');
      lensGrad.addColorStop(1, 'rgba(191, 219, 254, 0.16)');

      ctx.fillStyle = lensGrad;
      ctx.beginPath();
      ctx.roundRect(lx - lensW, midY - lensH * 0.82, lensW * 2, lensH * 1.66, [15, 15, 24, 24]);
      ctx.fill();

      // Soft diagonal anime glass reflection shimmer
      ctx.save();
      ctx.clip();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.26)';
      ctx.beginPath();
      ctx.moveTo(lx - lensW + 14, midY - lensH);
      ctx.lineTo(lx - lensW + 30, midY - lensH);
      ctx.lineTo(lx - lensW + 4, midY + lensH);
      ctx.lineTo(lx - lensW - 10, midY + lensH);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Whisper-thin lower crystal wire
      ctx.strokeStyle = 'rgba(120, 158, 224, 0.42)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(lx - lensW, midY - lensH * 0.82, lensW * 2, lensH * 1.66, [15, 15, 24, 24]);
      ctx.stroke();

      // Sleek tapered pastel-blue half-rim upper brow bar
      ctx.strokeStyle = '#5b89d9';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(lx - lensW + 2, midY - 4);
      ctx.quadraticCurveTo(lx - lensW, midY - lensH * 0.85, lx, midY - lensH * 0.83);
      ctx.quadraticCurveTo(lx + lensW, midY - lensH * 0.85, lx + lensW - 2, midY - 4);
      ctx.stroke();
    }

    // Delicate arched bridge
    ctx.strokeStyle = '#5b89d9';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(midX - halfSpan + lensW - 2, midY - 10);
    ctx.quadraticCurveTo(midX, midY - 19, midX + halfSpan - lensW + 2, midY - 10);
    ctx.stroke();

    // Slim temple arms tucking subtly behind side hair
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(midX - halfSpan - lensW, midY - 13);
    ctx.lineTo(midX - halfSpan - lensW - 26, midY - 18);
    ctx.moveTo(midX + halfSpan + lensW, midY - 13);
    ctx.lineTo(midX + halfSpan + lensW + 26, midY - 18);
    ctx.stroke();
    ctx.restore();
  }

  // 2. Delicate Pastel Star Cheek Band-Aid Sticker (sits cleanly on lower cheek BELOW glasses rim!)
  if (activeProps.cheek_sticker) {
    const sx = 1110 + cheekPuff * 10;
    const sy = 552;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(-0.24);

    // Subtle soft blend shadow on skin
    ctx.fillStyle = 'rgba(180, 128, 146, 0.18)';
    ctx.beginPath();
    ctx.roundRect(-18, -7, 36, 16, 8);
    ctx.fill();

    const bandGrad = ctx.createLinearGradient(-18, -8, 18, 8);
    bandGrad.addColorStop(0, '#eaf3ff');
    bandGrad.addColorStop(0.5, '#d6e8ff');
    bandGrad.addColorStop(1, '#c5deff');

    ctx.fillStyle = bandGrad;
    ctx.strokeStyle = 'rgba(104, 146, 214, 0.72)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-18, -8, 36, 16, 7.5);
    ctx.fill();
    ctx.stroke();

    // Inner gauze pad & delicate pastel four-point star
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.beginPath();
    ctx.roundRect(-7.5, -6.5, 15, 13, 3.5);
    ctx.fill();

    ctx.fillStyle = '#79aaf8';
    ctx.beginPath();
    ctx.moveTo(0, -4.8);
    ctx.quadraticCurveTo(1.2, -1.2, 4.8, 0);
    ctx.quadraticCurveTo(1.2, 1.2, 0, 4.8);
    ctx.quadraticCurveTo(-1.2, 1.2, -4.8, 0);
    ctx.quadraticCurveTo(-1.2, -1.2, 0, -4.8);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Draw refined floating world-space mood props tucked cleanly into the outer stage margins
 * (compact & translucent glassmorphic anime style, NEVER obscuring hair or sleeves!).
 */
export function drawStageFloatingProps(ctx, activeProps, presetId, time) {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // 1. Floating Cat-Ear Boba Milk Tea Cup (fits cleanly inside both 全身 & 半身 views)
  if (activeProps.boba_tea) {
    const bx = 528;
    const by = 1045 + Math.sin(time * 2.2) * 14;
    const tilt = Math.sin(time * 1.6) * 0.065;

    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(tilt);
    ctx.scale(0.76, 0.76);

    // Soft outer glow
    ctx.shadowColor = 'rgba(147, 197, 253, 0.35)';
    ctx.shadowBlur = 18;

    // Pastel blue straw
    ctx.fillStyle = '#93c5fd';
    ctx.strokeStyle = LINE_BLUE;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(8, -142, 18, 100, 6);
    ctx.fill();
    ctx.stroke();

    // Translucent frosted cup body
    const cupGrad = ctx.createLinearGradient(-56, -48, 56, 98);
    cupGrad.addColorStop(0, 'rgba(255, 255, 255, 0.94)');
    cupGrad.addColorStop(0.35, 'rgba(224, 242, 254, 0.92)');
    cupGrad.addColorStop(1, 'rgba(186, 218, 255, 0.94)');
    ctx.fillStyle = cupGrad;
    ctx.strokeStyle = LINE_BLUE;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(-56, -46);
    ctx.lineTo(56, -46);
    ctx.lineTo(42, 94);
    ctx.quadraticCurveTo(0, 108, -42, 94);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Soft milk wave inside
    ctx.fillStyle = 'rgba(191, 219, 254, 0.72)';
    ctx.beginPath();
    ctx.moveTo(-51, -8);
    ctx.quadraticCurveTo(-18, -20, 0, -8);
    ctx.quadraticCurveTo(20, 4, 51, -8);
    ctx.lineTo(41, 92);
    ctx.quadraticCurveTo(0, 104, -41, 92);
    ctx.closePath();
    ctx.fill();

    // Bouncing glossy tapioca pearls
    ctx.fillStyle = '#3b4e86';
    const pearls = [
      [-22, 78], [-6, 84], [11, 80], [24, 74], [-15, 64], [4, 68], [19, 62],
    ];
    pearls.forEach(([px, py], idx) => {
      const bounce = Math.sin(time * 3.1 + idx) * 2.5;
      ctx.beginPath();
      ctx.arc(px, py + bounce, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.beginPath();
      ctx.arc(px - 2.4, py + bounce - 2.4, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3b4e86';
    });

    // Translucent cat-ear dome lid
    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.strokeStyle = LINE_BLUE;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, -46, 56, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cute delicate cat face on cup
    ctx.fillStyle = '#475a94';
    ctx.beginPath();
    ctx.arc(-15, 20, 4, 0, Math.PI * 2);
    ctx.arc(15, 20, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#475a94';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-7, 27);
    ctx.quadraticCurveTo(-3.5, 33, 0, 28);
    ctx.quadraticCurveTo(3.5, 33, 7, 27);
    ctx.stroke();

    ctx.restore();
  }

  // 2. Dynamic Expression-Synced Frosted Glass Mood Bubble (fits cleanly inside both 全身 & 半身 views)
  if (activeProps.mood_bubble) {
    const mood = MOOD_TEXT_BY_PRESET[presetId] || MOOD_TEXT_BY_PRESET.idle;
    const mx = 1442;
    const my = 268 + Math.sin(time * 2.3) * 10;

    ctx.save();
    ctx.translate(mx, my);
    ctx.scale(0.84, 0.84);

    ctx.font = '600 28px "PingFang SC", "Microsoft YaHei", sans-serif';
    const txtW = ctx.measureText(mood.text).width;
    const bw = Math.max(225, txtW + 86);
    const bh = 74;

    ctx.shadowColor = 'rgba(59, 130, 246, 0.20)';
    ctx.shadowBlur = 20;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.90)';
    ctx.strokeStyle = mood.accent;
    ctx.lineWidth = 2.8;

    ctx.beginPath();
    ctx.roundRect(-bw * 0.5, -bh * 0.5, bw, bh, 30);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Thought dots leading gracefully toward her head
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.beginPath();
    ctx.arc(-bw * 0.5 - 14, bh * 0.30, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-bw * 0.5 - 36, bh * 0.50, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Soft pastel accent badge
    ctx.fillStyle = mood.accent;
    ctx.beginPath();
    ctx.arc(-bw * 0.5 + 36, 0, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 21px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(mood.badge, -bw * 0.5 + 36, 1);

    ctx.fillStyle = '#243658';
    ctx.font = '600 26px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(mood.text, -bw * 0.5 + 66, 2);

    ctx.restore();
  }

  // 3. Soft Glowing Floating Pastel Hearts & 4-Point Sparkles (outer margins only)
  if (activeProps.floating_hearts) {
    const seeds = [
      { x: 430, y: 360, s: 0.82, sp: 1.3, c: '#93c5fd', k: 'heart' },
      { x: 1620, y: 530, s: 0.78, sp: 1.1, c: '#f9a8d4', k: 'heart' },
      { x: 455, y: 760, s: 0.65, sp: 1.6, c: '#bae6fd', k: 'star' },
      { x: 1590, y: 860, s: 0.72, sp: 1.4, c: '#fbcfe8', k: 'heart' },
      { x: 540, y: 205, s: 0.62, sp: 1.9, c: '#7dd3fc', k: 'star' },
      { x: 1470, y: 195, s: 0.68, sp: 1.5, c: '#c7d2fe', k: 'star' },
    ];
    ctx.save();
    for (let i = 0; i < seeds.length; i++) {
      const p = seeds[i];
      const dy = Math.sin(time * p.sp + i * 1.3) * 20;
      const dx = Math.cos(time * p.sp * 0.7 + i) * 10;
      const alpha = 0.52 + 0.34 * Math.sin(time * p.sp * 1.4 + i);
      ctx.save();
      ctx.translate(p.x + dx, p.y + dy);
      ctx.scale(p.s, p.s);
      ctx.globalAlpha = alpha;
      ctx.shadowColor = p.c;
      ctx.shadowBlur = 12;
      ctx.fillStyle = p.c;

      if (p.k === 'heart') {
        ctx.beginPath();
        ctx.moveTo(0, 12);
        ctx.bezierCurveTo(-24, -8, -28, -32, -12, -34);
        ctx.bezierCurveTo(-2, -35, 0, -24, 0, -20);
        ctx.bezierCurveTo(0, -24, 2, -35, 12, -34);
        ctx.bezierCurveTo(28, -32, 24, -8, 0, 12);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(0, -24);
        ctx.quadraticCurveTo(3.5, -3.5, 24, 0);
        ctx.quadraticCurveTo(3.5, 3.5, 0, 24);
        ctx.quadraticCurveTo(-3.5, 3.5, -24, 0);
        ctx.quadraticCurveTo(-3.5, -3.5, 0, -24);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  // 4. Compact Frosted Glass "Energy / Battery" Streamer Badge (fits cleanly inside both 全身 & 半身 views)
  if (activeProps.work_halo) {
    const wx = 576;
    const wy = 456 + Math.sin(time * 2.0 + 1.2) * 12;
    const pct = Math.round(45 + 45 * (0.5 + 0.5 * Math.sin(time * 0.9)));

    ctx.save();
    ctx.translate(wx, wy);
    ctx.rotate(-0.045);
    ctx.scale(0.80, 0.80);

    ctx.shadowColor = 'rgba(96, 165, 250, 0.24)';
    ctx.shadowBlur = 16;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.90)';
    ctx.strokeStyle = 'rgba(96, 165, 250, 0.82)';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.roundRect(-124, -40, 248, 80, 22);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.fillStyle = '#315596';
    ctx.font = '700 22px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`⚡ 摸鱼能量 ${pct}%`, -102, -4);

    ctx.fillStyle = '#e0eeff';
    ctx.beginPath();
    ctx.roundRect(-102, 10, 204, 15, 7.5);
    ctx.fill();

    const barGrad = ctx.createLinearGradient(-102, 0, 102, 0);
    barGrad.addColorStop(0, '#60a5fa');
    barGrad.addColorStop(1, '#93c5fd');
    ctx.fillStyle = barGrad;
    ctx.beginPath();
    ctx.roundRect(-102, 10, Math.max(16, (204 * pct) / 100), 15, 7.5);
    ctx.fill();

    ctx.restore();
  }

  ctx.restore();
}
