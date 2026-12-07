// Copyright (c) 2026 Thiago Carvalho de Mello
// SPDX-License-Identifier: GPL-3.0-or-later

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
    this.framePipeline = null;
    this.estimatedBytes = 0;
    this.selectedSourceId = null;
    this.captureMode = 'screen'; // 'screen', 'rectangle', 'window', 'game', 'audio'
    this.selectedFormat = 'mp4';
    this.targetBounds = null;
    this.audioDestination = null;
    this.audioRecorder = null;
    this.audioChunks = [];
    this.cursorRenderer = typeof window.CursorEffectsRenderer === 'function'
      ? new window.CursorEffectsRenderer()
      : null;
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
      const includeSystem = customConstraints.includeSystem !== false;

      let videoStream = null;

      // 1. Try requesting desktop video WITH loopback audio directly in getUserMedia
      if (includeSystem && mode !== 'audio') {
        try {
          const sysConstraints = {
            audio: {
              mandatory: {
                chromeMediaSource: 'desktop'
              }
            },
            video: {
              mandatory: {
                chromeMediaSource: 'desktop',
                chromeMediaSourceId: sourceId,
                minFrameRate: Math.min(30, targetFps),
                maxFrameRate: targetFps
              }
            }
          };
          videoStream = await navigator.mediaDevices.getUserMedia(sysConstraints);
          console.log('[CaptureEngine] Desktop capture with audio initialized. Audio tracks:', videoStream.getAudioTracks().length);
        } catch (audioErr) {
          console.warn('[CaptureEngine] Desktop capture with audio failed, falling back to video-only:', audioErr);
        }
      }

      if (!videoStream) {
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
        videoStream = await navigator.mediaDevices.getUserMedia(constraints);
      }

      this.activeStream = videoStream;
      return videoStream;
    } catch (err) {
      console.error('Failed to get media stream:', err);
      throw err;
    }
  }

  createFramePipeline(sourceTrack, cropBounds, fps) {
    if (typeof MediaStreamTrackProcessor !== 'function' || typeof MediaStreamTrackGenerator !== 'function') {
      throw new Error('WebCodecs insertable streams not supported');
    }

    const processor = new MediaStreamTrackProcessor({ track: sourceTrack });
    const generator = new MediaStreamTrackGenerator({ kind: 'video' });
    const screenW = (cropBounds && cropBounds.displayWidth) || window.screen.width || 0;
    const screenH = (cropBounds && cropBounds.displayHeight) || window.screen.height || 0;

    const even = (v) => Math.max(0, Math.floor(v / 2) * 2);
    const cropRectFor = (frame) => {
      const vr = frame.visibleRect || { x: 0, y: 0, width: frame.codedWidth, height: frame.codedHeight };
      const baseW = screenW || vr.width;
      const baseH = screenH || vr.height;
      if (!cropBounds || !baseW || !baseH) return null;

      const sx = vr.width / baseW;
      const sy = vr.height / baseH;

      const boundX = (cropBounds.localX !== undefined) ? cropBounds.localX : cropBounds.x;
      const boundY = (cropBounds.localY !== undefined) ? cropBounds.localY : cropBounds.y;
      const boundW = (cropBounds.localWidth !== undefined) ? cropBounds.localWidth : cropBounds.width;
      const boundH = (cropBounds.localHeight !== undefined) ? cropBounds.localHeight : cropBounds.height;

      const rawLeft = Math.max(0, boundX);
      const rawTop = Math.max(0, boundY);
      const rawRight = Math.min(baseW, boundX + boundW);
      const rawBottom = Math.min(baseH, boundY + boundH);

      if (rawRight <= rawLeft || rawBottom <= rawTop) return null;

      const x = even(vr.x + rawLeft * sx);
      const y = even(vr.y + rawTop * sy);
      const w = even(Math.min((rawRight - rawLeft) * sx, vr.x + vr.width - x));
      const h = even(Math.min((rawBottom - rawTop) * sy, vr.y + vr.height - y));
      if (w < 16 || h < 16) return null;
      return { x, y, width: w, height: h };
    };

    let sourceFrames = 0;
    let writtenFrames = 0;
    const abortController = new AbortController();

    // Standard W3C WebCodecs TransformStream:
    // Transforms incoming desktop frames into cropped sub-rectangle views without leaking buffers or destroying active GPU textures.
    const transform = new TransformStream({
      transform(frame, controller) {
        sourceFrames++;
        try {
          const rect = cropRectFor(frame);
          if (rect) {
            const cropped = new VideoFrame(frame, { visibleRect: rect });
            controller.enqueue(cropped);
            writtenFrames++;
          } else {
            controller.enqueue(frame.clone());
            writtenFrames++;
          }
        } catch (e) {
          console.warn('[CaptureEngine] Frame transform warning:', e);
        } finally {
          try { frame.close(); } catch (_) {}
        }
      }
    });

    processor.readable
      .pipeThrough(transform, { signal: abortController.signal })
      .pipeTo(generator.writable, { signal: abortController.signal })
      .catch((err) => {
        if (err && err.name !== 'AbortError') {
          console.warn('[CaptureEngine] Frame pipeline stopped or aborted:', err);
        }
      });

    this.framePipeline = {
      stop: () => {
        try { abortController.abort(); } catch (_) {}
        try { generator.stop(); } catch (_) {}
        console.log(`[CaptureEngine] Frame pipeline stopped: source=${sourceFrames}, written=${writtenFrames}`);
      }
    };
    return generator;
  }

  createWindowEffectsPipeline(sourceTrack) {
    if (typeof MediaStreamTrackProcessor !== 'function' || typeof MediaStreamTrackGenerator !== 'function') {
      throw new Error('WebCodecs insertable streams not supported');
    }

    const processor = new MediaStreamTrackProcessor({ track: sourceTrack });
    const generator = new MediaStreamTrackGenerator({ kind: 'video' });
    const even = (v) => Math.max(2, Math.floor(v / 2) * 2);

    const canvas = typeof OffscreenCanvas === 'function'
      ? new OffscreenCanvas(640, 480)
      : document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const cursorRenderer = this.cursorRenderer;

    let sourceFrames = 0;
    let writtenFrames = 0;
    const abortController = new AbortController();

    const transform = new TransformStream({
      transform(frame, controller) {
        sourceFrames++;
        try {
          const w = even(frame.displayWidth || frame.codedWidth || 640);
          const h = even(frame.displayHeight || frame.codedHeight || 480);
          if (canvas.width !== w || canvas.height !== h) {
            canvas.width = w;
            canvas.height = h;
          }
          ctx.clearRect(0, 0, w, h);
          ctx.drawImage(frame, 0, 0, w, h);

          if (cursorRenderer) {
            cursorRenderer.render(ctx, { x: 0, y: 0, width: w, height: h });
          }

          const outFrame = new VideoFrame(canvas, {
            timestamp: frame.timestamp,
            duration: frame.duration
          });
          controller.enqueue(outFrame);
          writtenFrames++;
        } catch (e) {
          console.warn('[CaptureEngine] Window effects transform warning:', e);
        } finally {
          try { frame.close(); } catch (_) {}
        }
      }
    });

    processor.readable
      .pipeThrough(transform, { signal: abortController.signal })
      .pipeTo(generator.writable, { signal: abortController.signal })
      .catch((err) => {
        if (err && err.name !== 'AbortError') {
          console.warn('[CaptureEngine] Window effects pipeline stopped or aborted:', err);
        }
      });

    this.framePipeline = {
      stop: () => {
        try { abortController.abort(); } catch (_) {}
        try { generator.stop(); } catch (_) {}
        console.log(`[CaptureEngine] Window effects pipeline stopped: source=${sourceFrames}, written=${writtenFrames}`);
      }
    };
    return generator;
  }

  stopFramePipeline() {
    if (this.framePipeline) {
      this.framePipeline.stop();
      this.framePipeline = null;
    }
  }

  async buildMixedStream(options = {}) {
    const { includeMic = true, includeSystem = true, fps = 30 } = options;
    const audioContext = new (window.AudioContext || window.webkitAudioContext)();
    if (audioContext.state === 'suspended') {
      try {
        await audioContext.resume();
      } catch (e) {
        console.warn('AudioContext resume failed:', e);
      }
    }
    const destination = audioContext.createMediaStreamDestination();
    this.audioDestination = destination;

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

    // System sound (Windows loopback) — captures device audio/speakers
    if (includeSystem) {
      // 1. First priority: Use loopback audio track from activeStream if available
      const activeAudioTracks = this.activeStream ? this.activeStream.getAudioTracks() : [];
      if (activeAudioTracks.length > 0 && activeAudioTracks[0].readyState === 'live') {
        sysAudioStream = new MediaStream([activeAudioTracks[0]]);
        const sysSource = audioContext.createMediaStreamSource(sysAudioStream);
        sysSource.connect(destination);
        console.log('[CaptureEngine] System audio (from activeStream) connected:', activeAudioTracks[0].label);
      } else {
        // 2. Fallback: Acquire standalone loopback stream
        try {
          const screenId = (this.selectedSourceId && String(this.selectedSourceId).startsWith('screen:'))
            ? this.selectedSourceId
            : options.screenSourceId;
          sysAudioStream = await window.AudioMeterManager.acquireSystemAudio(screenId);
          if (sysAudioStream) {
            this.sysAudioStream = sysAudioStream;
            const sysSource = audioContext.createMediaStreamSource(sysAudioStream);
            sysSource.connect(destination);
            console.log('[CaptureEngine] System audio (loopback fallback) connected:', sysAudioStream.getAudioTracks()[0].label);
          } else {
            console.warn('[CaptureEngine] System audio requested but no loopback track could be opened');
          }
        } catch (e) {
          console.warn('System audio capture unavailable:', e);
        }
      }
    }
    this.mixAudioContext = audioContext;

    // Attach VU meters
    if (this.audioMeter) {
      this.audioMeter.attachStreams(sysAudioStream, micStream);
    }

    const combinedTracks = [];

    // Video Pipeline: Following Bandicam Direct Hardware Capture rules:
    // For 'screen', 'window', and 'game' modes, capture directly from the native GPU desktop/window video track.
    // This runs completely independent of the DOM, avoids all renderer throttling when the app window is hidden/minimized,
    // and guarantees 100% fluid, buttery-smooth motion with zero CPU/GPU frame pooling overhead.
    if (this.activeStream && this.activeStream.getVideoTracks().length > 0 && options.mode !== 'audio') {
      const nativeVideoTrack = this.activeStream.getVideoTracks()[0];
      const targetBounds = options.targetBounds || this.targetBounds;

      if (this.cursorRenderer) {
        this.cursorRenderer.setConfig({
          clickEffect: options.clickEffect,
          pointerLocator: options.pointerLocator,
          cursorHighlight: options.cursorHighlight,
          cursorHighlightColor: options.cursorHighlightColor,
          cursorHighlightSize: options.cursorHighlightSize
        });
      }

      const isWindowSource = options.mode !== 'rectangle' && typeof this.selectedSourceId === 'string' && this.selectedSourceId.startsWith('window:');
      if (isWindowSource && this.cursorRenderer && this.cursorRenderer.hasActiveEffects()) {
        try {
          combinedTracks.push(this.createWindowEffectsPipeline(nativeVideoTrack));
          console.log('[CaptureEngine] Window cursor/click effects compositing pipeline active');
        } catch (err) {
          console.warn('[CaptureEngine] Window effects pipeline fallback to direct track:', err);
          combinedTracks.push(nativeVideoTrack);
        }
      } else if (options.mode !== 'rectangle' || !targetBounds) {
        console.log(`[CaptureEngine] Direct Hardware Video Stream (Bandicam Mode) active for: ${options.mode}`);
        combinedTracks.push(nativeVideoTrack);
      } else {
        // Targeted Rectangle Cropping: Crops out frame borders and top header cleanly via WebCodecs
        try {
          combinedTracks.push(this.createFramePipeline(nativeVideoTrack, targetBounds, fps));
          console.log(`[CaptureEngine] Rectangle cropping pipeline active (mode=${options.mode}, fps=${fps})`);
        } catch (err) {
          console.warn('[CaptureEngine] Frame pipeline fallback to direct track:', err);
          combinedTracks.push(nativeVideoTrack);
        }
      }
    }

    // Only attach audio if an audio source was successfully opened and connected
    const hasAudioConnected = !!(micStream || sysAudioStream);
    if ((includeMic || includeSystem) && hasAudioConnected) {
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

    if (options.targetBounds) {
      this.targetBounds = options.targetBounds;
    }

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

    // Companion isolated audio recorder: Captures pristine audio track from destination.stream
    // to enable 100% reliable post-video speech energy analysis and transcription
    this.audioChunks = [];
    if (hasAudioTrack && this.audioDestination && this.audioDestination.stream.getAudioTracks().length > 0) {
      try {
        const audioStream = new MediaStream(this.audioDestination.stream.getAudioTracks());
        const audioMime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
          ? 'audio/webm;codecs=opus'
          : (MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '');
        this.audioRecorder = audioMime ? new MediaRecorder(audioStream, { mimeType: audioMime }) : new MediaRecorder(audioStream);
        this.audioRecorder.ondataavailable = (event) => {
          if (event.data && event.data.size > 0) {
            this.audioChunks.push(event.data);
          }
        };
        this.audioRecorder.start(1000);
      } catch (e) {
        console.warn('[CaptureEngine] Audio-only companion recorder warning:', e);
        this.audioRecorder = null;
      }
    } else {
      this.audioRecorder = null;
    }

    // Bandicam Rule: Continuous chunk delivery every 1000ms ensures accurate real-time file size and memory safety
    this.mediaRecorder.start(1000);

    this.startTimer(onTick);
  }

  pauseRecording() {
    if (!this.isRecording || this.isPaused) return;
    this.mediaRecorder.pause();
    if (this.audioRecorder && this.audioRecorder.state === 'recording') {
      try { this.audioRecorder.pause(); } catch (_) {}
    }
    this.isPaused = true;
    this.pauseStartTime = Date.now();
  }

  resumeRecording() {
    if (!this.isRecording || !this.isPaused) return;
    this.mediaRecorder.resume();
    if (this.audioRecorder && this.audioRecorder.state === 'paused') {
      try { this.audioRecorder.resume(); } catch (_) {}
    }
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
        // Stop audio companion recorder and pack audio buffer
        let audioBlob = null;
        let audioBuffer = null;
        if (this.audioRecorder && this.audioRecorder.state !== 'inactive') {
          await new Promise((resAudio) => {
            this.audioRecorder.onstop = async () => {
              try {
                const aMime = this.audioRecorder.mimeType || 'audio/webm';
                audioBlob = new Blob(this.audioChunks, { type: aMime });
                audioBuffer = await audioBlob.arrayBuffer();
              } catch (ae) {
                console.warn('[CaptureEngine] Audio packing warning:', ae);
              }
              resAudio();
            };
            try { this.audioRecorder.stop(); } catch (_) { resAudio(); }
          });
        }

        // Stop render-independent frame pipeline
        this.stopFramePipeline();

        // Release mic tracks
        if (this.micStream) {
          this.micStream.getTracks().forEach(t => t.stop());
          this.micStream = null;
        }
        if (this.sysAudioStream) {
          this.sysAudioStream.getTracks().forEach(t => t.stop());
          this.sysAudioStream = null;
        }
        if (this.mixAudioContext) {
          try { this.mixAudioContext.close(); } catch (_) {}
          this.mixAudioContext = null;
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
          durationSec: wallDurationSec,
          audioBlob,
          audioBuffer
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

  async captureScreenshot(videoElement, mode) {
    let sourceElement = videoElement;
    const effectiveMode = mode || this.captureMode;

    // Fallback: If videoElement lacks dimensions but activeStream has a live video track,
    // load it temporarily to extract the frame.
    if ((!sourceElement || !sourceElement.videoWidth) && this.activeStream) {
      const tracks = this.activeStream.getVideoTracks();
      if (tracks.length > 0 && tracks[0].readyState === 'live') {
        const tempVideo = document.createElement('video');
        tempVideo.muted = true;
        tempVideo.playsInline = true;
        tempVideo.srcObject = new MediaStream([tracks[0]]);
        await new Promise((resolve) => {
          let resolved = false;
          const done = () => {
            if (!resolved) {
              resolved = true;
              resolve();
            }
          };
          tempVideo.onloadedmetadata = () => {
            tempVideo.play().then(done).catch(done);
          };
          setTimeout(done, 350);
        });
        if (tempVideo.videoWidth) {
          sourceElement = tempVideo;
        }
      }
    }

    if (!sourceElement || !sourceElement.videoWidth) {
      throw new Error('No active video feed for screenshot.');
    }

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');

    if (effectiveMode === 'rectangle' && this.targetBounds) {
      const baseW = this.targetBounds.displayWidth || window.screen.width || sourceElement.videoWidth;
      const baseH = this.targetBounds.displayHeight || window.screen.height || sourceElement.videoHeight;
      const sx = sourceElement.videoWidth / baseW;
      const sy = sourceElement.videoHeight / baseH;

      const boundX = (this.targetBounds.localX !== undefined) ? this.targetBounds.localX : this.targetBounds.x;
      const boundY = (this.targetBounds.localY !== undefined) ? this.targetBounds.localY : this.targetBounds.y;
      const boundW = (this.targetBounds.localWidth !== undefined) ? this.targetBounds.localWidth : this.targetBounds.width;
      const boundH = (this.targetBounds.localHeight !== undefined) ? this.targetBounds.localHeight : this.targetBounds.height;

      const rawLeft = Math.max(0, boundX);
      const rawTop = Math.max(0, boundY);
      const rawRight = Math.min(baseW, boundX + boundW);
      const rawBottom = Math.min(baseH, boundY + boundH);

      const even = (v) => Math.max(0, Math.floor(v / 2) * 2);
      const cropX = even(rawLeft * sx);
      const cropY = even(rawTop * sy);
      const cropW = even(Math.min((rawRight - rawLeft) * sx, sourceElement.videoWidth - cropX));
      const cropH = even(Math.min((rawBottom - rawTop) * sy, sourceElement.videoHeight - cropY));

      canvas.width = Math.max(16, cropW);
      canvas.height = Math.max(16, cropH);
      ctx.drawImage(sourceElement, cropX, cropY, cropW, cropH, 0, 0, canvas.width, canvas.height);
    } else {
      canvas.width = sourceElement.videoWidth;
      canvas.height = sourceElement.videoHeight;
      ctx.drawImage(sourceElement, 0, 0, canvas.width, canvas.height);
    }

    return canvas.toDataURL('image/png');
  }
}

window.CaptureEngine = CaptureEngine;
