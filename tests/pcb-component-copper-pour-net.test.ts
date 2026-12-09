import { expect, test } from "bun:test"
import { parseAltiumBinaryPcbDoc, parseAltiumPcbDoc } from "altiumts"
import { CircuitJsonToAltiumConverter } from "../lib"
import {
  board,
  type CircuitElement,
  expectValidPcb,
  pcbComponent,
  sourceComponent,
} from "./fixtures"

function exportCircuit(elements: CircuitElement[]) {
  const converter = new CircuitJsonToAltiumConverter(elements)
  converter.runUntilFinished()
  const { asciiContent, content } = converter.getOutput().pcb
  return {
    ascii: parseAltiumPcbDoc(asciiContent, { mode: "strict" }),
    binary: parseAltiumBinaryPcbDoc(content),
    bytes: content,
  }
}

test("preserves net assignments on component-owned copper pours while keeping mask openings netless", () => {
  const baseElements: CircuitElement[] = [
    board({ width: 24, height: 16 }),
    sourceComponent("sc_u1", "U1"),
    pcbComponent({
      pcbComponentId: "pc_u1",
      sourceComponentId: "sc_u1",
    }),
    {
      type: "source_net",
      source_net_id: "sn_agnd",
      name: "AGND",
    },
    {
      type: "source_net",
      source_net_id: "sn_sw",
      name: "SW",
    },
  ]

  const withNets = exportCircuit([
    ...baseElements,
    {
      type: "pcb_copper_pour",
      pcb_copper_pour_id: "pour_exposed_brep",
      pcb_component_id: "pc_u1",
      source_net_id: "sn_agnd",
      covered_with_solder_mask: false,
      shape: "brep",
      brep_shape: {
        outer_ring: {
          vertices: [
            { x: -4, y: -2 },
            { x: 0, y: -2 },
            { x: 0, y: 2 },
            { x: -4, y: 2 },
          ],
        },
        inner_rings: [],
      },
      layer: "top",
    },
    {
      type: "pcb_copper_pour",
      pcb_copper_pour_id: "pour_covered_rect",
      pcb_component_id: "pc_u1",
      source_net_id: "sn_sw",
      covered_with_solder_mask: true,
      shape: "rect",
      center: { x: 4, y: 0 },
      width: 3,
      height: 2,
      layer: "bottom",
    },
    {
      type: "pcb_copper_pour",
      pcb_copper_pour_id: "pour_inner_polygon",
      pcb_component_id: "pc_u1",
      source_net_id: "sn_standalone",
      covered_with_solder_mask: true,
      shape: "polygon",
      points: [
        { x: -2, y: 3 },
        { x: 2, y: 3 },
        { x: 0, y: 5 },
      ],
      layer: "inner1",
    },
    {
      type: "pcb_copper_pour",
      pcb_copper_pour_id: "pour_unassigned",
      pcb_component_id: "pc_u1",
      covered_with_solder_mask: true,
      shape: "rect",
      center: { x: 0, y: -4 },
      width: 2,
      height: 1,
      layer: "top",
    },
  ])

  const assignedControl = exportCircuit([
    ...baseElements,
    {
      type: "pcb_copper_pour",
      pcb_copper_pour_id: "pour_exposed_brep",
      pcb_component_id: "pc_u1",
      source_net_id: "sn_agnd",
      covered_with_solder_mask: false,
      shape: "brep",
      brep_shape: {
        outer_ring: {
          vertices: [
            { x: -4, y: -2 },
            { x: 0, y: -2 },
            { x: 0, y: 2 },
            { x: -4, y: 2 },
          ],
        },
        inner_rings: [],
      },
      layer: "top",
    },
  ])

  const unassignedControl = exportCircuit([
    ...baseElements,
    {
      type: "pcb_copper_pour",
      pcb_copper_pour_id: "pour_exposed_brep",
      pcb_component_id: "pc_u1",
      covered_with_solder_mask: false,
      shape: "brep",
      brep_shape: {
        outer_ring: {
          vertices: [
            { x: -4, y: -2 },
            { x: 0, y: -2 },
            { x: 0, y: 2 },
            { x: -4, y: 2 },
          ],
        },
        inner_rings: [],
      },
      layer: "top",
    },
  ])

  expect(assignedControl.bytes).not.toEqual(unassignedControl.bytes)

  const asciiRegions = withNets.ascii.getRecordsByKind("Region")
  expect(withNets.ascii.polygons).toHaveLength(0)
  expect(asciiRegions).toHaveLength(5)
  expect(asciiRegions.map((region) => region.get("LAYER"))).toEqual([
    "TOP",
    "TOPSOLDER",
    "BOTTOM",
    "MID-LAYER1",
    "TOP",
  ])
  expect(asciiRegions.map((region) => region.getNumber("COMPONENT"))).toEqual([
    0, 0, 0, 0, 0,
  ])
  expect(asciiRegions.map((region) => region.getNumber("NET"))).toEqual([
    0,
    undefined,
    1,
    2,
    undefined,
  ])

  const document = withNets.binary
  expect(document.polygons).toHaveLength(0)
  expect(document.regions).toHaveLength(5)

  const topRegions = document.regions.filter((region) => region.layer === "TOP")
  const topMaskOpening = document.regions.find(
    (region) => region.layer === "TOPSOLDER",
  )
  const bottomRegion = document.regions.find(
    (region) => region.layer === "BOTTOM",
  )
  const innerRegion = document.regions.find(
    (region) => region.layer === "MID-LAYER1",
  )

  expect(topRegions).toHaveLength(2)
  const assignedTopRegion = topRegions[0]!
  const unassignedTopRegion = topRegions[1]!

  expect(document.getComponentForRecord(assignedTopRegion)?.designator).toBe(
    "U1",
  )
  expect(document.getNetForRecord(assignedTopRegion)?.name).toBe("AGND")
  expect(assignedTopRegion.netIndex).toBe(0)

  expect(topMaskOpening).toBeDefined()
  expect(document.getComponentForRecord(topMaskOpening!)?.designator).toBe("U1")
  expect(document.getNetForRecord(topMaskOpening!)).toBeUndefined()
  expect(topMaskOpening?.netIndex).toBe(65_535)

  expect(bottomRegion).toBeDefined()
  expect(document.getComponentForRecord(bottomRegion!)?.designator).toBe("U1")
  expect(document.getNetForRecord(bottomRegion!)?.name).toBe("SW")
  expect(bottomRegion?.netIndex).toBe(1)

  expect(innerRegion).toBeDefined()
  expect(document.getComponentForRecord(innerRegion!)?.designator).toBe("U1")
  expect(document.getNetForRecord(innerRegion!)?.name).toBe("sn_standalone")
  expect(innerRegion?.netIndex).toBe(2)

  expect(document.getComponentForRecord(unassignedTopRegion)?.designator).toBe(
    "U1",
  )
  expect(document.getNetForRecord(unassignedTopRegion)).toBeUndefined()
  expect(unassignedTopRegion.netIndex).toBe(65_535)

  expectValidPcb(document)
})
