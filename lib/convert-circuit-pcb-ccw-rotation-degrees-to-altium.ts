export function convertCircuitPcbCcwRotationDegreesToAltium(
  ccwRotationDegrees: number,
): number {
  if (!Number.isFinite(ccwRotationDegrees)) return 0
  const normalizedCcwRotationDegrees = ((ccwRotationDegrees % 360) + 360) % 360
  return normalizedCcwRotationDegrees === 0 ? 0 : normalizedCcwRotationDegrees
}
