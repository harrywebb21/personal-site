let context: AudioContext | undefined;
let enabled = false;

export function soundEnabled() {
  try { enabled = localStorage.getItem('arcade-sound') === 'on'; } catch { /* Storage is optional. */ }
  return enabled;
}

export function setSound(value: boolean) {
  enabled = value;
  try { localStorage.setItem('arcade-sound', value ? 'on' : 'off'); } catch { /* Storage is optional. */ }
}

export function playSound(kind: 'move' | 'confirm' = 'move') {
  if (!enabled) return;
  try {
    context ??= new AudioContext();
    if (context.state === 'suspended') void context.resume();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const now = context.currentTime;
    oscillator.type = 'triangle';
    oscillator.frequency.setValueAtTime(kind === 'move' ? 420 : 620, now);
    oscillator.frequency.exponentialRampToValueAtTime(kind === 'move' ? 620 : 1040, now + 0.07);
    gain.gain.setValueAtTime(0.035, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(now);
    oscillator.stop(now + 0.11);
  } catch { /* Navigation never depends on audio support. */ }
}
