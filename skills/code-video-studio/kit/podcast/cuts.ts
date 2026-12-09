import { useMemo } from "react";
import { useSceneOptional } from "../core/timeline";
import type { WordTiming } from "../core/timeline";

export type ShotKind = "wide" | number;
export interface Shot {
  from: number;
  to: number;
  /** "wide" = both on screen, number = close-up of speakers[index]. */
  shot: ShotKind;
}
export interface CutOptions {
  /** Shortest a shot may last (frames). Default 40. */
  minShot?: number;
  /** A turn shorter than this does not trigger a cut (frames). Default 36. */
  minTurn?: number;
  /** Gap that still counts as the same turn (frames). Default 14. */
  mergeGap?: number;
  /** Open on the wide shot for this many frames. Default 45. */
  establishing?: number;
  /** Long monologue: cut to a wide reaction after this many frames of one close-up, for `reaction` frames. Default 240 / 42. */
  longTurn?: number;
  reaction?: number;
}

/**
 * Auto camera cuts from word timings: the camera follows the speaker, ignores interjections, opens wide, and breaks a long
 * monologue with a short wide shot. Pure and deterministic. `speakerIndex` maps a word's speaker id to a column.
 */
export function computeShots(words: WordTiming[], speakerIndex: (id: string | undefined) => number, total: number, o: CutOptions = {}): Shot[] {
  const { minShot = 40, minTurn = 36, mergeGap = 14, establishing = 45, longTurn = 240, reaction = 42 } = o;
  // turns
  const turns: { from: number; to: number; who: number }[] = [];
  for (const w of words) {
    const who = speakerIndex(w.speaker);
    if (who < 0) continue;
    const last = turns[turns.length - 1];
    if (last && last.who === who && w.startFrame - last.to <= mergeGap) last.to = Math.max(last.to, w.endFrame);
    else turns.push({ from: w.startFrame, to: w.endFrame, who });
  }
  const shots: Shot[] = [];
  const push = (from: number, to: number, shot: ShotKind) => {
    if (to <= from) return;
    const prev = shots[shots.length - 1];
    if (prev && prev.shot === shot) prev.to = to;
    else shots.push({ from, to, shot });
  };
  push(0, Math.min(total, establishing), "wide");
  let cur: ShotKind = "wide";
  let cursor = Math.min(total, establishing);
  for (const t of turns) {
    if (t.to <= cursor) continue;
    const start = Math.max(cursor, t.from - 4); // cut just before the voice
    const len = t.to - t.from;
    if (len < minTurn && cur !== "wide") continue; // quick interjection: stay on the current shot
    const want: ShotKind = t.who;
    const prev = shots[shots.length - 1];
    if (cur !== want) {
      if (prev && start - prev.from < minShot) {
        // too soon to cut: extend previous, cut later
        const at = prev.from + minShot;
        if (at < t.to) {
          push(cursor, at, cur);
          push(at, t.to, want);
        }
      } else {
        push(cursor, start, cur);
        push(start, t.to, want);
      }
      cur = want;
    } else push(cursor, t.to, want);
    // reaction cutaway in a long monologue
    if (len > longTurn) {
      const mid = t.from + Math.round(len * 0.55);
      const last = shots[shots.length - 1];
      if (last && last.shot === want && mid - last.from > minShot && last.to - (mid + reaction) > minShot) {
        const endOld = last.to;
        last.to = mid;
        shots.push({ from: mid, to: mid + reaction, shot: "wide" });
        shots.push({ from: mid + reaction, to: endOld, shot: want });
      }
    }
    cursor = Math.max(cursor, t.to);
  }
  push(cursor, total, cur === "wide" ? "wide" : cur);
  return shots;
}

export function shotAt(shots: Shot[], frame: number): { shot: ShotKind; local: number; index: number } {
  for (let i = shots.length - 1; i >= 0; i--) if (frame >= shots[i].from) return { shot: shots[i].shot, local: frame - shots[i].from, index: i };
  return { shot: "wide", local: frame, index: 0 };
}

/** The scene's shot list, memoized. `ids` = speaker ids in column order. */
export function useShots(ids: string[], o?: CutOptions): Shot[] {
  const ctx = useSceneOptional();
  const key = ctx?.scene.id ?? "";
  return useMemo(() => {
    if (!ctx) return [{ from: 0, to: 1e9, shot: "wide" as ShotKind }];
    const idx = (id?: string) => (id ? ids.indexOf(id) : -1);
    return computeShots(ctx.scene.words, idx, ctx.scene.durationFrames, o);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ids.join("|")]);
}
