import { expect, test } from "bun:test"
import {
  AltiumSchPolygonRecord,
  AltiumSchPolylineRecord,
  AltiumSchRectangleRecord,
} from "altiumts"
import {
  board,
  type CircuitElement,
  expectValidSchematic,
  extractArchive,
  sourceComponent,
} from "./fixtures"

function buildRotatedSymbolRectCircuit(
  rotation: number,
  isFilled: boolean,
): CircuitElement[] {
  return [
    board(),
    sourceComponent("source_component_rot", "U1"),
    {
      type: "schematic_symbol",
      schematic_symbol_id: "schematic_symbol_rot",
      name: "rotated_rect_symbol",
    },
    {
      type: "schematic_component",
      schematic_component_id: "schematic_component_rot",
      source_component_id: "source_component_rot",
      center: { x: 5, y: 5 },
      size: { width: 6, height: 6 },
    },
    {
      type: "schematic_rect",
      schematic_rect_id: "schematic_rect_rot",
      schematic_component_id: "schematic_component_rot",
      schematic_symbol_id: "schematic_symbol_rot",
      center: { x: 5, y: 5 },
      width: 4,
      height: 2,
      rotation,
      stroke_width: 0.1,
      color: "#445566",
      is_filled: isFilled,
      is_dashed: true,
    },
  ]
}

test("preserves rotated custom symbol schematic_rect primitives at orthogonal and oblique angles", async () => {
  const quarterTurn = await extractArchive(
    buildRotatedSymbolRectCircuit(90, true),
  )
  const quarterSchematic = quarterTurn.schematics[0]!
  const quarterOwned = quarterSchematic.getOwnedRecords(
    quarterSchematic.components[0]!,
  )
  const quarterRect = quarterOwned.find(
    (record): record is AltiumSchRectangleRecord =>
      record instanceof AltiumSchRectangleRecord,
  )
  expect(quarterRect).toBeDefined()
  expect(
    Math.abs(
      (quarterRect?.getNumber("CORNER.X") ?? 0) -
        (quarterRect?.getNumber("LOCATION.X") ?? 0),
    ),
  ).toBe(40)
  expect(
    Math.abs(
      (quarterRect?.getNumber("CORNER.Y") ?? 0) -
        (quarterRect?.getNumber("LOCATION.Y") ?? 0),
    ),
  ).toBe(80)
  expectValidSchematic(quarterSchematic)

  const halfTurn = await extractArchive(
    buildRotatedSymbolRectCircuit(180, false),
  )
  const halfSchematic = halfTurn.schematics[0]!
  const halfRect = halfSchematic
    .getOwnedRecords(halfSchematic.components[0]!)
    .find(
      (record): record is AltiumSchRectangleRecord =>
        record instanceof AltiumSchRectangleRecord,
    )
  expect(halfRect).toBeDefined()
  expect(halfRect?.getNumber("LINESTYLE")).toBe(1)
  expectValidSchematic(halfSchematic)

  const obliqueFilled = await extractArchive(
    buildRotatedSymbolRectCircuit(45, true),
  )
  const obliqueFilledSch = obliqueFilled.schematics[0]!
  const polygon = obliqueFilledSch
    .getOwnedRecords(obliqueFilledSch.components[0]!)
    .find(
      (record): record is AltiumSchPolygonRecord =>
        record instanceof AltiumSchPolygonRecord,
    )
  expect(polygon).toBeDefined()
  expect(polygon?.getNumber("LOCATIONCOUNT")).toBe(4)
  expect(polygon?.getBoolean("ISSOLID")).toBe(true)
  expectValidSchematic(obliqueFilledSch)

  const obliqueOpen = await extractArchive(
    buildRotatedSymbolRectCircuit(45, false),
  )
  const obliqueOpenSch = obliqueOpen.schematics[0]!
  const polyline = obliqueOpenSch
    .getOwnedRecords(obliqueOpenSch.components[0]!)
    .find(
      (record): record is AltiumSchPolylineRecord =>
        record instanceof AltiumSchPolylineRecord,
    )
  expect(polyline).toBeDefined()
  expect(polyline?.getNumber("LOCATIONCOUNT")).toBe(5)
  expect(polyline?.getNumber("LINESTYLE")).toBe(1)
  expectValidSchematic(obliqueOpenSch)
})
