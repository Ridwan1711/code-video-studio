/**
 * mx materials: soft toon for solid parts, fresnel glass for x-ray shells, glow for energy.
 *
 *   <mesh><boxGeometry /><Toon color="#F28C38" /></mesh>
 *   <mesh><cylinderGeometry /><Glass opacity={0.9} /></mesh>
 *   <XRay x={xray01} color="#8C93A8">{geometry}</XRay>   // solid -> glass crossfade
 */
import React, { useMemo } from "react";
import * as THREE from "three";

let gradient: THREE.DataTexture | null = null;
/** 4-band soft toon ramp. */
export function toonGradient(): THREE.DataTexture {
  if (gradient) return gradient;
  const tones = [96, 150, 208, 255];
  const data = new Uint8Array(tones.length * 4);
  tones.forEach((v, i) => data.set([v, v, v, 255], i * 4));
  gradient = new THREE.DataTexture(data, tones.length, 1, THREE.RGBAFormat);
  gradient.minFilter = THREE.NearestFilter;
  gradient.magFilter = THREE.NearestFilter;
  gradient.needsUpdate = true;
  return gradient;
}

export const Toon: React.FC<{
  color: string;
  emissive?: string;
  emissiveIntensity?: number;
  opacity?: number;
  side?: THREE.Side;
  map?: THREE.Texture | null;
}> = ({ color, emissive, emissiveIntensity = 1, opacity = 1, side, map }) => (
  <meshToonMaterial
    color={color}
    gradientMap={toonGradient()}
    emissive={emissive ?? "#000000"}
    emissiveIntensity={emissiveIntensity}
    transparent={opacity < 1}
    opacity={opacity}
    depthWrite={opacity >= 0.999}
    side={side}
    map={map ?? null}
  />
);

const GLASS_VS = /* glsl */ `
varying vec3 vN;
varying vec3 vV;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal);
  vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;
const GLASS_FS = /* glsl */ `
uniform vec3 color;
uniform float opacity;
uniform float rim;
varying vec3 vN;
varying vec3 vV;
void main() {
  float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.2);
  vec3 c = mix(color, vec3(1.0), f * 0.55);
  gl_FragColor = vec4(c, opacity * (0.10 + f * rim));
  #include <colorspace_fragment>
}`;

/** Frosted x-ray glass: almost clear in the middle, bright at the silhouette. */
export const Glass: React.FC<{ color?: string; opacity?: number; rim?: number; side?: THREE.Side }> = ({
  color = "#BFD8FF",
  opacity = 1,
  rim = 0.85,
  side = THREE.FrontSide,
}) => {
  const uniforms = useMemo(
    () => ({ color: { value: new THREE.Color(color) }, opacity: { value: opacity }, rim: { value: rim } }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  uniforms.color.value.set(color);
  uniforms.opacity.value = opacity;
  uniforms.rim.value = rim;
  return (
    <shaderMaterial
      vertexShader={GLASS_VS}
      fragmentShader={GLASS_FS}
      uniforms={uniforms}
      transparent
      depthWrite={false}
      side={side}
    />
  );
};

/** Unlit color that ignores tone mapping (electrons, sparks, lit windows). */
export const Glow: React.FC<{ color: string; opacity?: number }> = ({ color, opacity = 1 }) => (
  <meshBasicMaterial color={color} toneMapped={false} transparent={opacity < 1} opacity={opacity} depthWrite={opacity >= 1} />
);

/**
 * One geometry drawn solid (toon) and/or as glass. x = 0 solid, 1 glass.
 * Children must be a single geometry element, e.g. <boxGeometry args={[1, 1, 1]} />.
 */
export const XRay: React.FC<
  {
    x: number;
    color: string;
    glass?: string;
    children: React.ReactNode;
    position?: [number, number, number];
    rotation?: [number, number, number];
    scale?: number | [number, number, number];
  }
> = ({ x, color, glass, children, position, rotation, scale }) => (
  <group position={position} rotation={rotation} scale={scale}>
    {x < 0.999 && (
      <mesh castShadow receiveShadow renderOrder={x > 0 ? 2 : 0}>
        {children}
        <Toon color={color} opacity={1 - x} />
      </mesh>
    )}
    {x > 0.001 && (
      <mesh renderOrder={3}>
        {children}
        <Glass color={glass} opacity={x} />
      </mesh>
    )}
  </group>
);

/** Canvas texture helper (deterministic). */
export function canvasTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void, repeat: [number, number] = [1, 1]) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repeat);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
