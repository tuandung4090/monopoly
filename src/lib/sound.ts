import { SoundEventName } from "@/types/game";

class SoundManager {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  public muted = false;

  private getCtx(): AudioContext | null {
    if (typeof window === "undefined" || this.muted) return null;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const bufferSize = Math.floor(ctx.sampleRate * 0.2);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  private diceClack(delay: number, intensity = 1, pitchShift = 1) {
    const ctx = this.getCtx();
    if (!ctx) return;
    try {
      const t = ctx.currentTime + delay;

      const noise = ctx.createBufferSource();
      noise.buffer = this.getNoiseBuffer(ctx);

      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(
        (1900 + Math.random() * 1100) * pitchShift,
        t
      );
      filter.Q.setValueAtTime(3.4, t);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.24 * intensity, t);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.038);

      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(ctx.destination);
      noise.start(t);
      noise.stop(t + 0.042);

      const osc = ctx.createOscillator();
      const oGain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime((340 + Math.random() * 160) * pitchShift, t);
      osc.frequency.exponentialRampToValueAtTime(98, t + 0.045);

      oGain.gain.setValueAtTime(0.15 * intensity, t);
      oGain.gain.exponentialRampToValueAtTime(0.001, t + 0.048);

      osc.connect(oGain);
      oGain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.05);
    } catch {}
  }

  private beep(
    freq: number,
    duration: number,
    type: OscillatorType = "sine",
    delay = 0,
    gainVal = 0.12
  ) {
    const ctx = this.getCtx();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime + delay);
      gain.gain.setValueAtTime(gainVal, ctx.currentTime + delay);
      gain.gain.exponentialRampToValueAtTime(
        0.001,
        ctx.currentTime + delay + duration
      );
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + delay);
      osc.stop(ctx.currentTime + delay + duration);
    } catch {}
  }

  // Tiếng bước nhảy "pốc" chuẩn video Richup.io khi quân cờ lướt qua từng ô
  private playStepHop(stepIndex = 0) {
    const ctx = this.getCtx();
    if (!ctx) return;
    try {
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      const base = 310 + (stepIndex % 10) * 18;
      osc.frequency.setValueAtTime(base, t);
      osc.frequency.exponentialRampToValueAtTime(base * 1.75, t + 0.05);

      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.065);
    } catch {}
  }

  private playRealisticDiceRoll(isDouble = false) {
    const shakeTimes = [0, 0.045, 0.095, 0.14, 0.195, 0.25, 0.31];
    shakeTimes.forEach((t, i) => {
      this.diceClack(t, 0.65 + (i % 2) * 0.25, 1.15);
    });
    this.diceClack(0.38, 1.0, 0.92);
    this.diceClack(0.46, 0.72, 0.98);
    this.diceClack(0.53, 0.45, 1.05);

    if (isDouble) {
      [587, 784, 988, 1175, 1568].forEach((f, idx) => {
        this.beep(f, 0.18, "triangle", 0.5 + idx * 0.06, 0.13);
      });
    }
  }

  playStep(stepIndex = 0) {
    if (this.muted) return;
    this.playStepHop(stepIndex);
  }

  playClick() {
    if (this.muted) return;
    this.beep(480, 0.045, "sine", 0, 0.09);
  }

  play(name: SoundEventName) {
    if (this.muted) return;
    switch (name) {
      case "dice":
        this.playRealisticDiceRoll(false);
        break;
      case "double":
        this.playRealisticDiceRoll(true);
        break;
      case "step":
        this.playStepHop(0);
        break;
      case "turn":
        // Chuông êm khi chuyển lượt (giống giây 00:04, 00:15 trong video)
        this.beep(440, 0.09, "sine", 0, 0.11);
        this.beep(587.33, 0.16, "sine", 0.075, 0.13);
        break;
      case "pass_start":
        [587, 740, 880, 1175].forEach((f, i) =>
          this.beep(f, 0.14, "sine", i * 0.07, 0.12)
        );
        break;
      case "jail":
        this.beep(440, 0.18, "sawtooth", 0, 0.09);
        this.beep(311, 0.22, "sawtooth", 0.18, 0.09);
        this.beep(220, 0.3, "sawtooth", 0.36, 0.1);
        break;
      case "buy":
        // Chuông ngân "Ding!" sáng trong trẻo giống hệt giây 00:03, 00:07, 00:18 trong video
        this.beep(1174.66, 0.35, "sine", 0, 0.16);
        this.beep(2349.32, 0.28, "sine", 0.015, 0.08);
        this.beep(1567.98, 0.42, "sine", 0.08, 0.14);
        break;
      case "rent":
        // Tiếng xu kim loại leng keng khi trả tiền thuê (giây 00:10 trong video)
        this.beep(2093, 0.07, "triangle", 0, 0.11);
        this.beep(2637, 0.08, "triangle", 0.055, 0.11);
        this.beep(3136, 0.14, "sine", 0.11, 0.12);
        break;
      case "coin":
        this.beep(988, 0.08, "sine", 0, 0.11);
        this.beep(1318, 0.22, "sine", 0.08, 0.12);
        break;
      case "bad":
        this.beep(280, 0.14, "sawtooth", 0, 0.09);
        this.beep(196, 0.24, "sawtooth", 0.14, 0.09);
        break;
      case "build":
        this.beep(330, 0.08, "square", 0, 0.08);
        this.beep(440, 0.1, "square", 0.08, 0.08);
        this.beep(554, 0.15, "square", 0.16, 0.09);
        break;
      case "bid":
        this.beep(620, 0.08, "triangle", 0, 0.12);
        this.beep(784, 0.1, "triangle", 0.06, 0.11);
        break;
      case "trade":
        this.beep(587, 0.09, "sine", 0, 0.11);
        this.beep(880, 0.16, "sine", 0.1, 0.12);
        break;
      case "win":
        [523, 659, 784, 1046, 1318, 1568].forEach((f, idx) =>
          this.beep(f, 0.26, "triangle", idx * 0.11, 0.15)
        );
        break;
    }
  }
}

export const sound = new SoundManager();
