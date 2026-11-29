import { expect, test } from "bun:test"
import { createPcbNetEntries } from "../lib/create-pcb-net-entries"
import {
  board,
  type CircuitElement,
  expectValidPcb,
  expectValidSchematic,
  extractArchive,
  sourcePort,
} from "./fixtures"

test("fallback unnamed trace net names do not steal explicit Net-N declarations", async () => {
  const elements: CircuitElement[] = [
    board(),
    sourcePort({ pinNumber: 1, sourceComponentId: "sc1", sourcePortId: "sp1" }),
    sourcePort({ pinNumber: 2, sourceComponentId: "sc1", sourcePortId: "sp2" }),
    sourcePort({ pinNumber: 3, sourceComponentId: "sc1", sourcePortId: "sp3" }),
    {
      type: "source_trace",
      source_trace_id: "st_unnamed",
      connected_source_port_ids: ["sp1", "sp2"],
      connected_source_net_ids: [],
    },
    {
      type: "source_net",
      source_net_id: "sn_explicit",
      name: "Net-1",
    },
    {
      type: "source_trace",
      source_trace_id: "st_explicit",
      connected_source_port_ids: ["sp3"],
      connected_source_net_ids: ["sn_explicit"],
    },
    {
      type: "schematic_net_label",
      schematic_net_label_id: "nl_1",
      source_net_id: "sn_explicit",
      text: "Net-1",
      anchor_position: { x: 0, y: 0 },
    },
  ]

  const entries = createPcbNetEntries(elements)
  expect(
    entries.map((entry) => ({
      name: entry.name,
      sourceNetIds: entry.sourceNetIds,
      traceIds: entry.traceIds,
    })),
  ).toEqual([
    {
      name: "Net-1",
      sourceNetIds: ["sn_explicit"],
      traceIds: ["st_explicit"],
    },
    {
      name: "Net-2",
      sourceNetIds: [],
      traceIds: ["st_unnamed"],
    },
  ])

  const { pcb, schematics } = await extractArchive(elements)
  const [schematic] = schematics
  if (!schematic) throw new Error("Expected schematic document")
  expect(pcb.nets.map((net) => net.name)).toEqual(["Net-1", "Net-2"])
  expect(schematic.netLabels.map((label) => label.getDecoded("TEXT"))).toEqual([
    "Net-1",
  ])
  expectValidPcb(pcb)
  expectValidSchematic(schematic)
})
