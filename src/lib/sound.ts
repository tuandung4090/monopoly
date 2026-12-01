import { SoundEventName } from "@/types/game";

class SoundManager {
  private ctx: AudioContext | null = null;
  public muted = false;

  private getCtx(): AudioContext | null {
    if (typeof window === "undefined" || this.muted) return null;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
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
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + delay);
      osc.stop(ctx.currentTime + delay + duration);
    } catch {
      // Bỏ qua nếu trình duyệt chặn tự phát âm thanh trước khi người dùng click
    }
  }

  play(name: SoundEventName) {
    if (this.muted) return;
    switch (name) {
      case "dice":
        for (let i = 0; i < 6; i++) {
          this.beep(200 + Math.random() * 280, 0.045, "triangle", i * 0.05, 0.14);
        }
        break;
      case "buy":
        this.beep(523, 0.1, "sine", 0, 0.12);
        this.beep(659, 0.12, "sine", 0.09, 0.12);
        this.beep(784, 0.18, "sine", 0.18, 0.13);
        break;
      case "coin":
        this.beep(988, 0.08, "sine", 0, 0.1);
        this.beep(1318, 0.2, "sine", 0.08, 0.11);
        break;
      case "bad":
        this.beep(280, 0.14, "sawtooth", 0, 0.08);
        this.beep(196, 0.24, "sawtooth", 0.14, 0.08);
        break;
      case "build":
        this.beep(330, 0.08, "square", 0, 0.08);
        this.beep(440, 0.1, "square", 0.08, 0.08);
        this.beep(554, 0.14, "square", 0.16, 0.08);
        break;
      case "bid":
        this.beep(620, 0.09, "triangle", 0, 0.12);
        this.beep(740, 0.08, "triangle", 0.07, 0.1);
        break;
      case "trade":
        this.beep(587, 0.09, "sine", 0, 0.1);
        this.beep(880, 0.14, "sine", 0.1, 0.11);
        break;
      case "win":
        [523, 659, 784, 1046, 1318].forEach((f, idx) =>
          this.beep(f, 0.24, "triangle", idx * 0.11, 0.14)
        );
        break;
    }
  }
}

export const sound = new SoundManager();
