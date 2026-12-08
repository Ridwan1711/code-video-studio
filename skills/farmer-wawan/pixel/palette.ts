/**
 * WAWAN-64: the locked series palette. Every world pixel is snapped to these
 * colors by <PixelStage palette>. Ramps are hue-shifted (shadows lean cool /
 * purple, highlights lean warm) the way 16-bit farm games do it.
 *
 * New world art can use any hex: it lands on the nearest entry. To add a
 * color, add it to the right ramp here (keep the total near 64).
 */
export const WAWAN_PALETTE: readonly string[] = [
  // ink & neutrals
  "#1A1423", "#2B2433", "#4A4458", "#8B8296", "#CFC8D6", "#FFFFFF",
  // soil & wood
  "#1C120D", "#2A1A10", "#3B2516", "#543722", "#6D4424", "#7D5A3C", "#94653B", "#A67F46", "#C4A36C",
  // straw & sand
  "#C9A55C", "#DFC07A", "#E8CF92", "#F6E3B0",
  // skin & cheeks
  "#E6AF84", "#D29266", "#E07A6B",
  // cloth (Wawan's flannel, pants, boots)
  "#1E1D18", "#2E2D26", "#4A4A3E", "#6E655C", "#8B8A7C", "#A69685", "#B2A290",
  // greens
  "#1F3D1E", "#2E6B1E", "#386B22", "#4A8228", "#5C993A", "#7BC448", "#97CF76", "#A5D6A7", "#D8F0B0",
  // sky + forest shade
  "#2E5C7E", "#4A86A8", "#7FAFC8", "#64B5F6", "#73C2FB", "#AEE0FA", "#DCF2FA", "#F2F8E8",
  // fungal glow & water
  "#00838F", "#64FFDA", "#E0F7FA", "#1E6FD9", "#29B6F6",
  // sun & sugar
  "#B8710E", "#FFA000", "#FFD54F", "#FFF59D",
  // alarm reds & worm pinks
  "#5C231C", "#B3261E", "#E53935", "#FF8A65", "#FFCCBC", "#E08A8A",
  // bitter-shield purples
  "#2D1B4E", "#4527A0", "#7E57C2", "#B388FF", "#E1BEE7",
];
