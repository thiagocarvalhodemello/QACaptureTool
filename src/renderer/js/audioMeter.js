// Copyright (c) 2026 Thiago Carvalho de Mello
// SPDX-License-Identifier: GPL-3.0-or-later

/**
 * AudioMeterManager
 * - Drives the SYS / MIC VU meters in the main window.
 * - Uses time-domain RMS with a -50dBFS to 0dBFS logarithmic scale so normal speech
 *   and system sounds produce clear, responsive, and animated visual feedback.
 * - Fast attack ensures immediate response; exponential decay gives a smooth, natural bounce.
 * - Uses a zero-gain sink node connected to audioCtx.destination so Chromium's Web Audio
 *   engine actively processes time-domain samples without echoing audio to the speakers.
 * - Runs on setInterval (~30ms) so levels continue updating reliably.
 * - Supports both Live Preview Mode (idle before recording) and Recording Mode.
 */
class AudioMeterManager {
  constructor(sysBarId, micBarId) {
    this.sysBar = (typeof sysBarId === 'string') ? document.getElementById(sysBarId) : sysBarId;
    this.micBar = (typeof micBarId === 'string') ? document.getElementById(micBarId) : micBarId;
    this.audioCtx = null;
    this.sysAnalyser = null;
    this.micAnalyser = null;
    this.sysSource = null;
    this.micSource = null;
    this.sysGain = null;
    this.micGain = null;
    this.timer = null;
    this.isRunning = false;
    this.sysLevel = 0;
    this.micLevel = 0;
    // Streams opened by the meter itself for idle preview
    this.previewStreams = [];
    this.previewToken = 0;
  }

  /**
   * Opens a Windows system-sound (loopback) stream.
   * Chromium delivers desktop loopback audio together with a desktop video request.
   */
  static async acquireSystemAudio(screenSourceId) {
    let sourceId = screenSourceId;
    if (!sourceId || !String(sourceId).startsWith('screen:')) {
      try {
        const screens = await window.qaAPI.getSources({ types: ['screen'] });
        sourceId = screens && screens[0] ? screens[0].id : undefined;
      } catch (_) {
        sourceId = undefined;
      }
    }

    const keepAudioOnly = (stream) => {
      if (!stream || stream.getAudioTracks().length === 0) {
        if (stream) stream.getTracks().forEach(t => t.stop());
        return null;
      }
      // Disable video track without stopping it, so Chromium's underlying capturer keeps loopback audio alive
      stream.getVideoTracks().forEach(t => {
        try { t.enabled = false; } catch (_) {}
      });
      return stream;
    };

    // 1) Electron desktop capture constraints (WASAPI loopback on Windows)
    try {
      const videoMandatory = { chromeMediaSource: 'desktop', maxWidth: 320, maxHeight: 180, maxFrameRate: 1 };
      if (sourceId) videoMandatory.chromeMediaSourceId = sourceId;
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { mandatory: { chromeMediaSource: 'desktop' } },
        video: { mandatory: videoMandatory }
      });
      const result = keepAudioOnly(stream);
      if (result) return result;
    } catch (e) {
      console.warn('[AudioMeter] Desktop loopback via getUserMedia failed:', e);
    }

    // 2) getDisplayMedia (main process handler responds with audio: 'loopback')
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        audio: true,
        video: { width: 320, height: 180, frameRate: 1 }
      });
      const result = keepAudioOnly(stream);
      if (result) return result;
    } catch (e) {
      console.warn('[AudioMeter] Desktop loopback via getDisplayMedia failed:', e);
    }

    return null;
  }

  static async acquireMicrophone(micId) {
    try {
      const audio = micId && micId !== 'default' ? { deviceId: { exact: micId } } : true;
      return await navigator.mediaDevices.getUserMedia({ audio });
    } catch (e) {
      console.warn('[AudioMeter] Microphone unavailable:', e);
      return null;
    }
  }

  initContext() {
    if (!this.audioCtx || this.audioCtx.state === 'closed') {
      const AudioCtxClass = window.AudioContext || window.webkitAudioContext;
      this.audioCtx = new AudioCtxClass();
    }
    if (this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }
    return this.audioCtx;
  }

  createAnalyser(stream) {
    const analyser = this.audioCtx.createAnalyser();
    analyser.fftSize = 1024;
    analyser.smoothingTimeConstant = 0.3;
    const source = this.audioCtx.createMediaStreamSource(stream);
    source.connect(analyser);

    // Zero-gain sink: keeps Web Audio graph actively processing samples
    // without playing any sound through speakers (prevents mic feedback/echo)
    let silentGain = null;
    try {
      silentGain = this.audioCtx.createGain();
      silentGain.gain.value = 0;
      analyser.connect(silentGain);
      silentGain.connect(this.audioCtx.destination);
    } catch (_) {}

    return { analyser, source, silentGain };
  }

  /** Attach the meters to given streams (recording mode). Does not take ownership of streams. */
  attachStreams(sysStream, micStream) {
    this.initContext();
    this.disconnectNodes();

    if (sysStream && sysStream.getAudioTracks().length > 0) {
      try {
        const n = this.createAnalyser(sysStream);
        this.sysAnalyser = n.analyser;
        this.sysSource = n.source;
        this.sysGain = n.silentGain;
      } catch (e) {
        console.warn('[AudioMeter] Could not attach system audio analyser:', e);
      }
    }

    if (micStream && micStream.getAudioTracks().length > 0) {
      try {
        const n = this.createAnalyser(micStream);
        this.micAnalyser = n.analyser;
        this.micSource = n.source;
        this.micGain = n.silentGain;
      } catch (e) {
        console.warn('[AudioMeter] Could not attach mic audio analyser:', e);
      }
    }

    this.startLoop();
  }

  /** Idle preview mode: opens own streams so meters animate in real-time when not recording. */
  async startPreview({ includeSystem = true, includeMic = true, micId = 'default', screenSourceId } = {}) {
    const token = ++this.previewToken;
    this.stopPreview(false);

    const [sys, mic] = await Promise.all([
      includeSystem ? AudioMeterManager.acquireSystemAudio(screenSourceId) : Promise.resolve(null),
      includeMic ? AudioMeterManager.acquireMicrophone(micId) : Promise.resolve(null)
    ]);

    // Check if superseded by a newer call
    if (token !== this.previewToken) {
      [sys, mic].forEach(s => s && s.getTracks().forEach(t => t.stop()));
      return;
    }

    this.previewStreams = [sys, mic].filter(Boolean);
    this.attachStreams(sys, mic);

    if (!includeSystem && this.sysBar) this.sysBar.style.width = '0%';
    if (!includeMic && this.micBar) this.micBar.style.width = '0%';
  }

  stopPreview(invalidate = true) {
    if (invalidate) this.previewToken++;
    this.previewStreams.forEach(s => {
      try {
        s.getTracks().forEach(t => t.stop());
      } catch (_) {}
    });
    this.previewStreams = [];
    this.detach();
  }

  static rmsLevel(analyser) {
    const data = new Float32Array(analyser.fftSize);
    analyser.getFloatTimeDomainData(data);
    let sum = 0;
    for (let i = 0; i < data.length; i++) {
      sum += data[i] * data[i];
    }
    const rms = Math.sqrt(sum / data.length);
    if (rms <= 0.0008) return 0; // noise floor gate

    // Map -50 dBFS .. 0 dBFS to 0% .. 100%
    const db = 20 * Math.log10(rms);
    const pct = ((db + 50) / 50) * 100;
    return Math.max(0, Math.min(100, pct));
  }

  tick() {
    if (!this.isRunning) return;
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }

    const sysTarget = this.sysAnalyser ? AudioMeterManager.rmsLevel(this.sysAnalyser) : 0;
    const micTarget = this.micAnalyser ? AudioMeterManager.rmsLevel(this.micAnalyser) : 0;

    // Fast attack (immediate peak detection), smooth exponential decay
    this.sysLevel = sysTarget > this.sysLevel ? sysTarget : this.sysLevel * 0.82;
    this.micLevel = micTarget > this.micLevel ? micTarget : this.micLevel * 0.82;

    if (this.sysLevel < 0.5) this.sysLevel = 0;
    if (this.micLevel < 0.5) this.micLevel = 0;

    if (this.sysBar) this.sysBar.style.width = `${Math.round(this.sysLevel)}%`;
    if (this.micBar) this.micBar.style.width = `${Math.round(this.micLevel)}%`;
  }

  startLoop() {
    this.isRunning = true;
    if (!this.timer) {
      this.timer = setInterval(() => this.tick(), 30);
    }
  }

  disconnectNodes() {
    if (this.sysGain) {
      try { this.sysGain.disconnect(); } catch (_) {}
      this.sysGain = null;
    }
    if (this.micGain) {
      try { this.micGain.disconnect(); } catch (_) {}
      this.micGain = null;
    }
    if (this.sysSource) {
      try { this.sysSource.disconnect(); } catch (_) {}
      this.sysSource = null;
    }
    if (this.micSource) {
      try { this.micSource.disconnect(); } catch (_) {}
      this.micSource = null;
    }
    this.sysAnalyser = null;
    this.micAnalyser = null;
  }

  detach() {
    this.isRunning = false;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.disconnectNodes();
    this.sysLevel = 0;
    this.micLevel = 0;
    if (this.sysBar) this.sysBar.style.width = '0%';
    if (this.micBar) this.micBar.style.width = '0%';
  }
}

window.AudioMeterManager = AudioMeterManager;
