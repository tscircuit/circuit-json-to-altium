import { expect, test } from "bun:test"
import type { PcbNoteDimension } from "circuit-json"
import { convertCircuitPcbCcwRotationDegreesToAltium } from "../lib/convert-circuit-pcb-ccw-rotation-degrees-to-altium"
import { createPcbDimensionRecord } from "../lib/create-pcb-dimension-record"
import { createPcbHoleOffsetFields } from "../lib/create-pcb-hole-offset-fields"
import { sanitizeFilename } from "../lib/format"

test("createPcbDimensionRecord defaults omitted sizes and rejects non-finite coordinates", () => {
  const dimension = {
    type: "pcb_note_dimension",
    pcb_note_dimension_id: "dim_1",
    from: { x: 0, y: 0 },
    to: { x: 10, y: 0 },
    font: "tscircuit2024",
    layer: "top",
  } as unknown as PcbNoteDimension

  const record = createPcbDimensionRecord({
    circuitToAltiumPcbPoint: (point) => ({
      x: point.x * 39.37,
      y: point.y * 39.37,
    }),
    dimension,
    layer: "MECHANICAL1",
  })

  expect(record).not.toContain("NaN")
  expect(record).toContain("TEXTHEIGHT=")
  expect(record).toContain("ARROWSIZE=")

  expect(() =>
    createPcbDimensionRecord({
      circuitToAltiumPcbPoint: (point) => point,
      dimension: {
        ...dimension,
        from: { x: Number.NaN, y: 0 },
      },
      layer: "MECHANICAL1",
    }),
  ).toThrow()

  expect(() =>
    createPcbDimensionRecord({
      circuitToAltiumPcbPoint: (point) => point,
      dimension: {
        ...dimension,
        offset_direction: { x: Number.NaN, y: 1 },
      },
      layer: "MECHANICAL1",
    }),
  ).toThrow()
})

test("sanitizeFilename guards Windows reserved names with extensions and trailing dots after truncation", () => {
  expect(sanitizeFilename("con.txt")).toBe("board-con.txt")
  expect(sanitizeFilename("NUL.PcbDoc")).toBe("board-NUL.PcbDoc")
  expect(sanitizeFilename("com1.schdoc")).toBe("board-com1.schdoc")

  const truncated = sanitizeFilename(`${"a".repeat(79)}.b`)
  expect(truncated.endsWith(".")).toBe(false)
  expect(truncated).toBe("a".repeat(79))
})

test("convertCircuitPcbCcwRotationDegreesToAltium returns 0 for non-finite inputs", () => {
  expect(convertCircuitPcbCcwRotationDegreesToAltium(Number.NaN)).toBe(0)
  expect(
    convertCircuitPcbCcwRotationDegreesToAltium(Number.POSITIVE_INFINITY),
  ).toBe(0)
  expect(
    convertCircuitPcbCcwRotationDegreesToAltium(Number.NEGATIVE_INFINITY),
  ).toBe(0)
  expect(convertCircuitPcbCcwRotationDegreesToAltium(-90)).toBe(270)
})

test("createPcbHoleOffsetFields treats non-finite padCcwRotationDegrees as 0", () => {
  const fields = createPcbHoleOffsetFields({
    hole: {
      type: "pcb_plated_hole",
      hole_offset_x: 1,
      hole_offset_y: 0,
    },
    padCcwRotationDegrees: Number.NaN,
  })

  expect(fields).toHaveLength(64)
  expect(fields.some((field) => field.includes("NaN"))).toBe(false)
  expect(fields[0]).toBe("LAYER0HOLEXOFFSET=39.3701mil")
  expect(fields[1]).toBe("LAYER0HOLEYOFFSET=0mil")
})
