/**
 * Mobile-friendly audio controller for Bingo Musical.
 * Handles iOS/Android autoplay unlock, mute/unmute, synced round playback,
 * and synthesized Web Audio API roulette music & celebration effects.
 */
class AudioController {
  private audio: HTMLAudioElement;
  private audioCtx: AudioContext | null = null;
  private rouletteTimers: number[] = [];
  private rouletteActiveNodes: AudioNode[] = [];
  private muted = false;
  private unlocked = false;
  private currentSrc: string | null = null;
  private blockedListeners = new Set<(blocked: boolean) => void>();
  private playingListeners = new Set<(playing: boolean) => void>();
  private isPlayingState = false;
  private isBlockedState = false;

  constructor() {
    this.audio = new Audio();
    this.audio.preload = 'auto';
    this.audio.crossOrigin = 'anonymous';

    this.audio.addEventListener('playing', () => {
      this.isPlayingState = true;
      this.setBlocked(false);
      this.emitPlaying();
    });
    this.audio.addEventListener('pause', () => {
      this.isPlayingState = false;
      this.emitPlaying();
    });
    this.audio.addEventListener('ended', () => {
      this.isPlayingState = false;
      this.emitPlaying();
    });
  }

  private emitPlaying() {
    for (const cb of this.playingListeners) cb(this.isPlayingState);
  }

  private setBlocked(val: boolean) {
    if (this.isBlockedState !== val) {
      this.isBlockedState = val;
      for (const cb of this.blockedListeners) cb(val);
    }
  }

  private ensureAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctx) return null;
    if (!this.audioCtx) {
      this.audioCtx = new Ctx();
    }
    if (this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }
    return this.audioCtx;
  }

  public onBlockedChange(cb: (blocked: boolean) => void): () => void {
    this.blockedListeners.add(cb);
    cb(this.isBlockedState);
    return () => this.blockedListeners.delete(cb);
  }

  public onPlayingChange(cb: (playing: boolean) => void): () => void {
    this.playingListeners.add(cb);
    cb(this.isPlayingState);
    return () => this.playingListeners.delete(cb);
  }

  /**
   * Must be called inside a user gesture (tap/click) to unlock iOS Safari audio.
   */
  public unlock(): void {
    this.ensureAudioContext();
    if (this.unlocked) return;
    this.unlocked = true;
    const prevSrc = this.audio.src;
    if (!prevSrc) {
      this.audio.src =
        'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
      this.audio.muted = true;
      this.audio
        .play()
        .then(() => {
          this.audio.pause();
          this.audio.currentTime = 0;
          this.audio.muted = this.muted;
        })
        .catch(() => {
          this.audio.muted = this.muted;
        });
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.audio.muted = muted;
    if (muted) {
      this.stopRouletteMusic();
      this.setBlocked(false);
    } else if (this.currentSrc && this.audio.paused) {
      this.tryPlay();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public playTrack(url: string, offsetSeconds = 0, loop = false): void {
    this.stopRouletteMusic();
    const isSame = this.currentSrc === url;
    this.currentSrc = url;
    this.audio.muted = this.muted;
    this.audio.loop = loop;

    if (!isSame) {
      this.audio.src = url;
      this.audio.load();
    }

    if (offsetSeconds > 1 && offsetSeconds < 26) {
      const applyOffset = () => {
        try {
          if (Math.abs(this.audio.currentTime - offsetSeconds) > 1.5) {
            this.audio.currentTime = offsetSeconds;
          }
        } catch {
          // ignore if not seekable yet
        }
      };
      if (this.audio.readyState >= 1) {
        applyOffset();
      } else {
        this.audio.addEventListener('loadedmetadata', applyOffset, { once: true });
      }
    } else if (!isSame) {
      this.audio.currentTime = 0;
    }

    if (!this.muted) {
      this.tryPlay();
    }
  }

  public replay(): void {
    if (!this.currentSrc) return;
    this.audio.currentTime = 0;
    if (this.muted) {
      this.setMuted(false);
    } else {
      this.tryPlay();
    }
  }

  public stop(): void {
    this.stopRouletteMusic();
    this.currentSrc = null;
    this.audio.loop = false;
    this.audio.pause();
    this.audio.currentTime = 0;
    this.setBlocked(false);
  }

  public pause(): void {
    this.stopRouletteMusic();
    this.audio.loop = false;
    this.audio.pause();
  }

  public tryPlay(): void {
    if (this.muted || !this.currentSrc) return;
    this.audio
      .play()
      .then(() => {
        this.setBlocked(false);
      })
      .catch(() => {
        this.setBlocked(true);
      });
  }

  /**
   * Upbeat disco gameshow jingle + decelerating wheel ticks + landing fanfare (~4.8s).
   * Synthesized cleanly via Web Audio API with zero network delay.
   */
  public playRouletteMusic(): void {
    this.stopRouletteMusic();
    if (this.muted) return;

    const ctx = this.ensureAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime + 0.03;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.22, now);
    master.connect(ctx.destination);
    this.rouletteActiveNodes.push(master);

    // Cheerful funky disco arpeggio notes (Hz) across ~4.65s (28 steps @ 165ms)
    const melody = [
      523.25, 659.25, 783.99, 1046.5, // C5 E5 G5 C6
      587.33, 698.46, 880.0, 1174.66, // D5 F5 A5 D6
      659.25, 783.99, 987.77, 1318.51, // E5 G5 B5 E6
      587.33, 783.99, 987.77, 1174.66, // D5 G5 B5 D6
      523.25, 659.25, 783.99, 1046.5, // C5 E5 G5 C6
      659.25, 783.99, 987.77, 1318.51, // E5 G5 B5 E6
      783.99, 987.77, 1174.66, 1567.98, // G5 B5 D6 G6 (climax!)
    ];
    const bass = [
      130.81, 130.81, 196.0, 130.81,
      146.83, 146.83, 220.0, 146.83,
      164.81, 164.81, 246.94, 164.81,
      146.83, 146.83, 196.0, 146.83,
      130.81, 130.81, 196.0, 130.81,
      164.81, 164.81, 246.94, 164.81,
      196.0, 196.0, 246.94, 196.0,
    ];

    const stepSec = 0.165;
    melody.forEach((freq, i) => {
      const t = now + i * stepSec;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.3, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + stepSec * 0.88);
      osc.connect(gain);
      gain.connect(master);
      osc.start(t);
      osc.stop(t + stepSec);
      this.rouletteActiveNodes.push(osc, gain);

      if (i % 2 === 0) {
        const bOsc = ctx.createOscillator();
        const bGain = ctx.createGain();
        bOsc.type = 'sine';
        bOsc.frequency.setValueAtTime(bass[i], t);
        bGain.gain.setValueAtTime(0.001, t);
        bGain.gain.linearRampToValueAtTime(0.38, t + 0.015);
        bGain.gain.exponentialRampToValueAtTime(0.001, t + stepSec * 1.4);
        bOsc.connect(bGain);
        bGain.connect(master);
        bOsc.start(t);
        bOsc.stop(t + stepSec * 1.5);
        this.rouletteActiveNodes.push(bOsc, bGain);
      }
    });

    // Decelerating roulette peg clicks synced to the 4.8s spin curve
    const tickTimes = [
      0.06, 0.13, 0.2, 0.28, 0.37, 0.47, 0.58, 0.7, 0.84, 0.99,
      1.16, 1.35, 1.56, 1.8, 2.07, 2.38, 2.74, 3.16, 3.65, 4.22,
    ];
    tickTimes.forEach((offset, idx) => {
      const t = now + offset;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(900 + (idx % 2) * 260, t);
      osc.frequency.exponentialRampToValueAtTime(280, t + 0.025);
      g.gain.setValueAtTime(0.15, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.03);
      osc.connect(g);
      g.connect(master);
      osc.start(t);
      osc.stop(t + 0.035);
      this.rouletteActiveNodes.push(osc, g);
    });

    // Celebratory "Ta-da!" landing chord right when the big category card appears (4.78s)
    const landTime = now + 4.78;
    const chord = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    chord.forEach((freq, idx) => {
      const t = landTime + idx * 0.035;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.28, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
      osc.connect(g);
      g.connect(master);
      osc.start(t);
      osc.stop(t + 0.65);
      this.rouletteActiveNodes.push(osc, g);
    });

    const cleanupId = window.setTimeout(() => {
      this.rouletteActiveNodes = [];
    }, 5800);
    this.rouletteTimers.push(cleanupId);
  }

  public stopRouletteMusic(): void {
    for (const id of this.rouletteTimers) {
      window.clearTimeout(id);
    }
    this.rouletteTimers = [];

    for (const node of this.rouletteActiveNodes) {
      try {
        if ('stop' in node && typeof (node as OscillatorNode).stop === 'function') {
          (node as OscillatorNode).stop();
        }
        node.disconnect();
      } catch {
        // already stopped
      }
    }
    this.rouletteActiveNodes = [];
  }

  public vibrate(pattern: number | number[]): void {
    try {
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate(pattern);
      }
    } catch {
      // ignore unsupported platforms (iOS Safari)
    }
  }

  public playCorrectSound(): void {
    this.vibrate([20, 30, 35]);
    if (this.muted) return;
    const ctx = this.ensureAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime + 0.01;
    const notes = [523.25, 659.25, 783.99]; // C5 E5 G5
    notes.forEach((freq, i) => {
      const t = now + i * 0.07;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.18, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.28);
    });
  }

  public playWrongSound(): void {
    this.vibrate(35);
    if (this.muted) return;
    const ctx = this.ensureAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime + 0.01;
    const notes = [246.94, 196.0]; // B3 -> G3 gentle descending tone
    notes.forEach((freq, i) => {
      const t = now + i * 0.11;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.14, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.25);
    });
  }

  public playMarkSound(): void {
    this.vibrate(25);
    if (this.muted) return;
    const ctx = this.ensureAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime + 0.01;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.exponentialRampToValueAtTime(990, now + 0.07);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.18, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playBingoFanfare(): void {
    this.vibrate([45, 40, 45, 40, 120]);
    if (this.muted) return;
    const ctx = this.ensureAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime + 0.02;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((freq, i) => {
      const t = now + i * 0.09;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.18, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.58);
    });
  }
}

export const audioController = new AudioController();
