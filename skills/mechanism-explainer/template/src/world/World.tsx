/**
 * Starter world: two meshing gears in a glass housing. Replace with the topic's mechanism.
 * Everything that moves reads the slow-motion clock: spin(rpm).angle, or t (real seconds).
 */
import React from "react";
import { Gear, GuideArc, Shaft, SpinBlur, useMx, XRay } from "../mx";

const RPM = 600;

export const World: React.FC = () => {
  const { f, cue, spin, span } = useMx();
  const big = spin(RPM);
  const small = spin(-RPM * (24 / 12));
  const xray = Math.min(span("s2-10", "s2+10"), 1 - span("end-40", "end-20")); // glass during the explanation
  return (
    <group>
      <group position={[-0.55, 0.6, 0]} rotation={[0, 0, big.angle]}>
        <Gear teeth={24} radius={0.62} width={0.2} color="#F2C230" />
      </group>
      <group position={[0.62, 0.6, 0]} rotation={[0, 0, small.angle + 0.13]}>
        <Gear teeth={12} radius={0.34} width={0.2} color="#3AC0B0" />
      </group>
      <Shaft from={[-0.55, 0.6, -0.6]} to={[-0.55, 0.6, 0.6]} angle={big.angle} />
      <SpinBlur radius={0.66} amount={big.blur} position={[-0.55, 0.6, 0.12]} rotation={[Math.PI / 2, 0, 0]} />
      <GuideArc radius={0.85} position={[-0.55, 0.6, 0.2]} rotation={[Math.PI / 2, 0, 0]} opacity={span("s2", "s2+15") * (f < cue("s3") ? 1 : 0)} phase={(f / 24) % 1} />
      <XRay x={xray} color="#56628A" position={[0, 0.6, 0]}>
        <boxGeometry args={[2.6, 1.6, 0.9]} />
      </XRay>
      <mesh position={[0, -0.05, 0]} receiveShadow>
        <boxGeometry args={[3.4, 0.1, 1.6]} />
        <meshToonMaterial color="#3A3F5C" />
      </mesh>
    </group>
  );
};
