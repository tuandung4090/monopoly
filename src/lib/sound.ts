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
    const shakeTimes = [0, 0.045, 0.09, 0.135, 0.185, 0.24, 0.3, 0.365];
    shakeTimes.forEach((t, i) => {
      this.diceClack(t, 0.7 + (i % 2) * 0.25, 1.18);
    });
    this.diceClack(0.43, 1.0, 0.92);
    this.diceClack(0.51, 0.72, 0.98);
    this.diceClack(0.58, 0.45, 1.05);

    if (isDouble) {
      [587, 784, 988, 1175, 1568].forEach((f, idx) => {
        this.beep(f, 0.18, "triangle", 0.52 + idx * 0.06, 0.13);
      });
    }
  }

  // Tiếng xóc đĩa / lắc bát sứ giòn rã
  playBowlShake() {
    if (this.muted) return;
    const clacks = [0, 0.05, 0.1, 0.15, 0.21, 0.27, 0.33, 0.4, 0.48, 0.56];
    clacks.forEach((t, idx) => {
      this.diceClack(t, 0.8 + (idx % 3) * 0.15, 1.25 + (idx % 2) * 0.12);
    });
  }

  // Tiếng mở bát sáng gọn
  playBowlOpen() {
    if (this.muted) return;
    this.beep(520, 0.08, "sine", 0, 0.12);
    this.beep(880, 0.16, "triangle", 0.05, 0.14);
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
        this.beep(1174.66, 0.35, "sine", 0, 0.16);
        this.beep(2349.32, 0.28, "sine", 0.015, 0.08);
        this.beep(1567.98, 0.42, "sine", 0.08, 0.14);
        break;
      case "rent":
        this.beep(2093, 0.07, "triangle", 0, 0.11);
        this.beep(2637, 0.08, "triangle", 0.055, 0.11);
        this.beep(3136, 0.14, "sine", 0.11, 0.12);
        break;
      case "coin":
        this.beep(988, 0.08, "sine", 0, 0.11);
        this.beep(1318, 0.22, "sine", 0.08, 0.12);
        break;
      case "bad":
        this.beep(280, 0.14, "sawtooth", 0, 0.08);
        this.beep(196, 0.24, "sawtooth", 0.14, 0.09);
        break;
      case "build":
        this.beep(392, 0.07, "square", 0, 0.07);
        this.beep(523, 0.09, "square", 0.07, 0.08);
        this.beep(659, 0.14, "triangle", 0.14, 0.11);
        break;
      case "bid":
        this.beep(660, 0.08, "triangle", 0, 0.12);
        break;
      case "trade":
        this.beep(587, 0.09, "sine", 0, 0.1);
        this.beep(880, 0.15, "sine", 0.09, 0.11);
        break;
      case "win":
        [523, 659, 784, 1046, 1318].forEach((f, idx) =>
          this.beep(f, 0.24, "triangle", idx * 0.11, 0.15)
        );
        break;
    }
  }
}

export const sound = new SoundManager();
