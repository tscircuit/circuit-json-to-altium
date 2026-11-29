import { expect, test } from "bun:test"
import { parseAltiumBinaryPcbDoc } from "altiumts"
import { CircuitJsonToAltiumConverter } from "../lib"
import { board, expectValidPcb } from "./fixtures"

test("exports BRep copper pours with 2-vertex circular clearance holes and circular outer rings", () => {
  const converter = new CircuitJsonToAltiumConverter([
    board(),
    {
      type: "source_net",
      source_net_id: "source_net_gnd",
      name: "GND",
    },
    {
      type: "pcb_copper_pour",
      pcb_copper_pour_id: "pcb_copper_pour_with_circular_hole",
      source_net_id: "source_net_gnd",
      covered_with_solder_mask: true,
      shape: "brep",
      brep_shape: {
        outer_ring: {
          vertices: [
            { x: -6, y: -4 },
            { x: 6, y: -4 },
            { x: 6, y: 4 },
            { x: -6, y: 4 },
          ],
        },
        inner_rings: [
          {
            vertices: [
              { x: -1, y: 0, bulge: -1 },
              { x: 1, y: 0, bulge: -1 },
            ],
          },
          {
            vertices: [
              { x: 3, y: -0.5, bulge: 1 },
              { x: 3, y: 0.5 },
            ],
          },
        ],
      },
      layer: "top",
    },
    {
      type: "pcb_copper_pour",
      pcb_copper_pour_id: "pcb_copper_pour_circular_island_omitted_inner_rings",
      source_net_id: "source_net_gnd",
      covered_with_solder_mask: true,
      shape: "brep",
      brep_shape: {
        outer_ring: {
          vertices: [
            { x: -8, y: 0, bulge: 1 },
            { x: -7, y: 0, bulge: 1 },
          ],
        },
      } as any,
      layer: "bottom",
    },
  ])

  converter.runUntilFinished()
  const document = parseAltiumBinaryPcbDoc(converter.getOutput().pcb.content)
  const topRegion = document.regions.find((region) => region.layer === "TOP")
  const bottomRegion = document.regions.find(
    (region) => region.layer === "BOTTOM",
  )

  expect(document.polygons).toHaveLength(2)
  expect(topRegion?.geometry.holes).toHaveLength(2)
  expect(topRegion?.geometry.holes[0]?.vertices.length).toBeGreaterThanOrEqual(
    48,
  )
  expect(topRegion?.geometry.holes[1]?.vertices.length).toBeGreaterThan(10)
  expect(bottomRegion?.geometry.outline.vertices.length).toBeGreaterThanOrEqual(
    48,
  )
  expect(bottomRegion?.geometry.holes).toHaveLength(0)
  expectValidPcb(document)
})

test("still rejects 2-vertex BRep copper pour rings with zero bulge", () => {
  const converter = new CircuitJsonToAltiumConverter([
    board(),
    {
      type: "pcb_copper_pour",
      pcb_copper_pour_id: "pcb_copper_pour_degenerate",
      covered_with_solder_mask: true,
      shape: "brep",
      brep_shape: {
        outer_ring: {
          vertices: [
            { x: -2, y: 0 },
            { x: 2, y: 0 },
          ],
        },
        inner_rings: [],
      },
      layer: "top",
    },
  ])

  expect(() => converter.runUntilFinished()).toThrow(
    "A PCB copper pour ring requires at least three vertices",
  )
})
