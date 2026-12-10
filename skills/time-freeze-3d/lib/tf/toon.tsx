import React, { createContext, useContext } from "react";
import * as THREE from "three";
import { COLORS } from "./theme";

/**
 * Cel look: 3-band toon ramp + inverted-hull ink outlines.
 * <Look rehearsal={0..1}> turns the whole world into the grey "untextured rehearsal" version:
 * every Toon fades to grey and meshes marked `missing` show the magenta checker.
 */
type LookState = { rehearsal: number };
const LookCtx = createContext<LookState>({ rehearsal: 0 });
export const Look: React.FC<{ rehearsal: number; children: React.ReactNode }> = ({ rehearsal, children }) => (
  <LookCtx.Provider value={{ rehearsal }}>{children}</LookCtx.Provider>
);
export const useLook = () => useContext(LookCtx);

let ramp: THREE.DataTexture | null = null;
export function toonRamp(): THREE.DataTexture {
  if (ramp) return ramp;
  const tones = [110, 190, 255];
  const data = new Uint8Array(tones.length * 4);
  tones.forEach((v, i) => data.set([v, v, v, 255], i * 4));
  ramp = new THREE.DataTexture(data, tones.length, 1, THREE.RGBAFormat);
  ramp.minFilter = THREE.NearestFilter;
  ramp.magFilter = THREE.NearestFilter;
  ramp.needsUpdate = true;
  return ramp;
}

const texCache = new Map<string, THREE.CanvasTexture>();
/** Cached canvas texture: draw(ctx, w, h) runs once per key. */
export function canvasTex(key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void, repeat?: [number, number]) {
  const k = `${key}|${repeat?.join("x") ?? ""}`;
  const hit = texCache.get(k);
  if (hit) return hit;
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  draw(cv.getContext("2d")!, w, h);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  texCache.set(k, t);
  return t;
}

export const checker = (repeat: [number, number] = [2, 2]) =>
  canvasTex(
    "checker",
    64,
    64,
    (c) => {
      for (let y = 0; y < 4; y++)
        for (let x = 0; x < 4; x++) {
          c.fillStyle = (x + y) % 2 ? COLORS.missing : "#151515";
          c.fillRect(x * 16, y * 16, 16, 16);
        }
    },
    repeat,
  );

const grey = new THREE.Color(COLORS.rehearsalGrey);

/** Toon material that respects <Look>. */
export const Toon: React.FC<{
  color: string;
  map?: THREE.Texture | null;
  missing?: boolean;
  emissive?: string;
  emissiveIntensity?: number;
  opacity?: number;
  side?: THREE.Side;
  /** keep `map` in the rehearsal look too (the grid floor) */
  keepMap?: boolean;
}> = ({ color, map, missing, emissive, emissiveIntensity = 1, opacity = 1, side, keepMap }) => {
  const { rehearsal } = useLook();
  // a fresh hex string each render: R3F only re-applies props whose value changed
  const c = `#${new THREE.Color(color).lerp(grey, rehearsal).getHexString()}`;
  const useChecker = missing && rehearsal > 0.5;
  const tex = useChecker ? checker() : rehearsal > 0.5 && !keepMap ? null : map ?? null;
  return (
    <meshToonMaterial
      // remount when the texture slot changes: three only recompiles the shader on a new material
      key={tex ? tex.uuid : "plain"}
      color={useChecker ? "#ffffff" : c}
      map={tex}
      gradientMap={toonRamp()}
      emissive={emissive ?? "#000000"}
      emissiveIntensity={emissiveIntensity * (1 - rehearsal)}
      transparent={opacity < 1}
      opacity={opacity}
      side={side}
    />
  );
};

/** Black back-face hull, the cheap cel outline. Put it next to the mesh with the same geometry. */
export const Ink: React.FC<{ children: React.ReactElement; width?: number }> = ({ children, width = 0.04 }) => (
  <mesh scale={1 + width}>
    {children}
    <meshBasicMaterial color={COLORS.ink} side={THREE.BackSide} />
  </mesh>
);

/**
 * A toon mesh with an outline. `geo` is a geometry element, e.g. <sphereGeometry args={[1, 32, 16]} />.
 * The outline scales around the mesh origin, so it suits centred, convex shapes.
 */
export const TM: React.FC<{
  geo: React.ReactElement;
  color: string;
  map?: THREE.Texture | null;
  outline?: number;
  missing?: boolean;
  shadow?: boolean;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number | [number, number, number];
  emissive?: string;
}> = ({ geo, color, map, outline = 0.04, missing, shadow = true, position, rotation, scale, emissive }) => (
  <group position={position} rotation={rotation} scale={scale}>
    <mesh castShadow={shadow} receiveShadow>
      {geo}
      <Toon color={color} map={map} missing={missing} emissive={emissive} />
    </mesh>
    {outline > 0 && <Ink width={outline}>{geo}</Ink>}
  </group>
);

/** Deterministic pseudo random in [0,1). */
export const rand = (seed: number) => {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
