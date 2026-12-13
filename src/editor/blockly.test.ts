import * as Blockly from "blockly/core";
import { describe, expect, it } from "vitest";
import { collectPointerEdges, createToolbox, DEFAULT_BLOCKLY_XML } from "./blockly";

describe("PSPBlocks Blockly workspace", () => {
  it("starts with the W to D-pad Up sample and a typed struct-pointer handoff", () => {
    expect(DEFAULT_BLOCKLY_XML).toContain('<field name="KEY">W</field>');
    expect(DEFAULT_BLOCKLY_XML).toContain('<field name="BUTTON">D-pad Up</field>');
    expect(DEFAULT_BLOCKLY_XML).toContain('type="psp_struct_state"');
    expect(DEFAULT_BLOCKLY_XML).toContain('type="psp_pointer_to_state"');
  });

  it("allows only matching structure and pointer value connectors", () => {
    const workspace = new Blockly.Workspace();
    try {
      const state = workspace.newBlock("psp_struct_state");
      const pointer = workspace.newBlock("psp_pointer_to_state");
      const callback = workspace.newBlock("libretro_consume_state");
      const mapping = workspace.newBlock("psp_map_button");
      const stateInput = pointer.getInput("STATE")?.connection;
      const pointerInput = callback.getInput("STATE")?.connection;
      const checker = workspace.connectionChecker;

      expect(checker.canConnectWithReason(stateInput ?? null, state.outputConnection, false)).toBe(Blockly.Connection.CAN_CONNECT);
      stateInput?.connect(state.outputConnection!);
      expect(checker.canConnectWithReason(pointerInput ?? null, pointer.outputConnection, false)).toBe(Blockly.Connection.CAN_CONNECT);
      pointerInput?.connect(pointer.outputConnection!);
      expect(checker.canConnectWithReason(stateInput ?? null, mapping.previousConnection, false)).toBe(Blockly.Connection.REASON_WRONG_TYPE);
      expect(collectPointerEdges(workspace)).toEqual([
        { id: `state:${state.id}->${pointer.id}`, from: state.id, to: pointer.id, label: "state*" },
        { id: `callback:${pointer.id}->${callback.id}`, from: pointer.id, to: callback.id, label: "input_state" },
      ]);
    } finally {
      workspace.dispose();
    }
  });

  it("limits toolbox categories to the selected editor mode", () => {
    const psp = createToolbox("psp");
    const structs = createToolbox("structs");
    const pointers = createToolbox("pointers");

    expect(psp.contents.map((category) => category.name)).toEqual(["Events", "PSP Input"]);
    expect(structs.contents.map((category) => category.name)).toEqual(["Structs"]);
    expect(pointers.contents.map((category) => category.name)).toEqual(["Structs", "Pointers", "Libretro"]);
  });
});
