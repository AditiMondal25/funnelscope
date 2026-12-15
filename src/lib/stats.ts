export function computeSampleSizePerArm(
  baselineRatePct: number,
  mdeRelativePct: number
): number {
  const p1 = Math.min(Math.max(baselineRatePct / 100, 0.01), 0.95);
  const p2 = Math.min(p1 * (1 + mdeRelativePct / 100), 0.99);
  const delta = Math.abs(p2 - p1);
  if (delta < 0.001) return 0;
  const pBar = (p1 + p2) / 2;
  const zAlpha = 1.96;
  const zBeta = 0.8416;
  const num = Math.pow(
    zAlpha * Math.sqrt(2 * pBar * (1 - pBar)) +
      zBeta * Math.sqrt(p1 * (1 - p1) + p2 * (1 - p2)),
    2
  );
  return Math.ceil(num / (delta * delta));
}
