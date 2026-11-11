class AudioMeterManager {
  constructor(sysBarId, micBarId) {
    this.sysBar = document.getElementById(sysBarId);
    this.micBar = document.getElementById(micBarId);
    this.audioCtx = null;
    this.sysAnalyser = null;
    this.micAnalyser = null;
    this.sysSource = null;
    this.micSource = null;
    this.animId = null;
    this.isRunning = false;
  }

  initContext() {
    if (!this.audioCtx) {
      const AudioCtxClass = window.AudioContext || window.webkitAudioContext;
      this.audioCtx = new AudioCtxClass();
    }
    if (this.audioCtx.state === 'suspended') {
      this.audioCtx.resume();
    }
  }

  attachStreams(sysStream, micStream) {
    this.initContext();
    this.detach();

    if (sysStream && sysStream.getAudioTracks().length > 0) {
      try {
        this.sysAnalyser = this.audioCtx.createAnalyser();
        this.sysAnalyser.fftSize = 64;
        this.sysSource = this.audioCtx.createMediaStreamSource(sysStream);
        this.sysSource.connect(this.sysAnalyser);
      } catch (e) {
        console.warn('Could not attach system audio analyser:', e);
      }
    }

    if (micStream && micStream.getAudioTracks().length > 0) {
      try {
        this.micAnalyser = this.audioCtx.createAnalyser();
        this.micAnalyser.fftSize = 64;
        this.micSource = this.audioCtx.createMediaStreamSource(micStream);
        this.micSource.connect(this.micAnalyser);
      } catch (e) {
        console.warn('Could not attach mic audio analyser:', e);
      }
    }

    this.isRunning = true;
    this.renderLoop();
  }

  renderLoop() {
    if (!this.isRunning) return;

    if (this.sysAnalyser && this.sysBar) {
      const data = new Uint8Array(this.sysAnalyser.frequencyBinCount);
      this.sysAnalyser.getByteFrequencyData(data);
      const avg = data.reduce((a, b) => a + b, 0) / data.length;
      const pct = Math.min(100, Math.round((avg / 128) * 100));
      this.sysBar.style.width = `${pct}%`;
    } else if (this.sysBar) {
      this.sysBar.style.width = '0%';
    }

    if (this.micAnalyser && this.micBar) {
      const data = new Uint8Array(this.micAnalyser.frequencyBinCount);
      this.micAnalyser.getByteFrequencyData(data);
      const avg = data.reduce((a, b) => a + b, 0) / data.length;
      const pct = Math.min(100, Math.round((avg / 128) * 100));
      this.micBar.style.width = `${pct}%`;
    } else if (this.micBar) {
      this.micBar.style.width = '0%';
    }

    this.animId = requestAnimationFrame(() => this.renderLoop());
  }

  detach() {
    this.isRunning = false;
    if (this.animId) {
      cancelAnimationFrame(this.animId);
      this.animId = null;
    }
    if (this.sysSource) {
      try { this.sysSource.disconnect(); } catch (_) {}
      this.sysSource = null;
    }
    if (this.micSource) {
      try { this.micSource.disconnect(); } catch (_) {}
      this.micSource = null;
    }
    if (this.sysBar) this.sysBar.style.width = '0%';
    if (this.micBar) this.micBar.style.width = '0%';
  }
}

window.AudioMeterManager = AudioMeterManager;
