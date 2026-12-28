/**
 * Mobile-friendly audio controller for Hitster Bingo.
 * Handles iOS/Android autoplay unlock, mute/unmute, and synced round playback.
 */
class AudioController {
  private audio: HTMLAudioElement;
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
    if (this.unlocked) return;
    this.unlocked = true;
    // Play a tiny silent wav data URI to unlock audio element on iOS/Android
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
    if (!muted && this.currentSrc && this.audio.paused) {
      this.tryPlay();
    }
    if (muted) {
      this.setBlocked(false);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public playTrack(url: string, offsetSeconds = 0): void {
    const isSame = this.currentSrc === url;
    this.currentSrc = url;
    this.audio.muted = this.muted;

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
    this.currentSrc = null;
    this.audio.pause();
    this.audio.currentTime = 0;
    this.setBlocked(false);
  }

  public pause(): void {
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
}

export const audioController = new AudioController();
