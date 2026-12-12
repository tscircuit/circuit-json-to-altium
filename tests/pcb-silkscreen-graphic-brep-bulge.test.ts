import { expect, test } from "bun:test"
import { AltiumRegionRecord } from "altiumts"
import {
  board,
  type CircuitElement,
  expectValidPcb,
  extractArchive,
  pcbComponent,
  sourceComponent,
} from "./fixtures"

test("tessellates BRep bulge arcs and 2-vertex circular rings on pcb_silkscreen_graphic", async () => {
  const elements: CircuitElement[] = [
    board(),
    sourceComponent("sc1", "U1"),
    pcbComponent({ pcbComponentId: "pc1", sourceComponentId: "sc1" }),
    {
      type: "pcb_silkscreen_graphic",
      pcb_silkscreen_graphic_id: "sg_annulus",
      pcb_component_id: "pc1",
      layer: "top",
      shape: "brep",
      brep_shape: {
        outer_ring: {
          vertices: [
            { x: -2, y: 0, bulge: 1 },
            { x: 2, y: 0, bulge: 1 },
          ],
        },
        inner_rings: [
          {
            vertices: [
              { x: -1, y: 0, bulge: -1 },
              { x: 1, y: 0, bulge: -1 },
            ],
          },
        ],
      },
    },
  ]

  const { pcb } = await extractArchive(elements)
  const regions = pcb.getRecordsByKind("Region")
  expect(regions).toHaveLength(1)
  const region = regions[0]
  if (!(region instanceof AltiumRegionRecord)) {
    throw new Error("Expected AltiumRegionRecord")
  }
  expect(region.geometry.holes).toHaveLength(1)
  const bounds = region.geometry.outline.bounds
  if (!bounds) {
    throw new Error("Expected outline bounds")
  }
  expect((bounds.maxX - bounds.minX) * 0.0254).toBeCloseTo(4, 1)
  expect((bounds.maxY - bounds.minY) * 0.0254).toBeCloseTo(4, 1)
  expectValidPcb(pcb)
})
