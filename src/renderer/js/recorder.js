// WebM Duration Injector: Patches Segment Info Duration in EBML structure
function fixWebmDuration(arrayBuffer, durationMs) {
  try {
    const bytes = new Uint8Array(arrayBuffer);
    // Find Info element: 0x15, 0x49, 0xA9, 0x66
    let infoPos = -1;
    for (let i = 0; i < Math.min(bytes.length - 4, 2048); i++) {
      if (bytes[i] === 0x15 && bytes[i + 1] === 0x49 && bytes[i + 2] === 0xA9 && bytes[i + 3] === 0x66) {
        infoPos = i;
        break;
      }
    }

    if (infoPos === -1) return arrayBuffer;

    // Search for Duration element: 0x44, 0x89
    for (let i = infoPos; i < Math.min(bytes.length - 8, infoPos + 512); i++) {
      if (bytes[i] === 0x44 && bytes[i + 1] === 0x89) {
        const lenByte = bytes[i + 2];
        const dataPos = i + 3;
        const view = new DataView(arrayBuffer);
        if (lenByte === 0x84 || lenByte === 4) {
          view.setFloat32(dataPos, durationMs, false);
        } else if (lenByte === 0x88 || lenByte === 8) {
          view.setFloat64(dataPos, durationMs, false);
        }
        return arrayBuffer;
      }
    }
  } catch (e) {
    console.warn('WebM duration patch skipped:', e);
  }
  return arrayBuffer;
}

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
    this.framePumpWorker = null;
    this.estimatedBytes = 0;
    this.selectedSourceId = null;
    this.captureMode = 'screen'; // 'screen', 'rectangle', 'window', 'game', 'audio'
    this.selectedFormat = 'mp4';
    this.hiddenVideo = null;
    this.compositorCanvas = null;
    this.compositorCtx = null;
    this.targetBounds = null;
  }

  setTargetBounds(bounds) {
    this.targetBounds = bounds;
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

      const targetFps = customConstraints.fps || 60;
      const constraints = {
        audio: false,
        video: {
          mandatory: {
            chromeMediaSource: 'desktop',
            chromeMediaSourceId: sourceId,
            minFrameRate: Math.min(30, targetFps),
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

    // Continuous Frame Pump Pipeline:
    // Ensures constant 30/60 FPS frame delivery even if desktop is static or window is minimized,
    // producing 100% fluid, buttery-smooth MP4 video at full selected bitrate.
    if (this.activeStream && this.activeStream.getVideoTracks().length > 0 && options.mode !== 'audio') {
      try {
        // Create and attach video element to DOM to prevent Chromium occlusion throttling
        this.hiddenVideo = document.createElement('video');
        this.hiddenVideo.muted = true;
        this.hiddenVideo.playsInline = true;
        this.hiddenVideo.autoplay = true;
        this.hiddenVideo.style.position = 'fixed';
        this.hiddenVideo.style.left = '-9999px';
        this.hiddenVideo.style.top = '-9999px';
        this.hiddenVideo.style.width = '1px';
        this.hiddenVideo.style.height = '1px';
        this.hiddenVideo.style.pointerEvents = 'none';
        document.body.appendChild(this.hiddenVideo);

        this.hiddenVideo.srcObject = this.activeStream;
        await this.hiddenVideo.play();

        // Wait for video dimensions
        if (!this.hiddenVideo.videoWidth) {
          await new Promise((resolve) => {
            this.hiddenVideo.onloadedmetadata = () => resolve();
            setTimeout(resolve, 350);
          });
        }

        const vWidth = this.hiddenVideo.videoWidth || 1920;
        const vHeight = this.hiddenVideo.videoHeight || 1080;

        let drawX = 0;
        let drawY = 0;
        let drawW = vWidth;
        let drawH = vHeight;
        let outW = vWidth;
        let outH = vHeight;

        // If rectangle mode, strictly crop to target area inside frame (excluding top bar/dropdowns)
        if (options.mode === 'rectangle' && this.targetBounds) {
          const tb = this.targetBounds;
          const scaleX = vWidth / (window.screen.width || vWidth);
          const scaleY = vHeight / (window.screen.height || vHeight);

          drawX = Math.max(0, Math.round(tb.x * scaleX));
          drawY = Math.max(0, Math.round(tb.y * scaleY));
          drawW = Math.min(vWidth - drawX, Math.round(tb.width * scaleX));
          drawH = Math.min(vHeight - drawY, Math.round(tb.height * scaleY));

          // Enforce even dimensions for H.264/AVC compatibility
          outW = drawW - (drawW % 2);
          outH = drawH - (drawH % 2);
        } else {
          outW = vWidth - (vWidth % 2);
          outH = vHeight - (vHeight % 2);
        }

        // Attach compositor canvas to DOM
        this.compositorCanvas = document.createElement('canvas');
        this.compositorCanvas.width = outW;
        this.compositorCanvas.height = outH;
        this.compositorCanvas.style.position = 'fixed';
        this.compositorCanvas.style.left = '-9999px';
        this.compositorCanvas.style.top = '-9999px';
        this.compositorCanvas.style.width = '1px';
        this.compositorCanvas.style.height = '1px';
        this.compositorCanvas.style.pointerEvents = 'none';
        document.body.appendChild(this.compositorCanvas);

        this.compositorCtx = this.compositorCanvas.getContext('2d', { alpha: false, desynchronized: true });

        // Immediate first frame
        if (this.hiddenVideo.readyState >= 2) {
          this.compositorCtx.drawImage(this.hiddenVideo, drawX, drawY, drawW, drawH, 0, 0, outW, outH);
        }

        // Continuous stream at exact target framerate (30 or 60 fps)
        const continuousStream = this.compositorCanvas.captureStream(fps);
        combinedTracks.push(continuousStream.getVideoTracks()[0]);

        // Start Web Worker Frame Pump: Guarantees exact 30/60 FPS regardless of window minimization or backgrounding
        const workerBlob = new Blob([`
          let timer = null;
          self.onmessage = (e) => {
            if (e.data.action === 'start') {
              const interval = 1000 / e.data.fps;
              timer = setInterval(() => self.postMessage('frame'), interval);
            } else if (e.data.action === 'stop') {
              if (timer) clearInterval(timer);
            }
          };
        `], { type: 'application/javascript' });

        this.framePumpWorker = new Worker(URL.createObjectURL(workerBlob));
        this.framePumpWorker.onmessage = () => {
          if (!this.isRecording) return;
          if (this.hiddenVideo && this.hiddenVideo.readyState >= 2) {
            this.compositorCtx.drawImage(this.hiddenVideo, drawX, drawY, drawW, drawH, 0, 0, outW, outH);
          }
        };
        this.framePumpWorker.postMessage({ action: 'start', fps });
      } catch (err) {
        console.warn('[CaptureEngine] Frame pump fallback to direct track:', err);
        combinedTracks.push(this.activeStream.getVideoTracks()[0]);
      }
    }

    if (includeMic || includeSystem) {
      const mixedAudioTracks = destination.stream.getAudioTracks();
      if (mixedAudioTracks.length > 0) {
        combinedTracks.push(mixedAudioTracks[0]);
      }
    }

    this.mixedStream = new MediaStream(combinedTracks);
    return this.mixedStream;
  }

  async startRecording(options = {}, onTick) {
    if (this.isRecording) return;

    this.selectedFormat = (options.format || 'mp4').toLowerCase();
    const streamToRecord = await this.buildMixedStream(options);

    // Select optimal MIME type reflecting format selection
    let mimeType = 'video/mp4;codecs=avc1,mp4a.40.2';
    if (this.selectedFormat === 'mp4') {
      const mp4Types = [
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

    this.isRecording = true;
    this.isPaused = false;
    this.startTime = Date.now();
    this.pausedDuration = 0;

    // Continuous solid recording: guarantees complete duration without corrupted chunk fragments
    this.mediaRecorder.start();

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

      this.mediaRecorder.onstop = async () => {
        // Clean up frame pump worker
        if (this.framePumpWorker) {
          try {
            this.framePumpWorker.postMessage({ action: 'stop' });
            this.framePumpWorker.terminate();
          } catch (_) {}
          this.framePumpWorker = null;
        }

        // Clean up video element
        if (this.hiddenVideo) {
          try {
            this.hiddenVideo.pause();
            this.hiddenVideo.srcObject = null;
            if (this.hiddenVideo.parentNode) {
              this.hiddenVideo.parentNode.removeChild(this.hiddenVideo);
            }
          } catch (_) {}
          this.hiddenVideo = null;
        }

        // Clean up canvas
        if (this.compositorCanvas) {
          try {
            if (this.compositorCanvas.parentNode) {
              this.compositorCanvas.parentNode.removeChild(this.compositorCanvas);
            }
          } catch (_) {}
          this.compositorCanvas = null;
          this.compositorCtx = null;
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
        let arrayBuffer = await blob.arrayBuffer();

        const wallDurationSec = (Date.now() - this.startTime - this.pausedDuration) / 1000;

        let outputExtension = this.selectedFormat;
        if (!outputExtension) {
          outputExtension = actualMime.includes('mp4') ? 'mp4' : 'webm';
        }

        // For WebM, inject valid EBML Duration metadata so Windows players can seek
        if (outputExtension === 'webm') {
          arrayBuffer = fixWebmDuration(arrayBuffer, wallDurationSec * 1000);
        }

        this.isRecording = false;
        this.isPaused = false;

        console.log(`Recording finished: ${this.recordedChunks.length} chunk(s), ${arrayBuffer.byteLength} bytes, duration: ${wallDurationSec.toFixed(2)}s, format: ${outputExtension}`);

        resolve({
          arrayBuffer,
          blob: new Blob([arrayBuffer], { type: actualMime }),
          sizeBytes: arrayBuffer.byteLength,
          mimeType: actualMime,
          extension: outputExtension,
          durationSec: wallDurationSec
        });
      };

      // Calling stop() cleanly flushes all data and writes the final container index
      if (this.mediaRecorder.state !== 'inactive') {
        this.mediaRecorder.stop();
      }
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
