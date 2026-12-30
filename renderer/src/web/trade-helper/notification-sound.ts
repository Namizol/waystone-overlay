let audioCtx: AudioContext | undefined;

/** Two short, quiet tones. */
export function playNotificationSound() {
  audioCtx ??= new AudioContext();
  const startAt = audioCtx.currentTime;

  [660, 880].forEach((frequency, i) => {
    const oscillator = audioCtx!.createOscillator();
    const gain = audioCtx!.createGain();
    const toneAt = startAt + i * 0.12;

    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.12, toneAt);
    gain.gain.exponentialRampToValueAtTime(0.001, toneAt + 0.2);
    oscillator.connect(gain).connect(audioCtx!.destination);
    oscillator.start(toneAt);
    oscillator.stop(toneAt + 0.2);
  });
}
