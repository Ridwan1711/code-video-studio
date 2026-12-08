import React, { useId } from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { useSpeech } from "../core/timeline";

export type WawanPose = "explain" | "idle" | "wave" | "excited";
export type WawanMood = "happy" | "curious" | "amazed";

export interface FarmerWawanProps {
  /** Center-bottom X position in stage coordinates, or left offset when used standalone. */
  x?: number;
  y?: number;
  /** Scale multiplier (1.0 = 600x800 native viewBox). */
  scale?: number;
  /** Flip horizontally (face left instead of right). */
  flip?: boolean;
  /** Animation pose preset. */
  pose?: WawanPose;
  /** Facial expression preset. */
  mood?: WawanMood;
  /** "auto" reads lip-sync envelope from timeline.json; boolean forces talking on/off. */
  talking?: "auto" | boolean;
  /** Show the freshly harvested kangkung bundle in Wawan's left hand. */
  showKangkung?: boolean;
}

/**
 * Animated 2D Ink & Watercolor Puppet built directly from `sample/wawan.svg`.
 * Supports automatic lip-sync (from timeline.json envelope), natural eye blinks,
 * breathing, head nods, and gesturing arms — 100% pure SVG in Remotion (no Blender).
 */
export const FarmerWawan: React.FC<FarmerWawanProps> = ({
  x = 540,
  y = 1480,
  scale = 1.45,
  flip = false,
  pose = "explain",
  mood = "happy",
  talking = "auto",
  showKangkung = true,
}) => {
  const uid = useId().replace(/:/g, "");
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const speech = useSpeech();

  const t = frame / fps;
  const env =
    talking === "auto"
      ? speech.level
      : talking
      ? 0.45 + 0.35 * Math.abs(Math.sin(t * 14))
      : 0;
  const gestureEnergy = talking === "auto" ? speech.energy : env;
  const isSpeaking = talking === "auto" ? speech.speaking : env > 0.08;

  // 1. Natural breathing + excited bounce
  const breathY = Math.sin(t * 2.4) * 3.2;
  const bounceY = pose === "excited" ? -Math.abs(Math.sin(t * 7.5)) * 14 : 0;

  // 2. Head nod & subtle curious tilt
  const nodAngle =
    (isSpeaking ? Math.sin(t * 5.2) * Math.min(1, env * 2.0) * 3.2 : Math.sin(t * 1.4) * 1.2) +
    (mood === "curious" ? 5.5 : 0);

  // 3. Natural eye blink every ~105 frames
  const blinkCycle = frame % 105;
  const isBlinking = blinkCycle >= 98 && blinkCycle <= 101;

  // 4. Eyebrow offset based on mood
  const browLift = mood === "amazed" ? -5 : mood === "curious" ? -3 : isSpeaking ? -1.5 * Math.min(1, env * 2) : 0;

  // 5. Lip-sync mouth open factor (0 = warm smile, 1 = wide open talking)
  const mouthOpen = Math.min(1, env * 1.85);

  // 6. Right arm gesture rotation around shoulder pivot (204, 220)
  const rightArmRot =
    pose === "wave"
      ? -28 + Math.sin(t * 9.0) * 14
      : pose === "excited"
      ? -18 + Math.sin(t * 8.0) * 10
      : pose === "explain"
      ? Math.sin(t * 4.2) * (isSpeaking ? 9.5 : 2.2) - (isSpeaking ? 4 : 0)
      : Math.sin(t * 1.8) * 1.8;

  // 7. Left arm + kangkung subtle sway around shoulder pivot (402, 220)
  const leftArmRot = Math.sin(t * 2.2 + 1.1) * (pose === "excited" ? 5.5 : 2.0);

  // Unique gradient/pattern IDs so multiple instances never clash
  const id = (name: string) => `${uid}-${name}`;

  const sx = flip ? -scale : scale;

  return (
    <g transform={`translate(${x}, ${y + bounceY}) scale(${sx}, ${scale}) translate(-300, -775)`}>
      <defs>
        <linearGradient id={id("skin-grad")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#e8b084" />
          <stop offset="65%" stopColor="#d79667" />
          <stop offset="100%" stopColor="#c37f52" />
        </linearGradient>

        <linearGradient id={id("skin-shadow")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#b57147" stopOpacity="0.7" />
          <stop offset="100%" stopColor="#c98456" stopOpacity="0.1" />
        </linearGradient>

        <linearGradient id={id("hat-top-grad")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#e7d19f" />
          <stop offset="100%" stopColor="#c9ad74" />
        </linearGradient>
        <linearGradient id={id("hat-under-grad")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#a88c57" />
          <stop offset="100%" stopColor="#c8ad77" />
        </linearGradient>

        <pattern id={id("flannel-plaid")} width="38" height="38" patternUnits="userSpaceOnUse" patternTransform="rotate(-2)">
          <rect width="38" height="38" fill="#b7a796" />
          <rect x="0" y="0" width="17" height="38" fill="#8b8278" opacity="0.58" />
          <rect x="0" y="0" width="38" height="17" fill="#7c7369" opacity="0.48" />
          <line x1="8" y1="0" x2="8" y2="38" stroke="#362e28" strokeWidth="1.8" opacity="0.65" />
          <line x1="27" y1="0" x2="27" y2="38" stroke="#e5d7c3" strokeWidth="1.8" opacity="0.65" />
          <line x1="23" y1="0" x2="23" y2="38" stroke="#9b7b56" strokeWidth="1.2" opacity="0.6" />
          <line x1="0" y1="8" x2="38" y2="8" stroke="#362e28" strokeWidth="1.8" opacity="0.65" />
          <line x1="0" y1="27" x2="38" y2="27" stroke="#e5d7c3" strokeWidth="1.8" opacity="0.65" />
          <line x1="0" y1="23" x2="38" y2="23" stroke="#9b7b56" strokeWidth="1.2" opacity="0.6" />
        </pattern>

        <linearGradient id={id("shirt-shade")} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#2c241e" stopOpacity="0.28" />
          <stop offset="25%" stopColor="#ffffff" stopOpacity="0.06" />
          <stop offset="50%" stopColor="#2c241e" stopOpacity="0.08" />
          <stop offset="75%" stopColor="#ffffff" stopOpacity="0.08" />
          <stop offset="100%" stopColor="#2c241e" stopOpacity="0.3" />
        </linearGradient>

        <linearGradient id={id("pants-grad")} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#47473b" />
          <stop offset="35%" stopColor="#5d5c4d" />
          <stop offset="65%" stopColor="#4e4e41" />
          <stop offset="100%" stopColor="#3c3c32" />
        </linearGradient>

        <linearGradient id={id("boot-grad")} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#3a3931" />
          <stop offset="40%" stopColor="#525045" />
          <stop offset="80%" stopColor="#36352d" />
          <stop offset="100%" stopColor="#26251f" />
        </linearGradient>

        <linearGradient id={id("leaf-grad")} x1="0" y1="1" x2="1" y2="0">
          <stop offset="0%" stopColor="#48842a" />
          <stop offset="60%" stopColor="#69ab3c" />
          <stop offset="100%" stopColor="#84c44d" />
        </linearGradient>
      </defs>

      {/* Subtle grounded contact shadow */}
      <ellipse cx="305" cy="772" rx="132" ry="18" fill="#221a14" opacity="0.18" />

      <g strokeLinecap="round" strokeLinejoin="round">
        {/* === BOOTS === */}
        <g id="boots">
          <g id="boot-right">
            <path d="M227,660 L280,660 L277,728 C277,735 278,748 276,758 L230,771 C212,775 190,773 188,763 C187,753 196,746 208,741 C221,735 229,724 229,708 Z" fill={`url(#${id("boot-grad")})`} stroke="#221a14" strokeWidth={2.6} />
            <path d="M188,763 C192,772 214,775 234,770 L256,762 L276,758 L276,751 L255,756 L234,764 C214,769 194,766 189,758 Z" fill="#25241e" stroke="#221a14" strokeWidth={1.1} />
            <path d="M238,672 L238,718 C238,730 226,742 208,749" fill="none" stroke="#7d7a6c" strokeWidth={2.2} opacity={0.45} />
            <path d="M202,756 Q216,744 235,748 Q242,760 222,764 Q202,766 202,756 Z" fill="#7c664c" opacity={0.65} />
            <path d="M254,705 Q266,698 272,715 Q268,734 256,728 Z" fill="#7c664c" opacity={0.65} />
            <circle cx="248" cy="738" r="4" fill="#7c664c" opacity={0.65} />
            <circle cx="264" cy="744" r="3" fill="#7c664c" opacity={0.65} />
            <line x1="258" y1="674" x2="274" y2="674" stroke="#1b1a16" strokeWidth={1.4} />
            <line x1="262" y1="680" x2="274" y2="680" stroke="#1b1a16" strokeWidth={1.2} />
          </g>

          <g id="boot-left">
            <path d="M338,660 L391,660 L389,708 C389,724 398,736 410,742 C421,748 424,757 421,766 C417,775 394,777 374,770 L346,758 C343,748 345,735 344,724 Z" fill={`url(#${id("boot-grad")})`} stroke="#221a14" strokeWidth={2.6} />
            <path d="M345,751 L346,759 L374,771 C395,778 417,775 421,766 L421,760 C414,769 394,770 375,764 L345,751 Z" fill="#25241e" stroke="#221a14" strokeWidth={1.1} />
            <path d="M380,672 L380,718 C380,730 392,742 406,749" fill="none" stroke="#7d7a6c" strokeWidth={2.2} opacity={0.45} />
            <path d="M362,742 Q382,732 404,748 Q412,762 392,765 Q368,762 362,742 Z" fill="#7c664c" opacity={0.65} />
            <path d="M345,695 Q358,688 364,712 Q355,730 347,720 Z" fill="#7c664c" opacity={0.65} />
            <circle cx="372" cy="726" r="4.5" fill="#7c664c" opacity={0.65} />
            <circle cx="358" cy="738" r="3" fill="#7c664c" opacity={0.65} />
            <line x1="344" y1="674" x2="360" y2="674" stroke="#1b1a16" strokeWidth={1.4} />
            <line x1="344" y1="680" x2="356" y2="680" stroke="#1b1a16" strokeWidth={1.2} />
          </g>
        </g>

        {/* === PANTS === */}
        <g id="pants">
          <path d="M223,462 L389,462 L393,518 C395,555 397,582 400,606 C396,620 392,628 398,642 L334,644 C332,630 336,618 331,605 C324,578 318,548 308,522 C297,548 292,580 286,608 C282,622 287,632 284,644 L222,642 C226,628 219,618 216,605 C222,580 222,550 221,515 Z" fill={`url(#${id("pants-grad")})`} stroke="#221a14" strokeWidth={2.6} />
          <path d="M223,465 L389,465 L391,488 Q306,498 222,488 Z" fill="#2b2a22" opacity={0.45} />
          <path d="M306,466 L306,518 Q314,518 316,506" fill="none" stroke="#221a14" strokeWidth={1.8} />
          <path d="M226,568 Q254,580 286,570 M222,598 Q252,612 283,600 M232,626 Q260,634 282,624" fill="none" stroke="#221a14" strokeWidth={1.8} />
          <path d="M332,572 Q364,582 394,568 M334,600 Q366,612 396,598 M336,626 Q365,634 391,622" fill="none" stroke="#221a14" strokeWidth={1.8} />
          <path d="M223,480 Q235,492 223,505" fill="none" stroke="#221a14" strokeWidth={1.1} />
          <path d="M390,480 Q378,492 390,505" fill="none" stroke="#221a14" strokeWidth={1.1} />
          <path d="M236,545 Q250,536 258,554 Q246,570 234,560 Z" fill="#7c664c" opacity={0.65} />
          <path d="M360,564 Q378,556 384,582 Q368,595 358,580 Z" fill="#7c664c" opacity={0.65} />
          <circle cx="272" cy="592" r="5" fill="#7c664c" opacity={0.65} />
          <circle cx="348" cy="614" r="6" fill="#7c664c" opacity={0.65} />
          <path d="M216,640 C238,648 265,648 288,639 L286,663 C265,670 238,670 218,663 Z" fill="#89887b" stroke="#221a14" strokeWidth={2.6} />
          <path d="M224,655 Q254,660 282,653" fill="none" stroke="#221a14" strokeWidth={1.1} />
          <path d="M330,639 C354,648 380,648 401,640 L398,663 C378,670 352,670 332,663 Z" fill="#89887b" stroke="#221a14" strokeWidth={2.6} />
          <path d="M336,653 Q365,660 392,655" fill="none" stroke="#221a14" strokeWidth={1.1} />
        </g>

        {/* === UPPER BODY (breathing group) === */}
        <g transform={`translate(0, ${breathY})`}>
          {/* TORSO */}
          <g id="torso">
            <path d="M270,218 L342,218 L334,296 L278,296 Z" fill="#4f5546" stroke="#221a14" strokeWidth={2.6} />
            <path d="M276,225 Q306,245 336,225" fill="none" stroke="#363b2f" strokeWidth={3} />
            <path d="M275,176 L275,222 Q306,246 337,222 L337,176 Z" fill={`url(#${id("skin-grad")})`} stroke="#221a14" strokeWidth={2.6} />
            <path d="M276,184 Q306,204 336,184 L336,202 Q306,218 276,202 Z" fill={`url(#${id("skin-shadow")})`} />
            <path d="M272,184 L204,218 C196,224 195,248 208,288 L220,382 L215,468 C246,478 276,484 300,486 L305,456 L312,486 C340,484 368,476 394,468 L390,382 L404,288 C416,248 414,224 404,218 L338,184 L334,234 L306,288 L278,234 Z" fill={`url(#${id("flannel-plaid")})`} stroke="#221a14" strokeWidth={2.6} />
            <path d="M272,184 L204,218 C196,224 195,248 208,288 L220,382 L215,468 C246,478 276,484 300,486 L305,456 L312,486 C340,484 368,476 394,468 L390,382 L404,288 C416,248 414,224 404,218 L338,184 L334,234 L306,288 L278,234 Z" fill={`url(#${id("shirt-shade")})`} />
            <path d="M298,284 L318,284 L316,484 L298,484 Z" fill={`url(#${id("flannel-plaid")})`} stroke="#221a14" strokeWidth={1.8} />
            <path d="M298,284 L318,284 L316,484 L298,484 Z" fill="#2c241e" opacity={0.12} />
            <circle cx="308" cy="352" r="3.8" fill="#46403a" stroke="#221a14" strokeWidth={1.1} />
            <circle cx="307" cy="400" r="3.8" fill="#46403a" stroke="#221a14" strokeWidth={1.1} />
            <circle cx="307" cy="442" r="3.8" fill="#46403a" stroke="#221a14" strokeWidth={1.1} />
            <path d="M342,290 L388,290 L386,350 Q364,362 340,350 Z" fill={`url(#${id("flannel-plaid")})`} stroke="#221a14" strokeWidth={1.8} />
            <line x1="342" y1="302" x2="388" y2="302" stroke="#221a14" strokeWidth={1.1} />
            <path d="M274,178 L250,214 L246,232 L268,218 L298,284 L274,230 Z" fill={`url(#${id("flannel-plaid")})`} stroke="#221a14" strokeWidth={2.6} />
            <path d="M338,178 L362,214 L366,232 L344,218 L314,284 L338,230 Z" fill={`url(#${id("flannel-plaid")})`} stroke="#221a14" strokeWidth={2.6} />
            <path d="M236,396 Q266,406 296,402 M226,435 Q255,442 294,436 M320,420 Q355,428 388,418" fill="none" stroke="#221a14" strokeWidth={1.1} opacity={0.7} />
          </g>

          {/* LEFT ARM + KANGKUNG */}
          <g id="arm-left-kangkung" transform={`rotate(${leftArmRot}, 402, 220)`}>
            <path d="M402,220 C416,242 426,302 446,350 C454,370 436,404 410,400 C392,397 386,376 389,356 L418,342 L396,282" fill={`url(#${id("flannel-plaid")})`} stroke="#221a14" strokeWidth={2.6} />
            <path d="M402,220 C416,242 426,302 446,350 C454,370 436,404 410,400 C392,397 386,376 389,356 L418,342 L396,282" fill={`url(#${id("shirt-shade")})`} />
            <path d="M406,348 C414,376 426,386 436,374 L444,344 L416,334 Z" fill={`url(#${id("skin-grad")})`} stroke="#221a14" strokeWidth={1.8} />

            {showKangkung && (
              <g id="kangkung-bundle">
                <g stroke="#634426" strokeWidth={1.6} fill="none">
                  <path d="M406,328 Q382,318 358,325" />
                  <path d="M405,332 Q376,336 352,350" />
                  <path d="M408,336 Q386,352 365,376" />
                  <path d="M412,340 Q395,365 376,396" />
                  <path d="M408,344 Q398,376 390,402" />
                  <path d="M402,324 Q378,308 364,306" />
                  <path d="M404,335 Q380,348 360,362" />
                  <path d="M410,338 Q388,366 372,388" />
                  <path d="M406,330 Q375,326 355,336" stroke="#855e38" strokeWidth={1.2} />
                  <path d="M410,342 Q392,374 382,398" stroke="#855e38" strokeWidth={1.2} />
                </g>
                <g transform="translate(422, 316) rotate(-36)">
                  <rect x="-32" y="-15" width="76" height="30" rx="6" fill="#7ab849" stroke="#221a14" strokeWidth={1.8} />
                  <line x1="-30" y1="-6" x2="42" y2="-6" stroke="#221a14" strokeWidth={1.1} />
                  <line x1="-30" y1="2" x2="42" y2="2" stroke="#221a14" strokeWidth={1.1} />
                  <line x1="-30" y1="9" x2="42" y2="9" stroke="#221a14" strokeWidth={1.1} />
                </g>
                <g fill={`url(#${id("leaf-grad")})`} stroke="#221a14" strokeWidth={1.8}>
                  <path d="M452,276 Q456,220 432,184 Q470,210 478,262 Z" />
                  <path d="M466,268 Q484,218 518,194 Q500,238 480,274 Z" />
                  <path d="M472,276 Q510,242 548,225 Q522,268 484,286 Z" />
                  <path d="M474,284 Q518,266 544,264 Q516,294 480,296 Z" />
                  <path d="M476,292 Q516,292 536,310 Q502,316 472,304 Z" />
                  <path d="M468,302 Q502,318 504,344 Q482,332 460,310 Z" />
                  <path d="M446,274 Q450,236 472,216 Q472,248 462,278 Z" />
                  <path d="M460,282 Q495,254 526,246 Q502,278 468,292 Z" />
                  <path d="M462,268 L442,198 M474,268 L510,204 M478,280 L538,234 M476,294 L526,306" fill="none" stroke="#2f591a" strokeWidth={1} />
                </g>
              </g>
            )}

            <g id="hand-left">
              <path d="M416,320 C426,348 446,350 462,334 L476,308 L452,288 Z" fill={`url(#${id("skin-grad")})`} stroke="#221a14" strokeWidth={2.6} />
              <rect x="424" y="286" width="14" height="38" rx="7" transform="rotate(-38 424 286)" fill={`url(#${id("skin-grad")})`} stroke="#221a14" strokeWidth={1.8} />
              <rect x="436" y="294" width="14" height="40" rx="7" transform="rotate(-38 436 294)" fill={`url(#${id("skin-grad")})`} stroke="#221a14" strokeWidth={1.8} />
              <rect x="448" y="302" width="13.5" height="38" rx="6.5" transform="rotate(-38 448 302)" fill={`url(#${id("skin-grad")})`} stroke="#221a14" strokeWidth={1.8} />
              <rect x="458" y="310" width="12.5" height="32" rx="6" transform="rotate(-36 458 310)" fill={`url(#${id("skin-grad")})`} stroke="#221a14" strokeWidth={1.8} />
              <path d="M414,296 C418,282 434,280 442,292 L434,306 Z" fill={`url(#${id("skin-grad")})`} stroke="#221a14" strokeWidth={1.8} />
            </g>
          </g>

          {/* RIGHT ARM (GESTURING) */}
          <g id="arm-right-gesture" transform={`rotate(${rightArmRot}, 204, 220)`}>
            <path d="M204,220 C186,246 172,306 162,354 C158,376 172,404 198,402 C218,400 242,382 260,362 L238,318 L206,336 L216,274" fill={`url(#${id("flannel-plaid")})`} stroke="#221a14" strokeWidth={2.6} />
            <path d="M204,220 C186,246 172,306 162,354 C158,376 172,404 198,402 C218,400 242,382 260,362 L238,318 L206,336 L216,274" fill={`url(#${id("shirt-shade")})`} />
            <path d="M168,354 Q192,358 214,344 M218,328 L244,370" fill="none" stroke="#221a14" strokeWidth={1.8} />
            <g id="hand-right">
              <path d="M235,320 L264,280 C271,270 284,264 290,268 C295,272 292,282 284,290 L306,276 C316,270 324,278 315,286 L290,302 L318,288 C328,284 334,294 324,300 L292,315 L318,304 C328,300 332,310 322,316 L290,328 L312,320 C320,318 324,326 314,332 L254,358 Z" fill={`url(#${id("skin-grad")})`} stroke="#221a14" strokeWidth={2.6} />
              <path d="M262,322 Q272,332 280,336" fill="none" stroke="#221a14" strokeWidth={1.1} />
              <line x1="298" y1="286" x2="302" y2="292" stroke="#221a14" strokeWidth={1.1} />
              <line x1="306" y1="297" x2="309" y2="303" stroke="#221a14" strokeWidth={1.1} />
              <line x1="304" y1="312" x2="307" y2="318" stroke="#221a14" strokeWidth={1.1} />
            </g>
          </g>

          {/* HEAD RIG (nodding around neck pivot 306, 188) */}
          <g id="head-rig" transform={`rotate(${nodAngle}, 306, 188)`}>
            <g id="hat-under">
              <path d="M206,118 C202,96 244,68 304,66 C364,64 406,92 404,118 C400,154 358,164 304,164 C250,164 210,152 206,118 Z" fill={`url(#${id("hat-under-grad")})`} stroke="#221a14" strokeWidth={2.6} />
              <g stroke="#5e4926" strokeWidth={1} opacity={0.65} fill="none">
                <path d="M222,126 L242,102 M234,142 L252,114 M248,148 L260,124" />
                <path d="M388,124 L368,100 M376,140 L358,112 M360,148 L348,124" />
                <path d="M218,120 Q236,132 252,138 M390,118 Q372,130 356,138" />
              </g>
            </g>

            {/* Ears */}
            <path d="M264,120 C250,118 250,148 266,152" fill={`url(#${id("skin-grad")})`} stroke="#221a14" strokeWidth={2.6} />
            <path d="M262,128 C256,130 257,142 263,144" fill="none" stroke="#221a14" strokeWidth={1.1} />
            <path d="M348,120 C362,118 362,148 346,152" fill={`url(#${id("skin-grad")})`} stroke="#221a14" strokeWidth={2.6} />
            <path d="M350,128 C356,130 355,142 349,144" fill="none" stroke="#221a14" strokeWidth={1.1} />

            {/* Face */}
            <path d="M264,104 C264,74 348,74 348,104 L347,144 C346,174 326,192 306,192 C286,192 266,174 265,144 Z" fill={`url(#${id("skin-grad")})`} stroke="#221a14" strokeWidth={2.6} />
            <path d="M266,144 C268,172 286,190 306,190 C326,190 344,172 346,144 C340,164 326,178 306,178 C286,178 272,164 266,144 Z" fill="#b8784e" opacity={0.38} />

            {/* Hair */}
            <path d="M262,124 C256,94 278,74 306,74 C334,74 358,94 352,124 C348,110 342,102 336,96 C332,104 322,108 312,106 C306,102 300,96 294,92 C298,102 304,108 310,112 C296,112 282,108 272,102 C275,110 278,114 278,118 C270,116 265,118 262,124 Z" fill="#2c241e" stroke="#221a14" strokeWidth={2.6} />

            {/* Eyebrows */}
            <g id="eyebrows" transform={`translate(0, ${browLift})`}>
              <path d="M273,113 Q285,107 297,112" fill="none" stroke="#221a14" strokeWidth={3.2} />
              <path d="M315,112 Q327,107 339,113" fill="none" stroke="#221a14" strokeWidth={3.2} />
            </g>

            {/* Eyes (with natural auto-blink) */}
            <g id="eyes">
              {isBlinking ? (
                <>
                  <path d="M276,123 Q286,127 296,123" fill="none" stroke="#221a14" strokeWidth={2.4} />
                  <path d="M316,123 Q326,127 336,123" fill="none" stroke="#221a14" strokeWidth={2.4} />
                </>
              ) : (
                <>
                  <path d="M276,123 Q286,116 296,123 Q286,128 276,123 Z" fill="#ffffff" stroke="#221a14" strokeWidth={1.8} />
                  <circle cx="286" cy="122.5" r="3.6" fill="#221a14" />
                  <circle cx="287.2" cy="121.3" r="1.2" fill="#ffffff" />
                  <path d="M272,125 L268,124 M273,128 L269,129" stroke="#221a14" strokeWidth={1.1} />

                  <path d="M316,123 Q326,116 336,123 Q326,128 316,123 Z" fill="#ffffff" stroke="#221a14" strokeWidth={1.8} />
                  <circle cx="326" cy="122.5" r="3.6" fill="#221a14" />
                  <circle cx="327.2" cy="121.3" r="1.2" fill="#ffffff" />
                  <path d="M340,125 L344,124 M339,128 L343,129" stroke="#221a14" strokeWidth={1.1} />
                </>
              )}
            </g>

            {/* Nose & Smile Lines */}
            <g id="nose">
              <path d="M304,125 L301,142 Q306,147 312,142" fill="none" stroke="#221a14" strokeWidth={1.8} />
              <path d="M296,142 Q294,146 299,147 M316,142 Q318,146 313,147" fill="none" stroke="#221a14" strokeWidth={1.1} />
            </g>
            <path d="M281,148 Q275,158 277,168" fill="none" stroke="#221a14" strokeWidth={1.1} />
            <path d="M331,148 Q337,158 335,168" fill="none" stroke="#221a14" strokeWidth={1.1} />

            {/* Mouth (audio-driven lip-sync) */}
            <g id="mouth" transform="translate(306, 160)">
              {mouthOpen > 0.14 ? (
                <>
                  {/* Open speaking mouth cavity */}
                  <path
                    d={`M-19,-2 Q0,2 19,-2 Q15,${6 + mouthOpen * 12} 0,${7 + mouthOpen * 13} Q-15,${6 + mouthOpen * 12} -19,-2 Z`}
                    fill="#5c231c"
                    stroke="#221a14"
                    strokeWidth={1.8}
                  />
                  {/* Upper teeth */}
                  <path d="M-15,-1 Q0,2 15,-1 L13,4 Q0,6 -13,4 Z" fill="#ffffff" />
                  {/* Warm tongue hint */}
                  <ellipse cx="0" cy={5 + mouthOpen * 7} rx="9" ry={2.5 + mouthOpen * 2.5} fill="#c8655c" />
                </>
              ) : (
                <>
                  {/* Signature warm toothy smile from wawan.svg */}
                  <path d="M-21,-2 Q0,3 21,-2 Q15,12 0,12 Q-15,12 -21,-2 Z" fill="#ffffff" stroke="#221a14" strokeWidth={1.8} />
                  <line x1="-17" y1="4" x2="17" y2="4" stroke="#221a14" strokeWidth={1} />
                </>
              )}
              <path d="M-8,18 Q0,21 8,18" fill="none" stroke="#221a14" strokeWidth={1.1} />
            </g>

            {/* Top Straw Hat */}
            <g id="hat-top">
              <path d="M242,84 C264,58 286,42 304,42 C322,42 344,58 366,84 Q304,64 242,84 Z" fill={`url(#${id("hat-top-grad")})`} stroke="#221a14" strokeWidth={2.6} />
              <path d="M206,118 L201,112 L207,108 L204,101 L211,98 L210,91 L219,89 L222,82 L231,82 L238,75 C268,62 340,62 370,75 L377,82 L386,82 L390,89 L398,92 L397,99 L404,102 L401,109 L406,114 L404,118 C392,94 352,78 304,78 C256,78 218,94 206,118 Z" fill={`url(#${id("hat-top-grad")})`} stroke="#221a14" strokeWidth={1.8} />
              <path d="M286,52 L302,56 M314,48 L326,55 M266,68 L286,65 M324,65 L344,68" fill="none" stroke="#221a14" strokeWidth={1.1} />
            </g>
          </g>
        </g>
      </g>
    </g>
  );
};
