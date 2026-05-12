class AudioManager {
  constructor() {
    this.audioContext = null;
    this.analyser = null;
    this.microphone = null;
    this.dataArray = null;
    this.isActive = false;
    this.onVolume = null;
    this.threshold = 0.05;
    this.smoothing = 0.3;
    this.smoothedVolume = 0;
    this.rafId = null;
  }

  async start() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.audioContext = new AudioContext();
      const source = this.audioContext.createMediaStreamSource(stream);
      this.analyser = this.audioContext.createAnalyser();
      this.analyser.fftSize = 256;
      source.connect(this.analyser);
      this.dataArray = new Uint8Array(this.analyser.frequencyBinCount);
      this.microphone = stream;
      this.isActive = true;
      this.loop();
    } catch (err) {
      console.error('Microphone access denied:', err);
      throw err;
    }
  }

  stop() {
    this.isActive = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.microphone) {
      this.microphone.getTracks().forEach((t) => t.stop());
      this.microphone = null;
    }
    if (this.audioContext) {
      this.audioContext.close();
      this.audioContext = null;
    }
  }

  loop() {
    if (!this.isActive) return;
    this.analyser.getByteTimeDomainData(this.dataArray);

    let sum = 0;
    for (let i = 0; i < this.dataArray.length; i++) {
      const val = (this.dataArray[i] - 128) / 128;
      sum += val * val;
    }
    const rms = Math.sqrt(sum / this.dataArray.length);

    let volume = Math.min(1, rms * 3);
    volume = volume < this.threshold ? 0 : volume;

    this.smoothedVolume = this.smoothedVolume * this.smoothing + volume * (1 - this.smoothing);

    if (this.onVolume) {
      this.onVolume(this.smoothedVolume);
    }

    this.rafId = requestAnimationFrame(() => this.loop());
  }

  getVolume() {
    return this.smoothedVolume;
  }
}
