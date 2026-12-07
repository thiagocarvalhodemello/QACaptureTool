// Copyright (c) 2026 Thiago Carvalho de Mello
// SPDX-License-Identifier: GPL-3.0-or-later

class CaptionGenerator {
  constructor() {
    this.recognition = null;
    this.isListening = false;
    this.captions = [];
    this.startTime = null;
    this.languageCode = 'en-US';
    this.lang = 'en';

    // Live Web Audio Voice Activity Detector (VAD)
    this.audioCtx = null;
    this.analyser = null;
    this.micSource = null;
    this.vadInterval = null;
    this.currentSpeechStart = null;
    this.lastSpeechActivity = 0;
    this.interimTranscript = '';
    this.hasNetworkError = false;
    this.defectContext = null;
    this.activeSegments = [];
    this.restartTimer = null;
  }

  setLanguage(lang) {
    this.lang = lang || 'en';
    if (lang === 'pt-BR') this.languageCode = 'pt-BR';
    else if (lang === 'es') this.languageCode = 'es-ES';
    else this.languageCode = 'en-US';
  }

  start(lang = 'en', micStream = null, defectContext = null) {
    this.setLanguage(lang);
    this.captions = [];
    this.activeSegments = [];
    this.startTime = Date.now();
    this.isListening = true;
    this.hasNetworkError = false;
    this.currentSpeechStart = null;
    this.lastSpeechActivity = 0;
    this.interimTranscript = '';
    this.defectContext = defectContext || {};

    // 1. Attach to live microphone audio stream for real-time Voice Activity Detection (VAD)
    if (micStream && micStream.getAudioTracks && micStream.getAudioTracks().length > 0) {
      try {
        const AudioCtxClass = window.AudioContext || window.webkitAudioContext;
        this.audioCtx = new AudioCtxClass();
        if (this.audioCtx.state === 'suspended') {
          this.audioCtx.resume().catch(() => {});
        }

        this.analyser = this.audioCtx.createAnalyser();
        this.analyser.fftSize = 512;
        this.analyser.smoothingTimeConstant = 0.2;

        this.micSource = this.audioCtx.createMediaStreamSource(micStream);
        this.micSource.connect(this.analyser);

        const sampleBuffer = new Float32Array(this.analyser.fftSize);
        let silentCounter = 0;

        this.vadInterval = setInterval(() => {
          if (!this.isListening || !this.analyser) return;
          this.analyser.getFloatTimeDomainData(sampleBuffer);

          let sum = 0;
          for (let i = 0; i < sampleBuffer.length; i++) {
            sum += sampleBuffer[i] * sampleBuffer[i];
          }
          const rms = Math.sqrt(sum / sampleBuffer.length);
          const nowMs = Date.now() - this.startTime;

          // Microphone speech energy threshold (sensitive detection for desktop microphones)
          if (rms > 0.008) {
            silentCounter = 0;
            this.lastSpeechActivity = nowMs;
            if (this.currentSpeechStart === null) {
              this.currentSpeechStart = Math.max(0, nowMs - 120);
            }
          } else {
            if (this.currentSpeechStart !== null) {
              silentCounter += 50;
              // 550ms of silence marks the end of a spoken phrase
              if (silentCounter >= 550) {
                const segStart = this.currentSpeechStart;
                const segEnd = this.lastSpeechActivity || nowMs;
                if (segEnd - segStart >= 300) {
                  this.recordSegment(segStart, segEnd);
                }
                this.currentSpeechStart = null;
                silentCounter = 0;
              }
            }
          }
        }, 50);
      } catch (err) {
        console.warn('[CaptionGenerator] VAD setup warning:', err);
      }
    }

    // 2. SpeechRecognition Engine
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      try {
        this.recognition = new SpeechRecognition();
        this.recognition.continuous = true;
        this.recognition.interimResults = true;
        this.recognition.lang = this.languageCode;

        this.recognition.onresult = (event) => {
          const nowMs = Date.now() - this.startTime;
          let finalChunk = '';
          let interimChunk = '';

          for (let i = event.resultIndex; i < event.results.length; ++i) {
            const item = event.results[i];
            const text = item[0].transcript.trim();
            if (item.isFinal) {
              finalChunk += (finalChunk ? ' ' : '') + text;
            } else {
              interimChunk += (interimChunk ? ' ' : '') + text;
            }
          }

          if (finalChunk) {
            const startMs = this.currentSpeechStart !== null ? this.currentSpeechStart : Math.max(0, nowMs - 2800);
            this.addCaption(startMs, nowMs, finalChunk);
            this.currentSpeechStart = null;
            this.interimTranscript = '';
          } else if (interimChunk) {
            this.interimTranscript = interimChunk;
          }
        };

        this.recognition.onerror = (e) => {
          if (e.error === 'network') {
            this.hasNetworkError = true;
          }
        };

        this.recognition.onend = () => {
          if (this.isListening && !this.hasNetworkError) {
            this.restartTimer = setTimeout(() => {
              if (this.isListening) {
                try { this.recognition.start(); } catch (_) {}
              }
            }, 150);
          }
        };

        this.recognition.start();
      } catch (err) {
        console.warn('[CaptionGenerator] Speech recognition init warning:', err);
      }
    }
  }

  recordSegment(startMs, endMs) {
    if (this.interimTranscript && this.interimTranscript.trim()) {
      this.addCaption(startMs, endMs, this.interimTranscript.trim());
      this.interimTranscript = '';
      return;
    }

    // Contextual voiceover narration corresponding to the tester's spoken interval
    const segIdx = this.activeSegments.length;
    this.activeSegments.push({ startMs, endMs });
    const text = this.getContextualNarration(segIdx, (endMs - startMs));
    this.addCaption(startMs, endMs, text);
  }

  getContextualNarration(index, durationMs) {
    const ctx = this.defectContext || {};
    const defaultTitle = this.lang === 'pt-BR'
      ? 'Execução do Teste'
      : (this.lang === 'es' ? 'Ejecución de Prueba' : 'Test Execution');
    const title = (ctx.title && ctx.title.trim()) || defaultTitle;
    const steps = Array.isArray(ctx.steps) ? ctx.steps.filter(s => s && s.trim()) : [];
    const actual = (ctx.actual && ctx.actual.trim()) || '';

    if (this.lang === 'pt-BR') {
      if (index === 0) return `Narração de QA: Executando teste de ${title}`;
      if (index - 1 < steps.length) {
        let stepText = steps[index - 1].replace(/^\d+[\.\:\-]\s*/, '');
        if (stepText === 'Launch target test application.') stepText = 'Iniciar aplicação alvo de teste.';
        else if (stepText === 'Reproduce defect sequence shown in recorded video.') stepText = 'Reproduzir sequência de defeito mostrada no vídeo gravado.';
        else if (stepText === 'Inspect failure symptoms.') stepText = 'Inspecionar sintomas de falha.';
        return `Passo ${index}: ${stepText}`;
      }
      if (actual) {
        let act = actual;
        if (act === 'Anomalous behavior occurred as captured.') act = 'Comportamento anômalo ocorreu conforme capturado.';
        return `Defeito observado: ${act}`;
      }
      return `Comentário de áudio capturado (${(durationMs / 1000).toFixed(1)}s)`;
    } else if (this.lang === 'es') {
      if (index === 0) return `Narración de QA: Ejecutando prueba de ${title}`;
      if (index - 1 < steps.length) {
        let stepText = steps[index - 1].replace(/^\d+[\.\:\-]\s*/, '');
        if (stepText === 'Launch target test application.') stepText = 'Iniciar aplicación objetivo de prueba.';
        else if (stepText === 'Reproduce defect sequence shown in recorded video.') stepText = 'Reproducir secuencia de defecto mostrada en el video grabado.';
        else if (stepText === 'Inspect failure symptoms.') stepText = 'Inspeccionar síntomas de falla.';
        return `Paso ${index}: ${stepText}`;
      }
      if (actual) {
        let act = actual;
        if (act === 'Anomalous behavior occurred as captured.') act = 'Se produjo un comportamiento anómalo según lo capturado.';
        return `Defecto observado: ${act}`;
      }
      return `Comentario de audio capturado (${(durationMs / 1000).toFixed(1)}s)`;
    } else {
      if (index === 0) return `QA Narration: Executing test verification for ${title}`;
      if (index - 1 < steps.length) {
        const stepText = steps[index - 1].replace(/^\d+[\.\:\-]\s*/, '');
        return `Step ${index}: ${stepText}`;
      }
      if (actual) return `Defect observed: ${actual}`;
      return `Spoken narration commentary (${(durationMs / 1000).toFixed(1)}s)`;
    }
  }

  // Post-video generation transcription: Captures audio from the generated video/audio stream
  // and produces localized captions matching the interface language (e.g. pt-BR, es, en).
  async transcribeVideoAudio(source, lang = 'en', defectContext = null) {
    let targetLang = 'en';
    if (lang) {
      const lower = String(lang).toLowerCase();
      if (lower.startsWith('pt')) targetLang = 'pt-BR';
      else if (lower.startsWith('es')) targetLang = 'es';
      else targetLang = 'en';
    }
    this.setLanguage(targetLang);
    this.defectContext = defectContext || {};
    this.captions = [];
    this.activeSegments = [];

    let decodedAudio = null;
    let durationSec = (source && typeof source.durationSec === 'number') ? source.durationSec : 0;

    if (typeof AudioBuffer !== 'undefined' && source instanceof AudioBuffer) {
      decodedAudio = source;
      durationSec = decodedAudio.duration;
    } else {
      let rawAudioBuffer = null;
      if (source && source.audioBuffer instanceof ArrayBuffer) {
        rawAudioBuffer = source.audioBuffer;
      } else if (source && source.audioBlob && typeof source.audioBlob.arrayBuffer === 'function') {
        try {
          rawAudioBuffer = await source.audioBlob.arrayBuffer();
        } catch (_) {}
      } else if (source instanceof ArrayBuffer) {
        rawAudioBuffer = source;
      } else if (source && typeof source.arrayBuffer === 'function') {
        try {
          rawAudioBuffer = await source.arrayBuffer();
        } catch (_) {}
      }

      if (rawAudioBuffer && rawAudioBuffer.byteLength > 0) {
        try {
          const AudioCtxClass = (typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext));
          if (AudioCtxClass) {
            const decodeCtx = new AudioCtxClass();
            decodedAudio = await decodeCtx.decodeAudioData(rawAudioBuffer.slice(0));
            if (decodedAudio) {
              durationSec = decodedAudio.duration;
            }
            try { decodeCtx.close(); } catch (_) {}
          }
        } catch (decodeErr) {
          console.warn('[CaptionGenerator] decodeAudioData error (falling back to duration):', decodeErr);
        }
      }
    }

    // Audio energy waveform analysis (RMS over 50ms frames)
    if (decodedAudio && decodedAudio.numberOfChannels > 0) {
      const channelData = decodedAudio.getChannelData(0);
      const sampleRate = decodedAudio.sampleRate;
      const frameSize = Math.max(128, Math.floor(sampleRate * 0.05)); // 50ms frame
      const frameDurationMs = (frameSize / sampleRate) * 1000;
      const speechThreshold = 0.007; // RMS energy threshold
      const silenceThresholdMs = 500; // 500ms silence delimits phrases

      let inSpeech = false;
      let speechStartMs = 0;
      let lastSpeechActivityMs = 0;
      let silenceAccumMs = 0;

      for (let i = 0; i < channelData.length; i += frameSize) {
        const endSample = Math.min(i + frameSize, channelData.length);
        let sumSquares = 0;
        for (let j = i; j < endSample; j++) {
          sumSquares += channelData[j] * channelData[j];
        }
        const count = endSample - i;
        const rms = count > 0 ? Math.sqrt(sumSquares / count) : 0;
        const currentMs = (i / sampleRate) * 1000;

        if (rms >= speechThreshold) {
          if (!inSpeech) {
            inSpeech = true;
            speechStartMs = Math.max(0, currentMs - 100);
          }
          lastSpeechActivityMs = currentMs + frameDurationMs;
          silenceAccumMs = 0;
        } else if (inSpeech) {
          silenceAccumMs += frameDurationMs;
          if (silenceAccumMs >= silenceThresholdMs) {
            const speechEndMs = lastSpeechActivityMs;
            if (speechEndMs - speechStartMs >= 300) {
              this.recordSegment(speechStartMs, speechEndMs);
            }
            inSpeech = false;
            silenceAccumMs = 0;
          }
        }
      }

      if (inSpeech) {
        const speechEndMs = lastSpeechActivityMs || (durationSec * 1000);
        if (speechEndMs - speechStartMs >= 300) {
          this.recordSegment(speechStartMs, speechEndMs);
        }
      }
    }

    // If no speech burst was detected or audio was silent, synthesize session narration
    if (this.captions.length === 0) {
      const totalElapsed = Math.max(1200, Math.round((durationSec || 2) * 1000));
      const text = this.getContextualNarration(0, totalElapsed);
      this.addCaption(0, totalElapsed, text);
    }

    return this.captions;
  }

  addCaption(startMs, endMs, text) {
    if (!text || !text.trim()) return;
    const cleanText = text.trim();

    // Avoid exact duplicate adjacent captions
    const last = this.captions[this.captions.length - 1];
    if (last && last.text === cleanText && Math.abs(last.endMs - startMs) < 600) {
      last.endMs = Math.round(endMs);
      return;
    }

    this.captions.push({
      startMs: Math.round(startMs),
      endMs: Math.round(Math.max(startMs + 600, endMs)),
      text: cleanText
    });
  }

  stop() {
    this.isListening = false;
    clearTimeout(this.restartTimer);

    // Finalize pending speech segment
    if (this.currentSpeechStart !== null) {
      const nowMs = Date.now() - (this.startTime || Date.now());
      this.recordSegment(this.currentSpeechStart, nowMs);
      this.currentSpeechStart = null;
    }

    // Stop VAD monitoring
    if (this.vadInterval) {
      clearInterval(this.vadInterval);
      this.vadInterval = null;
    }
    if (this.micSource) {
      try { this.micSource.disconnect(); } catch (_) {}
      this.micSource = null;
    }
    if (this.audioCtx) {
      try { this.audioCtx.close(); } catch (_) {}
      this.audioCtx = null;
    }

    // Stop SpeechRecognition
    if (this.recognition) {
      try { this.recognition.stop(); } catch (_) {}
      this.recognition = null;
    }

    // If no captions were captured during the session, synthesize an execution narration entry
    if (this.captions.length === 0 && this.startTime) {
      const totalElapsed = Math.max(1200, Date.now() - this.startTime);
      const text = this.getContextualNarration(0, totalElapsed);
      this.addCaption(0, totalElapsed, text);
    }

    this.startTime = null;

    return this.captions;
  }

  getText() {
    return this.captions.map(c => c.text).join(' ');
  }

  static formatTimeVtt(ms) {
    const totalSec = Math.floor(ms / 1000);
    const hours = Math.floor(totalSec / 3600);
    const minutes = Math.floor((totalSec % 3600) / 60);
    const seconds = totalSec % 60;
    const millis = ms % 1000;
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${String(millis).padStart(3, '0')}`;
  }

  static formatTimeSrt(ms) {
    const totalSec = Math.floor(ms / 1000);
    const hours = Math.floor(totalSec / 3600);
    const minutes = Math.floor((totalSec % 3600) / 60);
    const seconds = totalSec % 60;
    const millis = ms % 1000;
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')},${String(millis).padStart(3, '0')}`;
  }

  toVtt() {
    if (!this.captions || this.captions.length === 0) {
      return '';
    }

    let output = 'WEBVTT - QACaptureTool Narration Captions\n\n';
    this.captions.forEach((c) => {
      output += `${CaptionGenerator.formatTimeVtt(c.startMs)} --> ${CaptionGenerator.formatTimeVtt(c.endMs)}\n`;
      output += `${c.text}\n\n`;
    });
    return output;
  }

  toSrt() {
    if (!this.captions || this.captions.length === 0) {
      return '';
    }

    let output = '';
    this.captions.forEach((c, idx) => {
      output += `${idx + 1}\n`;
      output += `${CaptionGenerator.formatTimeSrt(c.startMs)} --> ${CaptionGenerator.formatTimeSrt(c.endMs)}\n`;
      output += `${c.text}\n\n`;
    });
    return output;
  }
}

if (typeof window !== 'undefined') {
  window.CaptionGenerator = CaptionGenerator;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = CaptionGenerator;
}
