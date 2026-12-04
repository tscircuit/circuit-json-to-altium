import type { SchematicWireSegment } from "./normalize-schematic-wire-segments"
import type { Point } from "./types"

const TOLERANCE = 0.00001
const DIRECTION_TOLERANCE = 1e-6

export function schematicJunctionPointsEqual(a: Point, b: Point): boolean {
  return Math.hypot(a.x - b.x, a.y - b.y) <= TOLERANCE
}

function containsPoint(
  { from, to }: SchematicWireSegment,
  point: Point,
): boolean {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const length = Math.hypot(dx, dy)
  if (length <= TOLERANCE) return false
  const distance =
    Math.abs((point.x - from.x) * dy - (point.y - from.y) * dx) / length
  const along = ((point.x - from.x) * dx + (point.y - from.y) * dy) / length
  return (
    distance <= TOLERANCE && along >= -TOLERANCE && along <= length + TOLERANCE
  )
}

/** Native automatic junctions at wire vertices and pin/power terminals.
 * Interior crossings without a vertex or terminal remain unconnected.
 */
export function getSchematicConnectionJunctions({
  segments,
  terminals = [],
}: {
  segments: SchematicWireSegment[]
  terminals?: Point[]
}): Point[] {
  const candidates: Point[] = []
  for (const point of [
    ...segments.flatMap(({ from, to }) => [from, to]),
    ...terminals,
  ]) {
    const existingIndex = candidates.findIndex((candidate) =>
      schematicJunctionPointsEqual(candidate, point),
    )
    if (existingIndex === -1) candidates.push(point)
    else candidates[existingIndex] = point
  }
  return candidates.filter((point) => {
    const terminalCount = terminals.filter((terminal) =>
      schematicJunctionPointsEqual(terminal, point),
    ).length
    const directions: Point[] = []
    for (const segment of segments) {
      if (!containsPoint(segment, point)) continue
      for (const end of [segment.from, segment.to]) {
        if (schematicJunctionPointsEqual(end, point)) continue
        const dx = end.x - point.x
        const dy = end.y - point.y
        const length = Math.hypot(dx, dy)
        const unitDirection = { x: dx / length, y: dy / length }
        if (
          !directions.some(
            (direction) =>
              Math.hypot(
                direction.x - unitDirection.x,
                direction.y - unitDirection.y,
              ) <= DIRECTION_TOLERANCE,
          )
        ) {
          directions.push(unitDirection)
        }
      }
    }
    return directions.length > 0 && directions.length + terminalCount >= 3
  })
}
