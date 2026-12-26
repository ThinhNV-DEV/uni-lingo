import { useProgress } from "./progress";

let context: AudioContext | undefined;

const TUNES = {
  correct: [[660, 0], [880, 0.09]],
  wrong: [[220, 0], [165, 0.13]],
  win: [[523, 0], [659, 0.1], [784, 0.2], [1047, 0.32]],
} as const;

export function play(name: keyof typeof TUNES) {
  if (!useProgress.getState().sound) return;
  context ??= new AudioContext();
  for (const [frequency, delay] of TUNES[name]) {
    const at = context.currentTime + delay;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = name === "wrong" ? "triangle" : "sine";
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0.18, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + 0.25);
    osc.connect(gain).connect(context.destination);
    osc.start(at);
    osc.stop(at + 0.26);
  }
}
