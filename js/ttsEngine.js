/**
 * ttsEngine.js
 * Dual-Mode Text-to-Speech & Lip-Sync Driver:
 *   1. Browser Built-in Web Speech API (zero key, instant free Chinese & English TTS only)
 *   2. Cloud OpenAI-Compatible /audio/speech API (OpenAI / SiliconFlow / Groq, local-only API key)
 *      with real-time Web Audio AnalyserNode waveform lip-sync!
 */

export const CLOUD_TTS_PROVIDERS = {
  openai: {
    name: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    model: 'tts-1',
    voices: ['alloy', 'nova', 'shimmer', 'echo', 'fable', 'onyx'],
  },
  siliconflow: {
    name: '硅基流动',
    baseUrl: 'https://api.siliconflow.cn/v1',
    model: 'FunAudioLLM/CosyVoice2-0.5B',
    voices: ['FunAudioLLM/CosyVoice2-0.5B:anna', 'FunAudioLLM/CosyVoice2-0.5B:claire', 'FunAudioLLM/CosyVoice2-0.5B:bella'],
  },
  groq: {
    name: 'Groq',
    baseUrl: 'https://api.groq.com/openai/v1',
    model: 'playai-tts',
    voices: ['Celeste-PlayAI', 'Cheyenne-PlayAI', 'Fritz-PlayAI'],
  },
};

export const SAMPLE_PHRASES = [
  { lang: 'zh', text: '喵呜～欢迎来到 NEKO Live2D 调参工作台！' },
  { lang: 'zh', text: '快试试给我换上黑丝和头顶小肥猫吧，超可爱的！' },
  { lang: 'en', text: 'Hello! Welcome to NEKO Live2D Studio. Try turning my head or switching expressions!' },
];

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

export class TTSSpeechEngine {
  constructor({ onLipSync, onStateChange, onVoicesLoaded }) {
    this.onLipSync = onLipSync || (() => {});
    this.onStateChange = onStateChange || (() => {});
    this.onVoicesLoaded = onVoicesLoaded || (() => {});

    this.mode = 'browser'; // browser | cloud
    this.speaking = false;
    this.voices = [];

    // Browser speech lip-sync envelope state
    this._browserRaf = null;
    this._syllablePulse = 0;
    this._speakStart = 0;

    // Cloud audio player + Web Audio analyser
    this._audioCtx = null;
    this._audioSource = null;
    this._analyser = null;
    this._audioData = null;
    this._cloudRaf = null;

    this._initVoices();
  }

  _initVoices() {
    if (!('speechSynthesis' in window)) return;
    const load = () => {
      const list = window.speechSynthesis.getVoices() || [];
      if (list.length > 0) {
        // Strictly keep ONLY Standard Mandarin Chinese (zh-CN) & Standard English (en-US / en-GB), NO regional dialects/accents!
        const dialectRe = /(liaoning|shaanxi|sichuan|henan|shandong|cantonese|dongbei|taiwan|hong\s*kong|yue|wuu|hakka|东北|陕西|四川|河南|山东|粤语|台湾|香港|方言|闽南)/i;
        const zhEnOnly = list.filter((v) => {
          const lang = (v.lang || '').toLowerCase().replace('_', '-');
          const meta = `${v.name || ''} ${v.voiceURI || ''} ${lang}`;
          if (dialectRe.test(meta)) return false;
          const isStdZh = lang === 'zh-cn' || lang === 'zh' || lang === 'zh-hans' || lang === 'zh-hans-cn';
          const isStdEn = lang === 'en-us' || lang === 'en-gb' || lang === 'en';
          return isStdZh || isStdEn;
        });
        this.voices = zhEnOnly.sort((a, b) => {
          const score = (v) => {
            const lang = (v.lang || '').toLowerCase();
            const name = (v.name || '').toLowerCase();
            let s = 0;
            if (lang.startsWith('zh')) s += 40;
            else if (lang.startsWith('en')) s += 20;
            if (lang === 'zh-cn' || lang === 'en-us') s += 6;
            if (
              name.includes('xiaoxiao') ||
              name.includes('xiaoyi') ||
              name.includes('aria') ||
              name.includes('jenny') ||
              name.includes('natural') ||
              name.includes('online')
            ) {
              s += 15;
            }
            return s;
          };
          return score(b) - score(a);
        });
        this.onVoicesLoaded(this.voices);
      }
    };
    load();
    window.speechSynthesis.onvoiceschanged = load;
  }

  stop() {
    this.speaking = false;

    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch (_) {}
    }

    if (this._browserRaf) {
      cancelAnimationFrame(this._browserRaf);
      this._browserRaf = null;
    }

    if (this._cloudRaf) {
      cancelAnimationFrame(this._cloudRaf);
      this._cloudRaf = null;
    }

    if (this._audioSource) {
      try {
        this._audioSource.stop();
      } catch (_) {}
      this._audioSource = null;
    }

    this.onLipSync(0, false);
    this.onStateChange('idle', '待机');
  }

  speakBrowser(text, { voiceURI = '', rate = 1.0, pitch = 1.1 } = {}) {
    if (!('speechSynthesis' in window)) {
      this.onStateChange('error', '当前浏览器不支持内置语音合成');
      return;
    }
    const clean = (text || '').trim();
    if (!clean) return;

    this.stop();

    const utter = new SpeechSynthesisUtterance(clean);
    const hasChinese = /[\u4e00-\u9fff]/.test(clean);
    utter.rate = clamp(rate, 0.5, 2.0);
    utter.pitch = clamp(pitch, 0.5, 2.0);

    let chosen = null;
    if (voiceURI) {
      chosen = this.voices.find((v) => v.voiceURI === voiceURI) || null;
    }
    // If text is pure English and current selection is Chinese, auto-switch to an English voice if installed
    if (!hasChinese && (!chosen || (chosen.lang || '').toLowerCase().startsWith('zh'))) {
      const enVoice = this.voices.find((v) => (v.lang || '').toLowerCase().startsWith('en'));
      if (enVoice) chosen = enVoice;
    }
    if (!chosen && this.voices.length > 0) {
      const wantPrefix = hasChinese ? 'zh' : 'en';
      chosen = this.voices.find((v) => (v.lang || '').toLowerCase().startsWith(wantPrefix)) || this.voices[0];
    }
    if (chosen) {
      utter.voice = chosen;
      utter.lang = hasChinese ? chosen.lang : ((chosen.lang || '').toLowerCase().startsWith('en') ? chosen.lang : 'en-US');
    } else {
      utter.lang = hasChinese ? 'zh-CN' : 'en-US';
    }

    utter.onstart = () => {
      this.speaking = true;
      this._speakStart = performance.now();
      this._syllablePulse = 0.8;
      this.onStateChange('speaking', '浏览器朗读口播中...');
      this._runBrowserLipLoop(rate);
    };

    utter.onboundary = () => {
      // Accentuate syllable peaks whenever SpeechSynthesis hits a word/char boundary
      this._syllablePulse = 0.72 + Math.random() * 0.28;
    };

    utter.onend = () => {
      this.stop();
    };

    utter.onerror = (e) => {
      if (e.error !== 'canceled' && e.error !== 'interrupted') {
        this.onStateChange('error', `语音朗读出错: ${e.error}`);
      }
      this.speaking = false;
      this.onLipSync(0, false);
    };

    window.speechSynthesis.speak(utter);
  }

  _runBrowserLipLoop(rate) {
    const tick = (now) => {
      if (!this.speaking) return;
      const t = (now - this._speakStart) * 0.001 * rate;
      // Natural multi-harmonic syllable cadence blended with boundary pulse
      const cadence =
        0.42 +
        0.34 * Math.sin(t * 14.5) +
        0.18 * Math.sin(t * 23.2 + 0.9) +
        0.14 * Math.cos(t * 8.1);
      this._syllablePulse *= 0.91;
      const open = clamp(Math.max(cadence, this._syllablePulse) * 0.92, 0.08, 0.95);
      this.onLipSync(open, true);
      this._browserRaf = requestAnimationFrame(tick);
    };
    this._browserRaf = requestAnimationFrame(tick);
  }

  async speakCloud(text, { baseUrl, apiKey, model, voice, speed = 1.0 }) {
    const clean = (text || '').trim();
    if (!clean) return;
    if (!apiKey || !apiKey.trim()) {
      this.onStateChange('error', '请先填写云端 API Key（仅保存在本机浏览器）');
      return;
    }

    this.stop();
    this.onStateChange('loading', '正在请求云端语音合成...');

    try {
      const endpoint = `${baseUrl.replace(/\/+$/, '')}/audio/speech`;
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey.trim()}`,
        },
        body: JSON.stringify({
          model: model || 'tts-1',
          input: clean,
          voice: voice || 'alloy',
          speed: clamp(speed, 0.5, 2.0),
          response_format: 'mp3',
        }),
      });

      if (!resp.ok) {
        const errTxt = await resp.text().catch(() => resp.statusText);
        throw new Error(`HTTP ${resp.status}: ${errTxt.slice(0, 120)}`);
      }

      const arrayBuf = await resp.arrayBuffer();
      const AudioContextCls = window.AudioContext || window.webkitAudioContext;
      if (!this._audioCtx) {
        this._audioCtx = new AudioContextCls();
      }
      if (this._audioCtx.state === 'suspended') {
        await this._audioCtx.resume();
      }

      const audioBuffer = await this._audioCtx.decodeAudioData(arrayBuf);
      const source = this._audioCtx.createBufferSource();
      source.buffer = audioBuffer;

      const analyser = this._audioCtx.createAnalyser();
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.4;
      source.connect(analyser);
      analyser.connect(this._audioCtx.destination);

      this._audioSource = source;
      this._analyser = analyser;
      this._audioData = new Uint8Array(analyser.fftSize);
      this.speaking = true;

      source.onended = () => {
        if (this._audioSource === source) {
          this.stop();
        }
      };

      this.onStateChange('speaking', '云端语音实时波形口播中...');
      source.start(0);
      this._runCloudLipLoop();
    } catch (err) {
      console.error('[TTS Cloud] Error:', err);
      this.stop();
      this.onStateChange('error', `云端合成失败: ${err.message}`);
    }
  }

  _runCloudLipLoop() {
    let smoothOpen = 0;
    const tick = () => {
      if (!this.speaking || !this._analyser || !this._audioData) return;
      this._analyser.getByteTimeDomainData(this._audioData);
      let sumSq = 0;
      for (let i = 0; i < this._audioData.length; i++) {
        const v = (this._audioData[i] - 128) / 128;
        sumSq += v * v;
      }
      const rms = Math.sqrt(sumSq / this._audioData.length);
      const target = clamp((rms - 0.012) * 7.2, 0, 1);
      smoothOpen += (target - smoothOpen) * (target > smoothOpen ? 0.65 : 0.25);
      this.onLipSync(smoothOpen, true);
      this._cloudRaf = requestAnimationFrame(tick);
    };
    this._cloudRaf = requestAnimationFrame(tick);
  }
}
