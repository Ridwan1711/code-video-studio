/**
 * Episode script. Every time is a cue on a narration word (see storyboard.json after `npm run tts`):
 *   "word", "word#2", "s3/word", "word+6", "word>" (end of word), "s3" (scene start), "end-40".
 * Replace the placeholder cues ("s2", "s3", ...) with real words once the narration exists.
 */
import type { ExplainerScript, V3 } from "./mx";

const HOOK = { pos: [4.5, 3.2, 7.5] as V3, look: [0, 0.6, 0] as V3, fov: 50 };

export const SCRIPT: ExplainerScript = {
  extraFrames: 50,
  title: { lines: ["BAGAIMANA X", "BEKERJA?"], highlight: ["X"], sub: "ANGKA YANG BIKIN KAGET", show: [[0, "s2-20"], ["end-34", "end+200"]] },
  counter: { label: ["PUTARAN", "/ MENIT"], real: 600 },
  speed: [
    { at: 0, slow: 1 },
    { at: "s1+120", slow: 16, ramp: 50 },
    { at: "s5", slow: 8, ramp: 8 },
    { at: "s5+40", slow: 4, ramp: 8 },
    { at: "s5+80", slow: 2, ramp: 8 },
    { at: "s5+120", slow: 1, ramp: 8 },
  ],
  camera: [
    { at: 0, ...HOOK, drift: 0 },
    { at: "s2", dur: 50, pos: [2.5, 2.0, 4.0], look: [-0.5, 0.5, 0], fov: 46 },
    { at: "s3", dur: 50, pos: [-2.5, 2.2, 4.0], look: [0.6, 0.5, 0], fov: 46 },
    { at: "s4", dur: 50, pos: [0, 4.5, 4.5], look: [0, 0.8, 0], fov: 46 },
    { at: "s5", dur: 60, pos: [5.5, 4.0, 8.5], look: [0, 0.6, 0], fov: 50 },
    { at: "end-40", dur: 38, ...HOOK, drift: 0 },
  ],
  chapters: [
    { n: 1, text: "PERTANYAAN SATU?", from: "s2", to: "s3-8" },
    { n: 2, text: "PERTANYAAN DUA?", from: "s3", to: "s4-8" },
    { n: 3, text: "PERTANYAAN TIGA?", from: "s4", to: "s5-8" },
    { text: "SEMUANYA BARENG", from: "s5", to: "end-40" },
  ],
  callouts: [
    { text: "GIGI BESAR", at: [-0.55, 0.6, 0], from: "s2+20", to: "s3", dx: -150, dy: -120 },
    { text: "GIGI KECIL", at: [0.62, 0.6, 0], from: "s3+20", to: "s4", dx: 150, dy: -120 },
  ],
  pops: [{ text: "KLIK!", at: "s2+30", x: 540, y: 800, sfx: "sfx/tick.wav", volume: 0.6 }],
  gauge: {
    from: "s5",
    to: "end-40",
    marks: ["1/16", "1/8", "1/4", "1/2", "1"],
    label: ["PUTARAN", "/ DETIK"],
    value: (slow) => 1 - Math.log2(slow) / 4,
    number: (slow) => (10 / slow).toFixed(1),
  },
  sfx: [{ at: "s2", file: "sfx/pop.wav", volume: 0.4 }],
  music: { file: "bgm/chiptune.wav", volume: 0.2, duck: 0.5 },
  captions: { maxWords: 3, top: 1610 },
};
