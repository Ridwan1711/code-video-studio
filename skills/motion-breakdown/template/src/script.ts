import { DROPLET, breakdownFrames, type BreakdownScript } from "./mb";

/**
 * The whole video as data. Swap `hero` for your own (see src/mb/heroes/Droplet.tsx),
 * rewrite the copy, keep 7 chapters (or fewer) and render.
 * Durations are in frames (30 fps).
 */
const script: BreakdownScript = {
  hero: DROPLET,
  hook: {
    topTag: "Diarahkan",
    bottomTag: "Asal prompt",
    topWord: "diarahkan.",
    bottomWord: "asal jadi.",
    line: "Ide sama. Kode sama.",
    dur: 120,
  },
  claim: { pre: "Bukan soal", strike: "AI-nya", post: ".", yesPre: "Tapi soal", yesEm: "arahan.", dur: 96 },
  chapters: {
    eyebrow: "Diarahkan artinya",
    introDur: 24,
    chapterDur: 78,
    items: [
      { title: "Tampilan", sub: "& paletnya", diagram: "palette" },
      { title: "Satu momen", sub: "& kapan terjadinya", diagram: "moment" },
      {
        title: "Antisipasi",
        sub: "ancang · lepas · tenang",
        diagram: "phases",
        phases: { anticipation: "ancang", release: "lepas", settle: "tenang" },
      },
      { title: "Smear frame", sub: "cuma satu frame", sub2: "dianimasi on twos", diagram: "smear", dur: 96 },
      { title: "Arah mata", sub: "& ruang kosong", diagram: "focus" },
      { title: "Loop sempurna", diagram: "loop" },
      { title: "Yang dihindari", diagram: "avoid", avoid: ["gerak linear", "bentuk kaku"] },
    ],
  },
  stat: {
    label: "Video ini",
    badge: "100% kode",
    points: [0, 0.04, 0.1, 0.2, 0.27, 0.42, 0.5, 0.58, 0.66, 0.7, 0.8, 0.88, 0.94, 1],
    axis: ["FRAME 0", "SELESAI"],
    value: 0, // filled below with the real frame count
    unit: "frame",
    sub: "dari 1 file kode · 0 keyframe manual",
    dur: 120,
  },
  studio: {
    line: "Sekarang studio kita yang ngerjain",
    lineEm: ["ngerjain"],
    directorTag: "Sutradara",
    ideaTag: "Satu ide",
    prompt: "setetes air yang jatuh",
    recap: "arahan lengkapnya",
    crewTag: "Kru",
    crewPre: "membangun",
    crewEm: "filmnya.",
    dur: 150,
  },
  cta: { ask: "Mau skill-nya?", verb: "Komentar", keyword: "TETES", promise: "dan kami kirim", promiseBold: "linknya", dur: 120 },
  audio: { music: "bgm/upbeat.wav", musicVolume: 0.35, sfx: true },
};

script.stat!.value = breakdownFrames(script);

export const SCRIPT = script;
