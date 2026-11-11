class CaptureEngine {
  constructor(audioMeter) {
    this.audioMeter = audioMeter;
    this.mediaRecorder = null;
    this.recordedChunks = [];
    this.activeStream = null;
    this.mixedStream = null;
    this.micStream = null;
    this.isRecording = false;
    this.isPaused = false;
    this.startTime = null;
    this.pausedDuration = 0;
    this.pauseStartTime = null;
    this.timerInterval = null;
    this.compositorInterval = null;
    this.estimatedBytes = 0;
    this.selectedSourceId = null;
    this.captureMode = 'screen'; // 'screen', 'rectangle', 'window', 'game', 'audio'
    this.selectedFormat = 'webm';
    this.hiddenVideo = null;
    this.compositorCanvas = null;
    this.compositorCtx = null;
  }

  async initializeSourceStream(sourceId, mode = 'screen', customConstraints = {}) {
    this.selectedSourceId = sourceId;
    this.captureMode = mode;

    try {
      if (this.activeStream) {
        this.activeStream.getTracks().forEach(t => t.stop());
      }

      if (mode === 'audio') {
        const micStream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true }
        });
        this.activeStream = micStream;
        return micStream;
      }

      const targetFps = customConstraints.fps || 30;
      const constraints = {
        audio: false,
        video: {
          mandatory: {
            chromeMediaSource: 'desktop',
            chromeMediaSourceId: sourceId,
            minFrameRate: Math.min(15, targetFps),
            maxFrameRate: targetFps
          }
        }
      };

      const videoStream = await navigator.mediaDevices.getUserMedia(constraints);
      this.activeStream = videoStream;
      return videoStream;
    } catch (err) {
      console.error('Failed to get media stream:', err);
      throw err;
    }
  }

  async buildMixedStream(options = {}) {
    const { includeMic = true, includeSystem = true, fps = 30 } = options;
    const audioContext = new (window.AudioContext || window.webkitAudioContext)();
    const destination = audioContext.createMediaStreamDestination();

    let micStream = null;
    let sysAudioStream = null;

    if (includeMic) {
      try {
        const audioConstraints = options.selectedMicId && options.selectedMicId !== 'default'
          ? { deviceId: { exact: options.selectedMicId } }
          : true;

        micStream = await navigator.mediaDevices.getUserMedia({
          audio: audioConstraints
        });
        this.micStream = micStream;
        const micSource = audioContext.createMediaStreamSource(micStream);
        micSource.connect(destination);
      } catch (e) {
        console.warn('Microphone capture unavailable:', e);
      }
    }

    // Attach VU meters
    if (this.audioMeter) {
      this.audioMeter.attachStreams(sysAudioStream, micStream);
    }

    const combinedTracks = [];

    // Continuous Frame Compositor: Ensures 100% complete duration even if screen is static
    if (this.activeStream && this.activeStream.getVideoTracks().length > 0 && options.mode !== 'audio') {
      try {
        this.hiddenVideo = document.createElement('video');
        this.hiddenVideo.muted = true;
        this.hiddenVideo.playsInline = true;
        this.hiddenVideo.srcObject = this.activeStream;
        await this.hiddenVideo.play();

        const vWidth = this.hiddenVideo.videoWidth || 1920;
        const vHeight = this.hiddenVideo.videoHeight || 1080;

        this.compositorCanvas = document.createElement('canvas');
        this.compositorCanvas.width = vWidth;
        this.compositorCanvas.height = vHeight;
        this.compositorCtx = this.compositorCanvas.getContext('2d', { alpha: false, desynchronized: true });

        // Continuous stream at exact target framerate
        const continuousStream = this.compositorCanvas.captureStream(fps);
        const continuousVideoTrack = continuousStream.getVideoTracks()[0];
        combinedTracks.push(continuousVideoTrack);

        // Active draw loop delivering frames constantly
        const frameIntervalMs = 1000 / fps;
        this.compositorInterval = setInterval(() => {
          if (!this.isRecording) return;
          if (this.hiddenVideo && this.hiddenVideo.readyState >= 2) {
            this.compositorCtx.drawImage(this.hiddenVideo, 0, 0, vWidth, vHeight);
          }
        }, frameIntervalMs);
      } catch (err) {
        console.warn('Compositor fallback to direct track:', err);
        combinedTracks.push(this.activeStream.getVideoTracks()[0]);
      }
    }

    const mixedAudioTracks = destination.stream.getAudioTracks();
    if (mixedAudioTracks.length > 0) {
      combinedTracks.push(mixedAudioTracks[0]);
    }

    this.mixedStream = new MediaStream(combinedTracks);
    return this.mixedStream;
  }

  async startRecording(options = {}, onTick) {
    if (this.isRecording) return;

    this.selectedFormat = (options.format || 'webm').toLowerCase();
    const streamToRecord = await this.buildMixedStream(options);

    // Select optimal MIME type reflecting format selection
    let mimeType = 'video/webm;codecs=vp9,opus';
    if (this.selectedFormat === 'mp4') {
      const mp4Types = [
        'video/mp4;codecs=avc1.4d002a,mp4a.40.2',
        'video/mp4;codecs=avc1,mp4a.40.2',
        'video/mp4;codecs=avc1',
        'video/mp4'
      ];
      for (const t of mp4Types) {
        if (MediaRecorder.isTypeSupported(t)) {
          mimeType = t;
          break;
        }
      }
    } else {
      const webmTypes = [
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm'
      ];
      for (const t of webmTypes) {
        if (MediaRecorder.isTypeSupported(t)) {
          mimeType = t;
          break;
        }
      }
    }

    if (options.mode === 'audio') {
      mimeType = MediaRecorder.isTypeSupported('audio/mp4') && this.selectedFormat === 'mp4'
        ? 'audio/mp4'
        : 'audio/webm;codecs=opus';
    }

    console.log(`Starting recording: MIME=${mimeType}, Format=${this.selectedFormat}, Bitrate=${options.videoBitrate || 8000000}, FPS=${options.fps || 30}`);

    this.recordedChunks = [];
    this.estimatedBytes = 0;

    const recorderOptions = {
      mimeType,
      videoBitsPerSecond: options.videoBitrate || 8000000,
      audioBitsPerSecond: options.audioBitrate || 192000
    };

    try {
      this.mediaRecorder = new MediaRecorder(streamToRecord, recorderOptions);
    } catch (e) {
      console.warn('Fallback to standard MediaRecorder options:', e);
      this.mediaRecorder = new MediaRecorder(streamToRecord);
    }

    this.mediaRecorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) {
        this.recordedChunks.push(event.data);
        this.estimatedBytes += event.data.size;
      }
    };

    this.mediaRecorder.start(250); // Emit 250ms chunks to ensure zero data loss
    this.isRecording = true;
    this.isPaused = false;
    this.startTime = Date.now();
    this.pausedDuration = 0;

    this.startTimer(onTick);
  }

  pauseRecording() {
    if (!this.isRecording || this.isPaused) return;
    this.mediaRecorder.pause();
    this.isPaused = true;
    this.pauseStartTime = Date.now();
  }

  resumeRecording() {
    if (!this.isRecording || !this.isPaused) return;
    this.mediaRecorder.resume();
    this.isPaused = false;
    if (this.pauseStartTime) {
      this.pausedDuration += (Date.now() - this.pauseStartTime);
      this.pauseStartTime = null;
    }
  }

  async stopRecording() {
    if (!this.isRecording) return null;

    return new Promise((resolve) => {
      this.stopTimer();

      // Request final buffered data before stop
      try {
        if (this.mediaRecorder.state === 'recording') {
          this.mediaRecorder.requestData();
        }
      } catch (_) {}

      this.mediaRecorder.onstop = async () => {
        // Clean up compositor
        if (this.compositorInterval) {
          clearInterval(this.compositorInterval);
          this.compositorInterval = null;
        }
        if (this.hiddenVideo) {
          try {
            this.hiddenVideo.pause();
            this.hiddenVideo.srcObject = null;
          } catch (_) {}
          this.hiddenVideo = null;
        }

        // Release mic tracks
        if (this.micStream) {
          this.micStream.getTracks().forEach(t => t.stop());
          this.micStream = null;
        }

        if (this.audioMeter) {
          this.audioMeter.detach();
        }

        const actualMime = this.mediaRecorder.mimeType || '';
        const blob = new Blob(this.recordedChunks, { type: actualMime });
        const arrayBuffer = await blob.arrayBuffer();

        this.isRecording = false;
        this.isPaused = false;

        let outputExtension = this.selectedFormat;
        if (!outputExtension) {
          outputExtension = actualMime.includes('mp4') ? 'mp4' : 'webm';
        }

        console.log(`Recording completed successfully: ${this.recordedChunks.length} chunks, ${blob.size} bytes, format: ${outputExtension}`);

        resolve({
          arrayBuffer,
          blob,
          sizeBytes: blob.size,
          mimeType: actualMime,
          extension: outputExtension
        });
      };

      this.mediaRecorder.stop();
    });
  }

  startTimer(onTick) {
    this.stopTimer();
    this.timerInterval = setInterval(() => {
      if (!this.isRecording || this.isPaused) return;

      const elapsedMs = (Date.now() - this.startTime) - this.pausedDuration;
      const totalSec = Math.floor(elapsedMs / 1000);
      const hours = Math.floor(totalSec / 3600);
      const minutes = Math.floor((totalSec % 3600) / 60);
      const seconds = totalSec % 60;

      const timecode = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
      const sizeMB = (this.estimatedBytes / (1024 * 1024)).toFixed(2);

      if (onTick) {
        onTick({ timecode, sizeMB, totalSec });
      }
    }, 250);
  }

  stopTimer() {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
  }

  async captureScreenshot(videoElement) {
    if (!videoElement || !videoElement.videoWidth) {
      throw new Error('No active video feed for screenshot.');
    }

    const canvas = document.createElement('canvas');
    canvas.width = videoElement.videoWidth;
    canvas.height = videoElement.videoHeight;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(videoElement, 0, 0, canvas.width, canvas.height);

    return canvas.toDataURL('image/png');
  }
}

window.CaptureEngine = CaptureEngine;
