import React from "react";
import { FONT } from "../core/theme";
import { springAt } from "../core/motion";
import { useVideoConfig } from "remotion";
import { PlaceProps, usePlacement } from "../core/Place";
import { estimateTextWidth } from "../core/text";

export interface SpeakerLowerThirdProps extends PlaceProps {
  name: string;
  role?: string;
  color?: string;
  /** Frame (local) when the bar slides in; it stays `hold` frames. */
  hold?: number;
  fontSize?: number;
}

/** Name + role bar. Slides in at `at`, leaves after `hold` frames (default 120). */
export const SpeakerLowerThird: React.FC<SpeakerLowerThirdProps> = (props) => {
  const { name, role, color = "#E4572E", hold = 120, fontSize = 52 } = props;
  const { fps } = useVideoConfig();
  const pl = usePlacement(props);
  if (!pl.visible) return null;
  const inP = springAt(pl.localFrame, 0, fps, "pop");
  const outP = Math.max(0, Math.min(1, (pl.localFrame - hold) / 10));
  const w = Math.max(estimateTextWidth(name, fontSize, 900), role ? estimateTextWidth(role, fontSize * 0.6, 700) : 0) + 90;
  const h = role ? fontSize * 1.95 : fontSize * 1.4;
  const slide = (1 - Math.min(1, inP)) * -w - outP * w;
  return (
    <g transform={pl.transform} opacity={pl.opacity * (1 - outP)}>
      <g transform={`translate(${slide} 0)`}>
        <rect width={w} height={h} rx={18} fill="#14171F" opacity={0.92} />
        <rect width={18} height={h} rx={9} fill={color} />
        <text x={44} y={fontSize * 1.05} fontFamily={FONT.display} fontWeight={900} fontSize={fontSize} fill="#fff">
          {name}
        </text>
        {role ? (
          <text x={44} y={fontSize * 1.65} fontFamily={FONT.display} fontWeight={600} fontSize={fontSize * 0.55} fill="#C9CFDC">
            {role}
          </text>
        ) : null}
      </g>
    </g>
  );
};
