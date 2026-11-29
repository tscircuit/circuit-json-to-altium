import { createAltiumRegionRecord } from "./create-pcb-annotation-primitives"
import { asPoint, asString, isCircuitElement } from "./format"
import type { CircuitElement, PcbComponentId, PointTransform } from "./types"

type SilkscreenGraphicRings = {
  innerRings: Array<Array<{ x: number; y: number }>>
  outerRing: Array<{ x: number; y: number }>
}

export function createPcbSilkscreenGraphicRecords({
  circuitJson,
  circuitToAltiumPcbPoint,
  componentIndex,
}: {
  circuitJson: CircuitElement[]
  circuitToAltiumPcbPoint: PointTransform
  componentIndex: ReadonlyMap<PcbComponentId, number>
}): string[] {
  const records: string[] = []
  for (const graphic of circuitJson) {
    if (graphic.type !== "pcb_silkscreen_graphic") continue
    const rings = getSilkscreenGraphicRings(graphic)
    if (!rings) continue
    records.push(
      createAltiumRegionRecord({
        altiumComponentIndex: componentIndex.get(
          asString(graphic.pcb_component_id),
        ),
        circuitPoints: rings.outerRing,
        circuitToAltiumPcbPoint,
        innerRings: rings.innerRings,
        layer:
          asString(graphic.layer).toLowerCase() === "bottom"
            ? "BOTTOMOVERLAY"
            : "TOPOVERLAY",
      }),
    )
  }
  return records
}

function getSilkscreenGraphicRings(
  graphic: CircuitElement,
): SilkscreenGraphicRings | undefined {
  if (graphic.shape !== "brep" || !isCircuitElement(graphic.brep_shape)) {
    return undefined
  }
  const outerRing = getRingPoints(graphic.brep_shape.outer_ring)
  if (outerRing.length < 3) return undefined
  const innerRings = Array.isArray(graphic.brep_shape.inner_rings)
    ? graphic.brep_shape.inner_rings
        .map(getRingPoints)
        .filter((ring) => ring.length >= 3)
    : []
  return { innerRings, outerRing }
}

function getRingPoints(ringInput: unknown): Array<{ x: number; y: number }> {
  if (!isCircuitElement(ringInput) || !Array.isArray(ringInput.vertices)) {
    return []
  }
  const vertices = ringInput.vertices.flatMap((vertex) => {
    const point = asPoint(vertex)
    const bulge =
      isCircuitElement(vertex) &&
      typeof vertex.bulge === "number" &&
      Number.isFinite(vertex.bulge)
        ? vertex.bulge
        : 0
    return point ? [{ ...point, bulge }] : []
  })
  if (
    vertices.length > 1 &&
    Math.hypot(
      vertices[0]!.x - vertices.at(-1)!.x,
      vertices[0]!.y - vertices.at(-1)!.y,
    ) < 1e-9
  ) {
    vertices.pop()
  }
  const points: Array<{ x: number; y: number }> = []
  for (const [index, start] of vertices.entries()) {
    const end = vertices[(index + 1) % vertices.length]
    if (!end) continue
    points.push({ x: start.x, y: start.y })
    const chordX = end.x - start.x
    const chordY = end.y - start.y
    if (
      start.bulge === 0 ||
      Math.abs(start.bulge) < 1e-12 ||
      Math.hypot(chordX, chordY) < 1e-9
    ) {
      continue
    }
    const centerScale = (1 - start.bulge * start.bulge) / (4 * start.bulge)
    const centerX = (start.x + end.x) / 2 - chordY * centerScale
    const centerY = (start.y + end.y) / 2 + chordX * centerScale
    const radius = Math.hypot(start.x - centerX, start.y - centerY)
    const startAngle = Math.atan2(start.y - centerY, start.x - centerX)
    const sweepRadians = 4 * Math.atan(start.bulge)
    const stepCount = Math.max(
      2,
      Math.ceil(Math.abs(sweepRadians) / (Math.PI / 16)),
    )
    for (let step = 1; step < stepCount; step++) {
      const angle = startAngle + (sweepRadians * step) / stepCount
      points.push({
        x: centerX + radius * Math.cos(angle),
        y: centerY + radius * Math.sin(angle),
      })
    }
  }
  return points
}
