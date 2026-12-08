/**
 * <Actor name="budi"> — a Stickman whose state is driven by storyboard beats.
 *
 *   storyboard beats: { "on": "agensi", "actor": "budi", "look": "boss", "mood": "smug" }
 *                     { "on": "pergi", "actor": "budi", "walkTo": 1500 }
 *                     { "on": "approved", "actor": "budi", "pose": "celebrate", "hop": true }
 *
 * Props you pass are the starting state; beats change it over time with
 * blended poses, squash & stretch reactions and auto-walking legs.
 *
 * Talking: the actor's mouth moves only on words spoken by `speaker`
 * (defaults to `name`) in dialogue scenes. In single-voice narration it moves
 * if it is the scene's narrator (storyboard `"narrator": "budi"` on the scene
 * or root) or when you pass `narrator`.
 *
 * Recurring cast: an actor named like a cast look in LOOKS (budi, rina, dedi, ujang) wears that look
 * and gets its name tag unless you pass `look` / `label`, so a character looks the same every episode.
 */
import React from "react";
import { useCurrentFrame } from "remotion";
import { useBeatsOptional } from "../core/beats";
import { useSceneOptional } from "../core/timeline";
import { Fx, LOOKS, LookPreset, Legs, Mood, Pose, Stickman, StickmanProps } from "./Stickman";
import type { HeldItemName } from "./HeldItems";

export interface ActorProps extends StickmanProps {
  name: string;
  speaker?: string;
  /** Talk on untagged (single-voice) narration too. */
  narrator?: boolean;
}

/** Name tags of the recurring cast (ids match the LOOKS presets of the same name). */
export const CAST_LABELS: Record<string, string> = {
  budi: "BUDI",
  rina: "BU RINA",
  dedi: "DEDI",
  ujang: "MANG UJANG",
  andi: "ANDI",
  lilis: "BU LILIS",
  haris: "PAK HARIS",
};

export const Actor: React.FC<ActorProps> = (input) => {
  const frame = useCurrentFrame();
  const beats = useBeatsOptional();
  const scene = useSceneOptional();
  const castLook = input.name in LOOKS && input.name in CAST_LABELS ? (input.name as LookPreset) : undefined;
  const props: ActorProps = {
    ...input,
    look: input.look ?? castLook,
    label: input.label ?? (castLook ? CAST_LABELS[input.name] : undefined),
  };
  const { name, speaker, narrator, ...rest } = props;

  const st = beats?.actor(name, frame, {
    x: props.x ?? 0,
    pose: props.pose,
    mood: props.mood,
    look: props.look,
    legs: props.legs,
    facing: props.facing,
  });

  const sceneNarrator = (scene?.meta?.narrator ?? scene?.story?.narrator) as string | undefined;
  const isNarrator = narrator ?? sceneNarrator === name;
  const talking: StickmanProps["talking"] =
    props.talking !== undefined ? props.talking : { speaker: speaker ?? name, narrator: isNarrator };

  if (!st) return <Stickman {...rest} talking={talking} />;

  return (
    <Stickman
      {...rest}
      x={st.x}
      pose={(st.pose as Pose) ?? props.pose}
      mood={(st.mood as Mood) ?? props.mood}
      look={(st.look as StickmanProps["look"]) ?? props.look}
      legs={(st.legs as Legs) ?? props.legs}
      facing={st.facing ?? props.facing}
      fx={(st.fx as Fx | Fx[] | undefined) ?? props.fx}
      hold={(st.hold as HeldItemName | undefined) ?? props.hold}
      holdText={st.holdText ?? props.holdText}
      lookAt={(st.lookAt as StickmanProps["lookAt"]) ?? props.lookAt}
      poseFrom={st.poseFrom as Pose | undefined}
      poseAt={st.poseAt}
      reactAt={st.reactAt}
      hopAt={st.hopAt}
      talking={talking}
    />
  );
};
