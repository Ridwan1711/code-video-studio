import React from "react";
import { Burst, Dummy, Leaves, Projectile, type WorldProps } from "../tf";

/**
 * Everything that lives on WORLD time goes here (t = world seconds, frozen / rewound by the time keys).
 * The village set, sky and the narrator are drawn by <Film>.
 */
export const BURST_AT: [number, number, number] = [1.5, 0.6, -11];
export const BALL_V: [number, number, number] = [-0.6, 1.6, 16];

export const Scene: React.FC<WorldProps> = ({ t, rehearsal }) => (
  <>
    <Burst t={t} at={BURST_AT} size={1.7} />
    <Projectile t={t} from={[BURST_AT[0], BURST_AT[1] + 0.4, BURST_AT[2] + 0.8]} v={BALL_V} radius={0.42} />
    <Leaves t={t + 3} center={[0, 2.6, -3]} box={[9, 5.5, 10]} count={80} />
    {rehearsal && (
      <>
        <Dummy position={[-2.6, 0, -5.2]} rotY={0.4} />
        <Dummy position={[2.2, 0, -6.4]} rotY={-0.3} missing />
        <Dummy position={[-1.4, 0, -8.6]} rotY={0.1} missing />
        <Dummy position={[1.1, 0, -9.8]} rotY={-0.2} />
        <Dummy position={[3.4, 0, -3.2]} rotY={-0.6} missing />
      </>
    )}
  </>
);
