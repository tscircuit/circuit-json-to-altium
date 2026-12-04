import { expect, test } from "bun:test"
import { parseAltiumSchDoc } from "altiumts"
import { appendSchematicConnectionJunctions } from "../lib/append-schematic-connection-junctions"
import { getSchematicConnectionJunctions } from "../lib/get-schematic-connection-junctions"

test("places automatic junctions at fractional-length pin hotspots", () => {
  const source = `${[
    "|RECORD=31",
    "|RECORD=1|LIBREFERENCE=Chip",
    "|RECORD=2|OWNERINDEX=1|LOCATION.X=10|LOCATION.Y=20|PINLENGTH=6|PINLENGTH_FRAC=80000|PINCONGLOMERATE=0",
    "|RECORD=27|LOCATIONCOUNT=2|X1=16|X1_FRAC=80000|Y1=20|X2=30|Y2=20",
    "|RECORD=27|LOCATIONCOUNT=2|X1=16|X1_FRAC=80000|Y1=20|X2=16|X2_FRAC=80000|Y2=40",
  ].join("\r\n")}\r\n`

  const once = appendSchematicConnectionJunctions(source)
  const doc = parseAltiumSchDoc(once)
  const junctions = doc.getRecordsByKind("29")

  expect(junctions).toHaveLength(1)
  expect(junctions[0]!.getNumber("LOCATION.X")).toBe(16)
  expect(junctions[0]!.getNumber("LOCATION.X_FRAC")).toBe(80000)
  expect(junctions[0]!.getNumber("LOCATION.Y")).toBe(20)
  expect(appendSchematicConnectionJunctions(once)).toBe(once)
})

test("deduplicates candidate coordinates and collinear directions within tolerance", () => {
  expect(
    getSchematicConnectionJunctions({
      segments: [
        { from: { x: -1e-9, y: 0 }, to: { x: 10, y: 0 } },
        { from: { x: 0, y: 0 }, to: { x: 0, y: 10 } },
      ],
      terminals: [{ x: 0, y: 0 }],
    }),
  ).toEqual([{ x: 0, y: 0 }])

  expect(
    getSchematicConnectionJunctions({
      segments: [
        { from: { x: 0, y: 0 }, to: { x: 10, y: 0 } },
        { from: { x: 10, y: 0 }, to: { x: 20, y: 0 } },
        { from: { x: 10.000006, y: 0 }, to: { x: 10.000006, y: 10 } },
      ],
    }),
  ).toEqual([{ x: 10.000006, y: 0 }])

  // Two almost-collinear segments differing only by -1e-10 (negative zero under
  // toFixed(8)) plus one perpendicular branch is a 2-direction bend, not a T.
  expect(
    getSchematicConnectionJunctions({
      segments: [
        { from: { x: 0, y: 0 }, to: { x: 10, y: -1e-10 } },
        { from: { x: 0, y: 0 }, to: { x: 10, y: 0 } },
        { from: { x: 0, y: 0 }, to: { x: 0, y: 10 } },
      ],
    }),
  ).toEqual([])
})

test("avoids emitting a second junction within tolerance of an existing RECORD=29", () => {
  const source = `${[
    "|RECORD=31",
    "|RECORD=27|LOCATIONCOUNT=2|X1=0|Y1=0|X2=20|Y2=0",
    "|RECORD=27|LOCATIONCOUNT=2|X1=10|Y1=0|X2=10|Y2=10",
    "|RECORD=29|INDEXINSHEET=3|OWNERPARTID=-1|LOCATION.X=9|LOCATION.X_FRAC=99999|LOCATION.Y=0|SIZE=0|LOCKED=T",
  ].join("\r\n")}\r\n`

  const doc = parseAltiumSchDoc(appendSchematicConnectionJunctions(source))
  expect(doc.getRecordsByKind("29")).toHaveLength(1)
})
