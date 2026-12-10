import React, { useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { COLORS } from "./theme";
import { TM, Toon, canvasTex, rand, useLook } from "./toon";

/** Sky gradient dome + fog + sun. Fades to the flat grey rehearsal room with <Look rehearsal>. */
export const SkyAndLight: React.FC<{ sun?: [number, number, number]; shadowSize?: number }> = ({ sun = [6, 9, 5], shadowSize = 1024 }) => {
  const { rehearsal } = useLook();
  const scene = useThree((s) => s.scene);
  const fogC = new THREE.Color(COLORS.fog).lerp(new THREE.Color("#9EA1A7"), rehearsal);
  if (!scene.fog) scene.fog = new THREE.Fog(fogC, 18, 85);
  (scene.fog as THREE.Fog).color.copy(fogC);
  const uniforms = useMemo(
    () => ({ top: { value: new THREE.Color() }, bottom: { value: new THREE.Color() } }),
    [],
  );
  uniforms.top.value.set(COLORS.skyTop).lerp(new THREE.Color("#8D9096"), rehearsal);
  uniforms.bottom.value.set(COLORS.skyHorizon).lerp(new THREE.Color("#A9ACB2"), rehearsal);
  return (
    <>
      <mesh scale={150}>
        <sphereGeometry args={[1, 32, 16]} />
        <shaderMaterial
          side={THREE.BackSide}
          depthWrite={false}
          fog={false}
          uniforms={uniforms}
          vertexShader={`varying float vY; void main(){ vY = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`}
          fragmentShader={`uniform vec3 top; uniform vec3 bottom; varying float vY; void main(){ float k = smoothstep(-0.05, 0.55, vY); gl_FragColor = vec4(mix(bottom, top, k), 1.0);\n#include <colorspace_fragment>\n}`}
        />
      </mesh>
      <hemisphereLight args={["#DDEEFF", "#7A6A48", 1.1 - 0.3 * rehearsal]} />
      <directionalLight
        position={sun}
        intensity={2.6 - 1.2 * rehearsal}
        color={rehearsal > 0.5 ? "#ffffff" : "#FFE7C2"}
        castShadow
        shadow-mapSize={[shadowSize, shadowSize]}
        shadow-camera-left={-14}
        shadow-camera-right={14}
        shadow-camera-top={14}
        shadow-camera-bottom={-14}
        shadow-camera-far={60}
        shadow-bias={-0.0006}
      />
    </>
  );
};

/** Grass field + dirt road along -z. Rehearsal: grey floor with a grid. */
export const Ground: React.FC<{ roadWidth?: number }> = ({ roadWidth = 3.4 }) => {
  const { rehearsal } = useLook();
  const grass = canvasTex(
    "grass",
    256,
    256,
    (c, w, h) => {
      c.fillStyle = COLORS.grass;
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 260; i++) {
        c.fillStyle = i % 3 ? COLORS.grassDark : "#93C45C";
        c.globalAlpha = 0.35;
        c.beginPath();
        c.ellipse(rand(i) * w, rand(i + 99) * h, 3 + rand(i + 7) * 9, 2 + rand(i + 3) * 4, 0, 0, Math.PI * 2);
        c.fill();
      }
    },
    [24, 24],
  );
  const road = canvasTex(
    "road",
    128,
    512,
    (c, w, h) => {
      c.fillStyle = COLORS.road;
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 160; i++) {
        c.fillStyle = i % 2 ? COLORS.roadDark : "#CDB693";
        c.globalAlpha = 0.45;
        c.beginPath();
        c.ellipse(rand(i + 5) * w, rand(i + 55) * h, 2 + rand(i) * 5, 1.5 + rand(i + 1) * 3, 0, 0, Math.PI * 2);
        c.fill();
      }
      c.globalAlpha = 0.5;
      c.fillStyle = COLORS.grassDark;
      c.fillRect(0, 0, 8, h);
      c.fillRect(w - 8, 0, 8, h);
    },
    [1, 10],
  );
  const grid = canvasTex(
    "grid",
    128,
    128,
    (c, w, h) => {
      c.fillStyle = COLORS.rehearsalFloor;
      c.fillRect(0, 0, w, h);
      c.strokeStyle = "#6E7177";
      c.lineWidth = 3;
      c.strokeRect(0, 0, w, h);
    },
    [80, 80],
  );
  const reh = rehearsal > 0.5;
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -40]} receiveShadow>
        <planeGeometry args={[160, 200]} />
        <Toon color={reh ? "#ffffff" : "#ffffff"} map={reh ? grid : grass} />
      </mesh>
      {!reh && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, -40]} receiveShadow>
          <planeGeometry args={[roadWidth, 200]} />
          <Toon color="#ffffff" map={road} />
        </mesh>
      )}
    </group>
  );
};

/** Low-poly tree: trunk + 3-5 leafy clumps. */
export const Tree: React.FC<{ position: [number, number, number]; seed?: number; scale?: number; missing?: boolean }> = ({
  position,
  seed = 1,
  scale = 1,
  missing,
}) => {
  const n = 3 + Math.floor(rand(seed) * 3);
  const h = 1.8 + rand(seed + 1) * 1.2;
  return (
    <group position={position} scale={scale} rotation={[0, rand(seed + 2) * 6, 0]}>
      <TM geo={<cylinderGeometry args={[0.13, 0.2, h, 7]} />} color={COLORS.trunk} position={[0, h / 2, 0]} outline={0.06} />
      {Array.from({ length: n }).map((_, i) => {
        const a = (i / n) * Math.PI * 2 + seed;
        const r = i === 0 ? 0 : 0.55 + rand(seed + i) * 0.3;
        const s = i === 0 ? 1.15 : 0.7 + rand(seed + i * 3) * 0.35;
        return (
          <TM
            key={i}
            geo={<icosahedronGeometry args={[1, 1]} />}
            color={COLORS.leaves[Math.floor(rand(seed * 7 + i) * COLORS.leaves.length)]}
            position={[Math.cos(a) * r, h + 0.5 + (i === 0 ? 0.5 : rand(seed + i * 5) * 0.4), Math.sin(a) * r]}
            scale={s}
            outline={0.035}
            missing={missing && i === 0}
          />
        );
      })}
    </group>
  );
};

/** Cottage: walls, gable roof, door, windows, chimney. */
export const House: React.FC<{ position: [number, number, number]; rotY?: number; wall?: string; roof?: string; missing?: boolean }> = ({
  position,
  rotY = 0,
  wall = COLORS.house,
  roof = COLORS.roof,
  missing,
}) => (
  <group position={position} rotation={[0, rotY, 0]}>
    <TM geo={<boxGeometry args={[4, 2.6, 3.2]} />} color={wall} position={[0, 1.3, 0]} outline={0.015} missing={missing} />
    <group position={[0, 2.6, 0]}>
      <TM geo={<cylinderGeometry args={[1.7, 1.7, 4.4, 3, 1]} />} color={roof} rotation={[0, 0, Math.PI / 2]} position={[0, 0.85, 0]} scale={[1, 1, 1.25]} outline={0.015} />
    </group>
    <TM geo={<boxGeometry args={[0.45, 1.2, 0.45]} />} color={roof} position={[1.1, 3.9, -0.4]} outline={0.04} />
    <mesh position={[0.9, 0.75, 1.61]}>
      <planeGeometry args={[0.8, 1.5]} />
      <Toon color={COLORS.wood} />
    </mesh>
    {[-1.1, 0].map((x, i) => (
      <mesh key={i} position={[x - 0.2, 1.55, 1.61]}>
        <planeGeometry args={[0.8, 0.7]} />
        <Toon color="#2B4A7A" emissive="#FFC867" emissiveIntensity={0.25} />
      </mesh>
    ))}
  </group>
);

/** Market kiosk with a striped awning: a colour anchor for the frame. */
export const Kiosk: React.FC<{ position: [number, number, number]; rotY?: number; stripe?: string; missing?: boolean }> = ({
  position,
  rotY = 0,
  stripe = "#E2483D",
  missing,
}) => {
  const tex = canvasTex(`awn-${stripe}`, 256, 64, (c, w, h) => {
    for (let i = 0; i < 8; i++) {
      c.fillStyle = i % 2 ? "#FFF6E5" : stripe;
      c.fillRect((i * w) / 8, 0, w / 8, h);
    }
  });
  return (
    <group position={position} rotation={[0, rotY, 0]}>
      <TM geo={<boxGeometry args={[2.2, 1.1, 1.2]} />} color={COLORS.wood} position={[0, 0.55, 0]} outline={0.02} missing={missing} />
      {[-1, 1].map((s) => (
        <TM key={s} geo={<cylinderGeometry args={[0.05, 0.05, 2.2, 6]} />} color={COLORS.metal} position={[s * 1.05, 1.1, 0.55]} outline={0} />
      ))}
      <mesh position={[0, 2.15, 0.35]} rotation={[-0.45, 0, 0]} castShadow>
        <boxGeometry args={[2.5, 0.06, 1.4]} />
        <Toon color="#ffffff" map={tex} missing={missing} />
      </mesh>
      {[-0.6, 0, 0.6].map((x, i) => (
        <TM key={i} geo={<sphereGeometry args={[0.18, 12, 8]} />} color={["#F2A531", "#E2483D", "#9DBB3E"][i]} position={[x, 1.25, 0.2]} outline={0.06} />
      ))}
    </group>
  );
};

export const Fence: React.FC<{ from: [number, number]; to: [number, number]; color?: string }> = ({ from, to, color = "#EFE7DA" }) => {
  const dx = to[0] - from[0];
  const dz = to[1] - from[1];
  const len = Math.hypot(dx, dz);
  const n = Math.max(2, Math.round(len / 0.9));
  const ang = Math.atan2(dx, dz);
  return (
    <group>
      {Array.from({ length: n + 1 }).map((_, i) => (
        <TM key={i} geo={<boxGeometry args={[0.12, 0.9, 0.12]} />} color={color} position={[from[0] + (dx * i) / n, 0.45, from[1] + (dz * i) / n]} outline={0.05} />
      ))}
      {[0.35, 0.7].map((y) => (
        <mesh key={y} position={[from[0] + dx / 2, y, from[1] + dz / 2]} rotation={[0, ang, 0]} castShadow>
          <boxGeometry args={[0.06, 0.1, len]} />
          <Toon color={color} />
        </mesh>
      ))}
    </group>
  );
};

export const LampPost: React.FC<{ position: [number, number, number] }> = ({ position }) => (
  <group position={position}>
    <TM geo={<cylinderGeometry args={[0.07, 0.09, 4, 8]} />} color={COLORS.metal} position={[0, 2, 0]} outline={0.04} />
    <TM geo={<sphereGeometry args={[0.25, 12, 8]} />} color="#FFF3C4" emissive="#FFDD88" position={[0, 4.1, 0]} outline={0.06} />
  </group>
);

export const Hills: React.FC = () => (
  <group>
    {[-40, -18, 6, 30, 52].map((x, i) => (
      <TM
        key={i}
        geo={<icosahedronGeometry args={[1, 1]} />}
        color={i % 2 ? "#5E8F3E" : "#6FA34A"}
        position={[x, -6, -95 - (i % 3) * 8]}
        scale={[22 + i * 2, 16 + (i % 2) * 6, 12]}
        outline={0}
        shadow={false}
      />
    ))}
  </group>
);

export const Cloud: React.FC<{ position: [number, number, number]; scale?: number; seed?: number }> = ({ position, scale = 1, seed = 1 }) => (
  <group position={position} scale={scale}>
    {Array.from({ length: 5 }).map((_, i) => (
      <TM
        key={i}
        geo={<icosahedronGeometry args={[1, 2]} />}
        color="#FFFFFF"
        position={[(i - 2) * 1.3, Math.sin(i * 1.7 + seed) * 0.4 + (i === 2 ? 0.6 : 0), rand(seed + i) * 0.6]}
        scale={1 + (i === 2 ? 0.6 : rand(seed + i * 2) * 0.4)}
        outline={0.03}
        shadow={false}
      />
    ))}
  </group>
);

/** Grey placeholder mannequin for the rehearsal beat (dot eyes, flat mouth). */
export const Dummy: React.FC<{ position: [number, number, number]; rotY?: number; missing?: boolean }> = ({ position, rotY = 0, missing }) => (
  <group position={position} rotation={[0, rotY, 0]}>
    <TM geo={<capsuleGeometry args={[0.28, 0.7, 4, 10]} />} color="#D9DADC" position={[0, 1.25, 0]} missing={missing} />
    {[-0.12, 0.12].map((x) => (
      <TM key={x} geo={<cylinderGeometry args={[0.07, 0.07, 0.9, 8]} />} color="#9A9DA2" position={[x, 0.45, 0]} outline={0.05} />
    ))}
    <TM geo={<sphereGeometry args={[0.42, 24, 16]} />} color="#ECECEC" position={[0, 2.15, 0]} outline={0.03} />
    {[-0.14, 0.14].map((x) => (
      <mesh key={x} position={[x, 2.2, 0.4]}>
        <circleGeometry args={[0.06, 12]} />
        <meshBasicMaterial color={COLORS.ink} />
      </mesh>
    ))}
    <mesh position={[0, 2.02, 0.41]}>
      <planeGeometry args={[0.16, 0.025]} />
      <meshBasicMaterial color={COLORS.ink} />
    </mesh>
  </group>
);

/** The default set: a village road receding into -z. Everything is seeded and static. */
export const Village: React.FC<{ seed?: number; rehearsal?: boolean }> = ({ seed = 3, rehearsal }) => (
  <group>
    <Ground />
    <Hills />
    <House position={[-6.2, 0, -9]} rotY={0.5} missing={rehearsal} />
    <House position={[7.5, 0, -24]} rotY={-0.6} wall="#E9D3B5" roof="#3F6FA8" />
    <Kiosk position={[4.2, 0, -12]} rotY={-0.5} missing={rehearsal} />
    <Fence from={[-2.6, 1]} to={[-2.6, -6]} />
    <Fence from={[2.6, -1]} to={[2.6, -7]} color="#D7C4A3" />
    {[-3, -11, -19, -27, -35].map((z, i) => (
      <LampPost key={i} position={[2.4, 0, z]} />
    ))}
    {Array.from({ length: 22 }).map((_, i) => {
      const side = i % 2 ? 1 : -1;
      const z = -0.5 - i * 3.1 - rand(seed + i) * 1.5;
      const x = side * (4.2 + rand(seed + i * 3) * 4.5);
      if (z < -7 && z > -11 && side < 0) return null; // keep the house clear
      return <Tree key={i} position={[x, 0, z]} seed={seed + i * 11} scale={0.9 + rand(seed + i) * 0.5} missing={rehearsal && i % 4 === 1} />;
    })}
    <Cloud position={[-14, 16, -60]} scale={2.4} seed={2} />
    <Cloud position={[12, 19, -70]} scale={3} seed={5} />
    <Cloud position={[2, 24, -90]} scale={3.5} seed={9} />
  </group>
);
