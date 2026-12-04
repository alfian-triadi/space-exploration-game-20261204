// Small synthesised sounds, all WebAudio oscillators and noise — no audio files.
// The context is created on the first user gesture; before that every call is a no-op.
export function createAudio() {
  let context = null;
  let muted = false;
  let thrustNodes = null;

  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      return null;
    }
    return context;
  }

  function tone(frequency, duration, type, gainValue, slideTo) {
    const ctx = ensure();
    if (!ctx || muted) return;
    try {
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, ctx.currentTime);
      if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + duration);
      gain.gain.setValueAtTime(gainValue, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
      oscillator.connect(gain).connect(ctx.destination);
      oscillator.start();
      oscillator.stop(ctx.currentTime + duration);
    } catch {
      // Audio is decoration; a failure here never breaks the game.
    }
  }

  return {
    unlock() {
      const ctx = ensure();
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    toggleMute() {
      muted = !muted;
      if (muted) this.stopThrust();
      return muted;
    },
    isMuted() {
      return muted;
    },
    scanPing() {
      tone(880, 0.5, 'sine', 0.08, 1760);
    },
    discover() {
      tone(523.25, 0.35, 'triangle', 0.12);
      window.setTimeout(() => tone(783.99, 0.5, 'triangle', 0.12), 120);
      window.setTimeout(() => tone(1046.5, 0.7, 'triangle', 0.1), 260);
    },
    hit() {
      tone(140, 0.25, 'sawtooth', 0.12, 60);
    },
    cache() {
      tone(392, 0.2, 'sine', 0.1, 587.33);
    },
    win() {
      [523.25, 659.25, 783.99, 1046.5].forEach((frequency, index) => {
        window.setTimeout(() => tone(frequency, 0.6, 'triangle', 0.11), index * 150);
      });
    },
    startThrust() {
      const ctx = ensure();
      if (!ctx || muted || thrustNodes) return;
      try {
        const oscillator = ctx.createOscillator();
        const gain = ctx.createGain();
        oscillator.type = 'sawtooth';
        oscillator.frequency.value = 52;
        gain.gain.value = 0.0;
        gain.gain.linearRampToValueAtTime(0.035, ctx.currentTime + 0.15);
        oscillator.connect(gain).connect(ctx.destination);
        oscillator.start();
        thrustNodes = { oscillator, gain };
      } catch {
        thrustNodes = null;
      }
    },
    stopThrust() {
      if (!thrustNodes || !context) return;
      try {
        thrustNodes.gain.gain.linearRampToValueAtTime(0.0, context.currentTime + 0.1);
        thrustNodes.oscillator.stop(context.currentTime + 0.15);
      } catch {
        // Already stopped.
      }
      thrustNodes = null;
    },
  };
}
