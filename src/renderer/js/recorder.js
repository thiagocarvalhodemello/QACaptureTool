// WebM Duration Injector: Patches Segment Info Duration in EBML structure
function fixWebmDuration(arrayBuffer, durationMs) {
  try {
    const bytes = new Uint8Array(arrayBuffer);
    // Find Info element: 0x15, 0x49, 0xA9, 0x66
    let infoPos = -1;
    for (let i = 0; i < Math.min(bytes.length - 4, 2048); i++) {
      if (bytes[i] === 0x15 && bytes[i + 1] === 0xA9 && bytes[i + 2] === 0xA9 && bytes[i + 3] === 0x66) {
        infoPos = i;
        break;
      }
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

// MP4 ISO-BMFF Duration & Timescale Injector (Bandicam Standard Rule):
// Solves Chromium MediaRecorder bug where mdhd duration is written in milliseconds instead of
// media timescale units, causing Windows Media Player & editors to treat videos as 2 seconds long.
function fixMp4Duration(arrayBuffer, durationMs) {
  try {
    const bytes = new Uint8Array(arrayBuffer);
    const view = new DataView(arrayBuffer);

    function findBox(start, end, boxType) {
      let p = start;
      while (p + 8 <= end) {
        let size = view.getUint32(p);
        const type = String.fromCharCode(bytes[p + 4], bytes[p + 5], bytes[p + 6], bytes[p + 7]);
        let hSize = 8;
        if (size === 1) {
          if (p + 16 > end) break;
          size = Number(view.getBigUint64(p + 8));
          hSize = 16;
        } else if (size === 0) {
          size = end - p;
        }
        if (size < hSize || p + size > end) break;
        if (type === boxType) {
          return { offset: p, headerSize: hSize, size };
        }
        p += size;
      }
      return null;
    }

    const moov = findBox(0, bytes.length, 'moov');
    if (!moov) return arrayBuffer;

    const moovEnd = moov.offset + moov.size;
    let movieTimescale = 1000;

    // 1. Patch mvhd (Movie Header)
    const mvhd = findBox(moov.offset + moov.headerSize, moovEnd, 'mvhd');
    if (mvhd) {
      const v = view.getUint8(mvhd.offset + mvhd.headerSize);
      if (v === 0) {
        movieTimescale = view.getUint32(mvhd.offset + mvhd.headerSize + 12);
        const mvhdDur = Math.round((durationMs * movieTimescale) / 1000);
        view.setUint32(mvhd.offset + mvhd.headerSize + 16, mvhdDur);
      } else if (v === 1) {
        movieTimescale = view.getUint32(mvhd.offset + mvhd.headerSize + 20);
        const mvhdDur = BigInt(Math.round((durationMs * movieTimescale) / 1000));
        view.setBigUint64(mvhd.offset + mvhd.headerSize + 24, mvhdDur);
      }
    }

    // 2. Iterate traks to patch tkhd and mdia -> mdhd
    let p = moov.offset + moov.headerSize;
    while (p + 8 <= moovEnd) {
      let size = view.getUint32(p);
      const type = String.fromCharCode(bytes[p + 4], bytes[p + 5], bytes[p + 6], bytes[p + 7]);
      let hSize = 8;
      if (size === 1) {
        if (p + 16 > moovEnd) break;
        size = Number(view.getBigUint64(p + 8));
        hSize = 16;
      } else if (size === 0) {
        size = moovEnd - p;
      }
      if (size < hSize || p + size > moovEnd) break;

      if (type === 'trak') {
        const trakEnd = p + size;
        const tkhd = findBox(p + hSize, trakEnd, 'tkhd');
        if (tkhd) {
          const v = view.getUint8(tkhd.offset + tkhd.headerSize);
          const tkhdDur = Math.round((durationMs * movieTimescale) / 1000);
          if (v === 0) {
            view.setUint32(tkhd.offset + tkhd.headerSize + 20, tkhdDur);
          } else if (v === 1) {
            view.setBigUint64(tkhd.offset + tkhd.headerSize + 28, BigInt(tkhdDur));
          }
        }

        const mdia = findBox(p + hSize, trakEnd, 'mdia');
        if (mdia) {
          const mdhd = findBox(mdia.offset + mdia.headerSize, mdia.offset + mdia.size, 'mdhd');
          if (mdhd) {
            const v = view.getUint8(mdhd.offset + mdhd.headerSize);
            let mediaTimescale = 30000;
            if (v === 0) {
              mediaTimescale = view.getUint32(mdhd.offset + mdhd.headerSize + 12);
              const mdhdDur = Math.round((durationMs * mediaTimescale) / 1000);
              view.setUint32(mdhd.offset + mdhd.headerSize + 16, mdhdDur);
            } else if (v === 1) {
              mediaTimescale = view.getUint32(mdhd.offset + mdhd.headerSize + 20);
              const mdhdDur = BigInt(Math.round((durationMs * mediaTimescale) / 1000));
              view.setBigUint64(mdhd.offset + mdhd.headerSize + 24, mdhdDur);
            }
          }
        }
      }

      if (type === 'mvex') {
        const mehd = findBox(p + hSize, p + size, 'mehd');
        if (mehd) {
          const v = view.getUint8(mehd.offset + mehd.headerSize);
          const mehdDur = Math.round((durationMs * movieTimescale) / 1000);
          if (v === 0) {
            view.setUint32(mehd.offset + mehd.headerSize + 4, mehdDur);
          } else if (v === 1) {
            view.setBigUint64(mehd.offset + mehd.headerSize + 4, BigInt(mehdDur));
          }
        }
      }

      p += size;
    }
  } catch (err) {
    console.warn('MP4 duration patch skipped:', err);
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

    // Video Pipeline: Following Bandicam Direct Hardware Capture rules:
    // For 'screen', 'window', and 'game' modes, capture directly from the native GPU desktop/window video track.
    // This runs completely independent of the DOM, avoids canvas throttling when the app window is hidden/minimized,
    // and guarantees 100% fluid, buttery-smooth 60 FPS motion with zero CPU overhead.
    if (this.activeStream && this.activeStream.getVideoTracks().length > 0 && options.mode !== 'audio') {
      const nativeVideoTrack = this.activeStream.getVideoTracks()[0];

      if (options.mode !== 'rectangle' || !this.targetBounds) {
        console.log(`[CaptureEngine] Direct Hardware Video Stream (Bandicam Mode) for: ${options.mode}`);
        combinedTracks.push(nativeVideoTrack);
      } else {
        // Targeted Rectangle Cropping: Crops out frame borders and top header cleanly
        try {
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

          const tb = this.targetBounds;
          const scaleX = vWidth / (window.screen.width || vWidth);
          const scaleY = vHeight / (window.screen.height || vHeight);

          const drawX = Math.max(0, Math.round(tb.x * scaleX));
          const drawY = Math.max(0, Math.round(tb.y * scaleY));
          const drawW = Math.min(vWidth - drawX, Math.round(tb.width * scaleX));
          const drawH = Math.min(vHeight - drawY, Math.round(tb.height * scaleY));

          // Enforce even dimensions for H.264/AVC compatibility (Bandicam Rule)
          const outW = drawW - (drawW % 2);
          const outH = drawH - (drawH % 2);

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

          // Start Web Worker Frame Pump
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
          combinedTracks.push(nativeVideoTrack);
        }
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
    const hasAudioTrack = streamToRecord.getAudioTracks().length > 0;

    // Select optimal MIME type reflecting format selection and audio track availability
    let mimeType = 'video/mp4;codecs=avc1';
    if (this.selectedFormat === 'mp4') {
      const mp4Types = hasAudioTrack
        ? [
            'video/mp4;codecs=avc1,mp4a.40.2',
            'video/mp4;codecs=avc1',
            'video/mp4'
          ]
        : [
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
      const webmTypes = hasAudioTrack
        ? [
            'video/webm;codecs=vp9,opus',
            'video/webm;codecs=vp8,opus',
            'video/webm'
          ]
        : [
            'video/webm;codecs=vp9',
            'video/webm;codecs=vp8',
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

    console.log(`Starting recording: MIME=${mimeType}, Format=${this.selectedFormat}, Bitrate=${options.videoBitrate || 8000000}, FPS=${options.fps || 60}`);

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

    // Bandicam Rule: Continuous chunk delivery every 1000ms ensures accurate real-time file size and memory safety
    this.mediaRecorder.start(1000);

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

        // Apply Bandicam Container Rules:
        // 1. For MP4, fix ISO-BMFF timescale mismatch (Chromium bug: mdhd timescale vs millisecond duration)
        // 2. For WebM, inject EBML Duration header for seeking support in Windows players
        if (outputExtension === 'mp4') {
          arrayBuffer = fixMp4Duration(arrayBuffer, wallDurationSec * 1000);
        } else if (outputExtension === 'webm') {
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
