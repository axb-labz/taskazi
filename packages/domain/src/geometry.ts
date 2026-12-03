export function normalizeAngle(value: number): number {
  return ((((value + 180) % 360) + 360) % 360) - 180;
}
