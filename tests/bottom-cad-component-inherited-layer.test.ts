import { expect, test } from "bun:test"
import { AltiumComponentBodyRecord } from "altiumts"
import {
  board,
  expectValidPcb,
  extractArchive,
  pcbComponent,
  sourceComponent,
} from "./fixtures"

test("inherits bottom PCB component layer and standoff for CAD bodies omitting cad_component.layer", async () => {
  const { pcb } = await extractArchive([
    board({ thickness: 1.6, width: 20, height: 12 }),
    sourceComponent("source_bottom_u1", "U1"),
    pcbComponent({
      pcbComponentId: "pcb_bottom_u1",
      sourceComponentId: "source_bottom_u1",
      overrides: { layer: "bottom" },
    }),
    {
      type: "cad_component",
      cad_component_id: "cad_bottom_u1",
      pcb_component_id: "pcb_bottom_u1",
      source_component_id: "source_bottom_u1",
      position: { x: 0, y: 0, z: -1.6 },
      rotation: { x: 180, y: 0, z: 0 },
      size: { x: 6, y: 4, z: 1.2 },
    },
  ])

  const body = pcb.getRecordsByKind("ComponentBody")[0]
  if (!(body instanceof AltiumComponentBodyRecord)) {
    throw new Error("Expected AltiumComponentBodyRecord")
  }

  expect(body.getDecoded("LAYER")).toBe("MECHANICAL14")
  expect(body.get("V7_LAYER")).toBe("14")
  expect(body.standoffHeightMils).toBeCloseTo(7.874, 3)
  expectValidPcb(pcb)
})
