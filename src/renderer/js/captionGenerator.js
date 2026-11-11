class CaptionGenerator {
  constructor() {
    this.recognition = null;
    this.isListening = false;
    this.captions = [];
    this.startTime = null;
    this.languageCode = 'en-US';
  }

  setLanguage(lang) {
    if (lang === 'pt-BR') this.languageCode = 'pt-BR';
    else if (lang === 'es') this.languageCode = 'es-ES';
    else this.languageCode = 'en-US';
  }

  start(lang = 'en') {
    this.setLanguage(lang);
    this.captions = [];
    this.startTime = Date.now();

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      console.warn('SpeechRecognition API not supported in this runtime environment.');
      return;
    }

    try {
      this.recognition = new SpeechRecognition();
      this.recognition.continuous = true;
      this.recognition.interimResults = false;
      this.recognition.lang = this.languageCode;

      let lastTimestamp = 0;

      this.recognition.onresult = (event) => {
        const now = Date.now() - this.startTime;
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            const transcript = event.results[i][0].transcript.trim();
            if (transcript.length > 0) {
              const startMs = lastTimestamp;
              const endMs = now;
              this.captions.push({
                startMs,
                endMs,
                text: transcript
              });
              lastTimestamp = endMs + 200;
              console.log(`[Caption] (${startMs}ms - ${endMs}ms): ${transcript}`);
            }
          }
        }
      };

      this.recognition.onerror = (e) => {
        // network or permission errors
        console.warn('Speech recognition warning:', e.error);
      };

      this.recognition.onend = () => {
        // If recording is still active, restart recognition
        if (this.isListening) {
          try {
            this.recognition.start();
          } catch (_) {}
        }
      };

      this.isListening = true;
      this.recognition.start();
    } catch (err) {
      console.warn('Could not start speech recognition:', err);
    }
  }

  stop() {
    this.isListening = false;
    if (this.recognition) {
      try {
        this.recognition.stop();
      } catch (_) {}
      this.recognition = null;
    }
    return this.captions;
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
    let output = 'WEBVTT - QACaptureTool Narration Captions\n\n';
    if (this.captions.length === 0) {
      output += '00:00:00.000 --> 00:00:02.000\n[No spoken narration detected during test session]\n\n';
      return output;
    }

    this.captions.forEach((c) => {
      output += `${CaptionGenerator.formatTimeVtt(c.startMs)} --> ${CaptionGenerator.formatTimeVtt(c.endMs)}\n`;
      output += `${c.text}\n\n`;
    });
    return output;
  }

  toSrt() {
    let output = '';
    if (this.captions.length === 0) {
      output += '1\n00:00:00,000 --> 00:00:02,000\n[No spoken narration detected during test session]\n\n';
      return output;
    }

    this.captions.forEach((c, idx) => {
      output += `${idx + 1}\n`;
      output += `${CaptionGenerator.formatTimeSrt(c.startMs)} --> ${CaptionGenerator.formatTimeSrt(c.endMs)}\n`;
      output += `${c.text}\n\n`;
    });
    return output;
  }
}

window.CaptionGenerator = CaptionGenerator;
