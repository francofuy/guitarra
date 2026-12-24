// Junta el micrófono en bloques de 512 muestras y les pone la hora del AudioContext.
class Capture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buffer = new Float32Array(512);
    this.fill = 0;
  }

  process(inputs) {
    const input = inputs[0][0];
    if (!input) return true;
    for (let i = 0; i < input.length; i += 1) {
      this.buffer[this.fill] = input[i];
      this.fill += 1;
      if (this.fill === this.buffer.length) {
        const end = currentTime + (i + 1) / sampleRate;
        this.port.postMessage({ block: this.buffer, end });
        this.buffer = new Float32Array(512);
        this.fill = 0;
      }
    }
    return true;
  }
}
registerProcessor('capture', Capture);
