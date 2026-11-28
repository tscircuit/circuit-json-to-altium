import { getAltiumColorFromCss } from "./altium-color"
import {
  ALTIUM_SCHEMATIC_GRAPHIC_COLOR,
  ALTIUM_SCHEMATIC_WHITE,
} from "./altium-schematic-colors"
import { ALTIUM_SCHEMATIC_HAIRLINE_WIDTH } from "./altium-schematic-line-width"
import type { AltiumSchematicFontTable } from "./create-altium-schematic-font-table"
import { createOwnedSchematicRecordFields } from "./create-altium-schematic-graphic-record-fields"
import { createAltiumSchematicTextRecordFields } from "./create-altium-schematic-text-record-fields"
import { asNumber, asPoint, asString, formatNumber } from "./format"
import { isSchematicSymbolPrimitive } from "./is-schematic-symbol-primitive"
import type { CircuitElement, LengthTransform, PointTransform } from "./types"

type CreateAltiumSchematicSymbolPrimitiveRecordFieldsInput = {
  altiumComponentRecordIndex: number
  circuitToAltiumSchematicLength: LengthTransform
  circuitToAltiumSchematicPoint: PointTransform
  fontTable: AltiumSchematicFontTable
  graphic: CircuitElement
}

function getAltiumColor({
  colorFieldName,
  fallbackAltiumColor,
  graphic,
}: {
  colorFieldName: "color" | "fill_color" | "stroke_color"
  fallbackAltiumColor: number
  graphic: CircuitElement
}): number {
  return getAltiumColorFromCss({
    cssColor: asString(graphic[colorFieldName]),
    fallbackAltiumColor,
  })
}

function getOwnedGraphicRecordFields({
  altiumComponentRecordIndex,
  graphic,
}: {
  altiumComponentRecordIndex: number
  graphic: CircuitElement
}): string[] {
  return [
    ...createOwnedSchematicRecordFields(altiumComponentRecordIndex),
    `LINEWIDTH=${ALTIUM_SCHEMATIC_HAIRLINE_WIDTH}`,
    `LINESTYLE=${graphic.is_dashed === true ? 1 : 0}`,
  ]
}

function getAltiumRadius({
  circuitToAltiumSchematicLength,
  radius,
}: {
  circuitToAltiumSchematicLength: LengthTransform
  radius: number
}): number {
  return Math.max(1, circuitToAltiumSchematicLength(radius))
}

function createPathRecordFields({
  altiumComponentRecordIndex,
  circuitToAltiumSchematicPoint,
  graphic,
}: CreateAltiumSchematicSymbolPrimitiveRecordFieldsInput):
  | string[]
  | undefined {
  if (!Array.isArray(graphic.points)) return undefined
  const circuitPoints = graphic.points.flatMap((point) => {
    const circuitPoint = asPoint(point)
    return circuitPoint ? [circuitPoint] : []
  })
  if (circuitPoints.length < 2) return undefined
  const altiumPoints = circuitPoints.map(circuitToAltiumSchematicPoint)
  const isFilled = graphic.is_filled === true
  return [
    `RECORD=${isFilled ? 7 : 6}`,
    ...getOwnedGraphicRecordFields({
      altiumComponentRecordIndex,
      graphic,
    }),
    `LOCATIONCOUNT=${altiumPoints.length}`,
    ...altiumPoints.flatMap((point, pointIndex) => [
      `X${pointIndex + 1}=${point.x}`,
      `Y${pointIndex + 1}=${point.y}`,
    ]),
    `COLOR=${getAltiumColor({ graphic, colorFieldName: "stroke_color", fallbackAltiumColor: ALTIUM_SCHEMATIC_GRAPHIC_COLOR })}`,
    ...(isFilled
      ? [
          `AREACOLOR=${getAltiumColor({ graphic, colorFieldName: "fill_color", fallbackAltiumColor: ALTIUM_SCHEMATIC_WHITE })}`,
          "ISSOLID=T",
        ]
      : []),
  ]
}

function createCircleRecordFields({
  altiumComponentRecordIndex,
  circuitToAltiumSchematicLength,
  circuitToAltiumSchematicPoint,
  graphic,
}: CreateAltiumSchematicSymbolPrimitiveRecordFieldsInput):
  | string[]
  | undefined {
  const center = asPoint(graphic.center)
  const radius = asNumber(graphic.radius)
  if (!center || radius <= 0) return undefined
  const altiumCenter = circuitToAltiumSchematicPoint(center)
  const isFilled = graphic.is_filled === true
  return [
    "RECORD=8",
    ...getOwnedGraphicRecordFields({
      altiumComponentRecordIndex,
      graphic,
    }),
    `LOCATION.X=${altiumCenter.x}`,
    `LOCATION.Y=${altiumCenter.y}`,
    `RADIUS=${formatNumber(getAltiumRadius({ circuitToAltiumSchematicLength, radius }))}`,
    `SECONDARYRADIUS=${formatNumber(getAltiumRadius({ circuitToAltiumSchematicLength, radius }))}`,
    `COLOR=${getAltiumColor({ graphic, colorFieldName: "color", fallbackAltiumColor: ALTIUM_SCHEMATIC_GRAPHIC_COLOR })}`,
    `AREACOLOR=${getAltiumColor({ graphic, colorFieldName: "fill_color", fallbackAltiumColor: ALTIUM_SCHEMATIC_WHITE })}`,
    `ISSOLID=${isFilled ? "T" : "F"}`,
  ]
}

function createArcRecordFields({
  altiumComponentRecordIndex,
  circuitToAltiumSchematicLength,
  circuitToAltiumSchematicPoint,
  graphic,
}: CreateAltiumSchematicSymbolPrimitiveRecordFieldsInput):
  | string[]
  | undefined {
  const center = asPoint(graphic.center)
  const radius = asNumber(graphic.radius)
  if (!center || radius <= 0) return undefined
  const altiumCenter = circuitToAltiumSchematicPoint(center)
  const startAngleDegrees = asNumber(graphic.start_angle_degrees)
  const endAngleDegrees = asNumber(graphic.end_angle_degrees)
  const isClockwise = asString(graphic.direction) === "clockwise"
  const secondaryRadius = asNumber(graphic.altium_secondary_radius)
  const isEllipticalArc = secondaryRadius > 0
  return [
    `RECORD=${isEllipticalArc ? 11 : 12}`,
    ...getOwnedGraphicRecordFields({
      altiumComponentRecordIndex,
      graphic,
    }),
    `LOCATION.X=${altiumCenter.x}`,
    `LOCATION.Y=${altiumCenter.y}`,
    `RADIUS=${formatNumber(getAltiumRadius({ circuitToAltiumSchematicLength, radius }))}`,
    ...(isEllipticalArc
      ? [
          `SECONDARYRADIUS=${formatNumber(
            getAltiumRadius({
              circuitToAltiumSchematicLength,
              radius: secondaryRadius,
            }),
          )}`,
        ]
      : []),
    `STARTANGLE=${formatNumber(isClockwise ? endAngleDegrees : startAngleDegrees)}`,
    `ENDANGLE=${formatNumber(isClockwise ? startAngleDegrees : endAngleDegrees)}`,
    `COLOR=${getAltiumColor({ graphic, colorFieldName: "color", fallbackAltiumColor: ALTIUM_SCHEMATIC_GRAPHIC_COLOR })}`,
  ]
}

function createLineRecordFields({
  altiumComponentRecordIndex,
  circuitToAltiumSchematicPoint,
  graphic,
}: CreateAltiumSchematicSymbolPrimitiveRecordFieldsInput): string[] {
  const altiumStart = circuitToAltiumSchematicPoint({
    x: asNumber(graphic.x1),
    y: asNumber(graphic.y1),
  })
  const altiumEnd = circuitToAltiumSchematicPoint({
    x: asNumber(graphic.x2),
    y: asNumber(graphic.y2),
  })
  return [
    "RECORD=13",
    ...getOwnedGraphicRecordFields({
      altiumComponentRecordIndex,
      graphic,
    }),
    `LOCATION.X=${altiumStart.x}`,
    `LOCATION.Y=${altiumStart.y}`,
    `CORNER.X=${altiumEnd.x}`,
    `CORNER.Y=${altiumEnd.y}`,
    `COLOR=${getAltiumColor({ graphic, colorFieldName: "color", fallbackAltiumColor: ALTIUM_SCHEMATIC_GRAPHIC_COLOR })}`,
  ]
}

function createRectRecordFields({
  altiumComponentRecordIndex,
  circuitToAltiumSchematicPoint,
  graphic,
}: CreateAltiumSchematicSymbolPrimitiveRecordFieldsInput):
  | string[]
  | undefined {
  const center = asPoint(graphic.center)
  const width = asNumber(graphic.width)
  const height = asNumber(graphic.height)
  if (!center || width <= 0 || height <= 0) return undefined
  const normalizedRotationDegrees =
    ((asNumber(graphic.rotation) % 360) + 360) % 360
  const isFilled = graphic.is_filled === true
  const altiumColor = getAltiumColor({
    graphic,
    colorFieldName: "color",
    fallbackAltiumColor: ALTIUM_SCHEMATIC_GRAPHIC_COLOR,
  })
  const fillAltiumColor = getAltiumColor({
    graphic,
    colorFieldName: "fill_color",
    fallbackAltiumColor: isFilled ? altiumColor : ALTIUM_SCHEMATIC_WHITE,
  })
  const ownedFields = getOwnedGraphicRecordFields({
    altiumComponentRecordIndex,
    graphic,
  })
  if (normalizedRotationDegrees % 90 !== 0) {
    const rad = (normalizedRotationDegrees * Math.PI) / 180
    const [cos, sin] = [Math.cos(rad), Math.sin(rad)]
    const corners = [
      [-width / 2, -height / 2],
      [width / 2, -height / 2],
      [width / 2, height / 2],
      [-width / 2, height / 2],
    ].map(([dx, dy]) =>
      circuitToAltiumSchematicPoint({
        x: center.x + dx! * cos - dy! * sin,
        y: center.y + dx! * sin + dy! * cos,
      }),
    )
    const pts = isFilled ? corners : [...corners, corners[0]!]
    return [
      `RECORD=${isFilled ? 7 : 6}`,
      ...ownedFields,
      `LOCATIONCOUNT=${pts.length}`,
      ...pts.flatMap((pt, i) => [`X${i + 1}=${pt.x}`, `Y${i + 1}=${pt.y}`]),
      `COLOR=${altiumColor}`,
      ...(isFilled ? [`AREACOLOR=${fillAltiumColor}`, "ISSOLID=T"] : []),
    ]
  }
  const swap =
    normalizedRotationDegrees === 90 || normalizedRotationDegrees === 270
  const [spanW, spanH] = swap ? [height, width] : [width, height]
  const c1 = circuitToAltiumSchematicPoint({
    x: center.x - spanW / 2,
    y: center.y - spanH / 2,
  })
  const c2 = circuitToAltiumSchematicPoint({
    x: center.x + spanW / 2,
    y: center.y + spanH / 2,
  })
  return [
    "RECORD=14",
    ...ownedFields,
    `LOCATION.X=${c1.x}`,
    `LOCATION.Y=${c1.y}`,
    `CORNER.X=${c2.x}`,
    `CORNER.Y=${c2.y}`,
    `COLOR=${altiumColor}`,
    `AREACOLOR=${fillAltiumColor}`,
    `ISSOLID=${isFilled ? "T" : "F"}`,
  ]
}

export function createAltiumSchematicSymbolPrimitiveRecordFields(
  input: CreateAltiumSchematicSymbolPrimitiveRecordFieldsInput,
): string[] | undefined {
  if (!isSchematicSymbolPrimitive(input.graphic)) return undefined
  if (input.graphic.type === "schematic_text") {
    return createAltiumSchematicTextRecordFields({
      altiumComponentRecordIndex: input.altiumComponentRecordIndex,
      circuitToAltiumSchematicPoint: input.circuitToAltiumSchematicPoint,
      fontTable: input.fontTable,
      schematicText: input.graphic,
    })
  }
  if (input.graphic.type === "schematic_path") {
    return createPathRecordFields(input)
  }
  if (input.graphic.type === "schematic_circle") {
    return createCircleRecordFields(input)
  }
  if (input.graphic.type === "schematic_arc") {
    return createArcRecordFields(input)
  }
  if (input.graphic.type === "schematic_line") {
    return createLineRecordFields(input)
  }
  if (input.graphic.type === "schematic_rect") {
    return createRectRecordFields(input)
  }
  return undefined
}
