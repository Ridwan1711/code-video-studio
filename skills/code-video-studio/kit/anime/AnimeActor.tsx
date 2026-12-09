/**
 * <AnimeActor name="budi">: an AnimeCharacter driven by storyboard beats, the anime twin of <Actor>.
 *
 *   { "on": "agensi", "actor": "budi", "mood": "smug", "pose": "point" }
 *   { "on": "ha", "actor": "rina", "mood": "shocked", "fx": "sweat" }
 *
 * Moods are the same names the stickman uses ("happy", "smug", "excited"...) plus the anime
 * ones ("deadpan", "sparkle", "chibi", "blush", "joy"). Recurring cast names (budi, rina, dedi,
 * ujang, andi, lilis, haris) wear their anime look and name tag automatically.
 */
import React from "react";
import { useCurrentFrame } from "remotion";
import { useBeatsOptional } from "../core/beats";
import { useSceneOptional } from "../core/timeline";
import { AnimeCharacter, AnimeCharacterProps } from "./AnimeCharacter";
import { ANIME_CAST, AnimeFx, AnimePose } from "./anime";

export interface AnimeActorProps extends AnimeCharacterProps {
  name: string;
  /** Speaker id for lip flap (default: name). */
  speaker?: string;
  /** Talk on untagged single-voice narration too. */
  narrator?: boolean;
}

const POSES = new Set<string>(["idle", "wave", "point", "pointUp", "celebrate", "cheer", "offer", "present", "hold", "think", "shrug", "facepalm", "crossed", "hips", "scared"]);
const asPose = (p?: string): AnimePose | undefined => (p && POSES.has(p) ? (p as AnimePose) : undefined);

export const AnimeActor: React.FC<AnimeActorProps> = (input) => {
  const frame = useCurrentFrame();
  const beats = useBeatsOptional();
  const scene = useSceneOptional();
  const { name, speaker, narrator, ...rest } = input;
  const look = rest.look ?? (name.split(".")[0] in ANIME_CAST ? (name.split(".")[0] as keyof typeof ANIME_CAST) : undefined);

  const st = beats?.actor(name, frame, { x: rest.x ?? 0, pose: rest.pose, mood: typeof rest.expression === "string" ? rest.expression : undefined, facing: rest.facing });
  const sceneNarrator = (scene?.meta?.narrator ?? scene?.story?.narrator) as string | undefined;
  const isNarrator = narrator ?? sceneNarrator === name;
  const talking = rest.talking !== undefined ? rest.talking : { speaker: speaker ?? name.split(".")[0], narrator: isNarrator };

  if (!st) return <AnimeCharacter {...rest} look={look} talking={talking} />;

  const fx: AnimeFx[] = [...(rest.fx ?? []), ...((Array.isArray(st.fx) ? st.fx : st.fx ? [st.fx] : []) as AnimeFx[])];
  return (
    <AnimeCharacter
      {...rest}
      look={look}
      x={st.x}
      pose={asPose(st.pose) ?? rest.pose}
      poseFrom={asPose(st.poseFrom)}
      poseAt={st.poseAt}
      expression={st.mood ?? rest.expression}
      expressionAt={st.reactAt ?? rest.expressionAt}
      facing={st.facing ?? rest.facing}
      reactAt={st.reactAt}
      hopAt={st.hopAt}
      fx={fx}
      talking={talking}
    />
  );
};
