import * as Blockly from "blockly/core";
import "blockly/blocks";
import * as En from "blockly/msg/en";
import type { Block, Workspace } from "blockly/core";
import { PAD_BUTTONS, type BlockKind, type EditorBlock, type PadButton, type PointerEdge } from "../core/model";

Blockly.setLocale(En as unknown as Parameters<typeof Blockly.setLocale>[0]);

if (!Blockly.Blocks["psp_event_key_pressed"]) {
  Blockly.defineBlocksWithJsonArray([
    {
      type: "psp_event_key_pressed",
      message0: "when key %1 pressed",
      args0: [{ type: "field_input", name: "KEY", text: "W" }],
      nextStatement: null,
      colour: 265,
      tooltip: "Run the following blocks when this keyboard key is pressed.",
    },
    {
      type: "psp_event_project_start",
      message0: "when project starts",
      nextStatement: null,
      colour: 265,
      tooltip: "Start the input flow when the project launches.",
    },
    {
      type: "psp_map_button",
      message0: "map to PSP button %1",
      args0: [{
        type: "field_dropdown",
        name: "BUTTON",
        options: PAD_BUTTONS.map((button) => [button, button] as [string, string]),
      }],
      previousStatement: null,
      nextStatement: null,
      colour: 210,
      tooltip: "Map the triggering key to a PSP joypad button.",
    },
    {
      type: "psp_struct_state",
      message0: "struct PPSSPPInputState",
      output: "PPSSPPInputState",
      colour: 32,
      tooltip: "Grouped controller state: buttons, analog axes, and frame number.",
    },
    {
      type: "psp_pointer_to_state",
      message0: "pointer to %1",
      args0: [{
        type: "input_value",
        name: "STATE",
        check: "PPSSPPInputState",
      }],
      output: "PPSSPPInputStatePointer",
      colour: 285,
      tooltip: "A typed pointer connector for PPSSPPInputState.",
    },
    {
      type: "libretro_input_poll",
      message0: "libretro_input_poll()",
      previousStatement: null,
      nextStatement: null,
      colour: 120,
      tooltip: "Poll the current libretro input state (visual prototype only).",
    },
    {
      type: "libretro_consume_state",
      message0: "libretro input_state(%1)",
      args0: [{
        type: "input_value",
        name: "STATE",
        check: "PPSSPPInputStatePointer",
      }],
      previousStatement: null,
      nextStatement: null,
      colour: 120,
      tooltip: "Connect a typed state pointer to the callback handoff block.",
    },
  ]);
}

export type EditorMode = "code" | "psp" | "structs" | "pointers";

const CATEGORIES = [
  { name: "Events", colour: "#a98ae9", types: ["psp_event_key_pressed", "psp_event_project_start"] },
  { name: "PSP Input", colour: "#53a4dc", types: ["psp_map_button"] },
  { name: "Structs", colour: "#e8a653", types: ["psp_struct_state"] },
  { name: "Pointers", colour: "#bf8cf5", types: ["psp_pointer_to_state"] },
  { name: "Libretro", colour: "#91ce67", types: ["libretro_input_poll", "libretro_consume_state"] },
] as const;

export interface PSPBlocksToolbox {
  kind: "categoryToolbox";
  contents: {
    kind: "category";
    name: string;
    colour: string;
    contents: { kind: "block"; type: string }[];
  }[];
}

export function createToolbox(mode: EditorMode): PSPBlocksToolbox {
  const visibleCategories = mode === "psp"
    ? ["Events", "PSP Input"]
    : mode === "structs"
      ? ["Structs"]
      : mode === "pointers"
        ? ["Structs", "Pointers", "Libretro"]
        : CATEGORIES.map((category) => category.name);

  return {
    kind: "categoryToolbox",
    contents: CATEGORIES
      .filter((category) => visibleCategories.includes(category.name))
      .map((category) => ({
        kind: "category",
        name: category.name,
        colour: category.colour,
        contents: category.types.map((type) => ({ kind: "block", type })),
      })),
  };
}

export const WORKSPACE_CONFIGURATION: Blockly.BlocklyOptions = {
  renderer: "zelos",
  grid: { spacing: 16, length: 3, colour: "#344257", snap: true },
  zoom: { controls: true, wheel: true, startScale: 0.9, maxScale: 1.35, minScale: 0.55, scaleSpeed: 1.15 },
  move: { scrollbars: true, drag: true, wheel: true },
  trashcan: true,
};

export const DEFAULT_BLOCKLY_XML = `<xml xmlns="https://developers.google.com/blockly/xml">
  <block type="psp_event_key_pressed" id="event-key" x="48" y="42">
    <field name="KEY">W</field>
    <next>
      <block type="psp_map_button" id="psp-up">
        <field name="BUTTON">D-pad Up</field>
        <next>
          <block type="libretro_input_poll" id="libretro-poll" />
        </next>
      </block>
    </next>
  </block>
  <block type="libretro_consume_state" id="libretro-input-state" x="48" y="300">
    <value name="STATE">
      <block type="psp_pointer_to_state" id="pointer-state">
        <value name="STATE">
          <block type="psp_struct_state" id="struct-state" />
        </value>
      </block>
    </value>
  </block>
</xml>`;

export const BLOCK_TYPE_BY_KIND: Record<BlockKind, string> = {
  event: "psp_event_key_pressed",
  psp: "psp_map_button",
  structure: "psp_struct_state",
  pointer: "psp_pointer_to_state",
  libretro: "libretro_input_poll",
};

export function editorBlockFromBlockly(block: Block): EditorBlock | null {
  switch (block.type) {
    case "psp_event_key_pressed":
      return { id: block.id, kind: "event", title: "when key pressed", detail: `[ ${block.getFieldValue("KEY")} ]`, color: "violet" };
    case "psp_event_project_start":
      return { id: block.id, kind: "event", title: "when project starts", detail: "on launch", color: "violet" };
    case "psp_map_button":
      return { id: block.id, kind: "psp", title: "map to PSP button", detail: `[ ${block.getFieldValue("BUTTON")} ]`, color: "blue" };
    case "psp_struct_state":
      return { id: block.id, kind: "structure", title: "struct PPSSPPInputState", detail: "buttons · analog · frame", color: "orange" };
    case "psp_pointer_to_state":
      return { id: block.id, kind: "pointer", title: "connect pointer", detail: "PPSSPPInputState* → input_state", color: "pink" };
    case "libretro_input_poll":
      return { id: block.id, kind: "libretro", title: "libretro_input_poll()", detail: "read current controller state", color: "lime" };
    case "libretro_consume_state":
      return { id: block.id, kind: "libretro", title: "libretro callback handoff", detail: "typed pointer input", color: "lime" };
    default:
      return null;
  }
}

export function collectPointerEdges(workspace: Workspace): PointerEdge[] {
  const edges: PointerEdge[] = [];
  for (const block of workspace.getAllBlocks(false)) {
    if (block.type === "psp_pointer_to_state") {
      const state = block.getInputTargetBlock("STATE");
      if (state?.type === "psp_struct_state") {
        edges.push({ id: `state:${state.id}->${block.id}`, from: state.id, to: block.id, label: "state*" });
      }
    }
    if (block.type === "libretro_consume_state") {
      const pointer = block.getInputTargetBlock("STATE");
      if (pointer?.type === "psp_pointer_to_state") {
        edges.push({ id: `callback:${pointer.id}->${block.id}`, from: pointer.id, to: block.id, label: "input_state" });
      }
    }
  }
  return edges.sort((left, right) => {
    const rank = (edge: PointerEdge) => edge.label === "state*" ? 0 : 1;
    return rank(left) - rank(right) || left.id.localeCompare(right.id);
  });
}

export function isPadButton(value: string): value is PadButton {
  return (PAD_BUTTONS as readonly string[]).includes(value);
}
