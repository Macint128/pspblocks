import { describe, expect, it } from "vitest";
import {
  DEFAULT_MAPPINGS,
  INITIAL_POINTERS,
  restoreState,
  togglePointer,
  updateMapping,
  validateBuildSettings,
} from "./model";

describe("input mapping", () => {
  it("starts with W mapped to D-pad Up", () => {
    expect(DEFAULT_MAPPINGS["D-pad Up"]).toBe("W");
  });

  it("updates a mapping immutably and normalizes letters", () => {
    const next = updateMapping(DEFAULT_MAPPINGS, "D-pad Up", "w");
    expect(next["D-pad Up"]).toBe("W");
    expect(DEFAULT_MAPPINGS["D-pad Up"]).toBe("W");
    expect(next).not.toBe(DEFAULT_MAPPINGS);
  });
});

describe("pointer connections", () => {
  it("adds an edge, removes a toggled edge, and rejects self-links", () => {
    const connected = togglePointer(INITIAL_POINTERS, "psp-up", "struct-state");
    expect(connected).toHaveLength(INITIAL_POINTERS.length + 1);
    expect(togglePointer(connected, "psp-up", "struct-state")).toHaveLength(INITIAL_POINTERS.length);
    expect(togglePointer(connected, "psp-up", "psp-up")).toBe(connected);
  });
});

describe("build settings", () => {
  it("accepts an HTTPS repository and complete build command", () => {
    expect(validateBuildSettings({
      repository: "https://github.com/example/wasm-linux",
      ref: "main",
      sourceDirectory: ".",
      command: "emcmake cmake -S . -B build && cmake --build build",
    })).toEqual([]);
  });

  it("flags malformed repository URLs and missing commands", () => {
    expect(validateBuildSettings({
      repository: "not a repository",
      ref: "main",
      sourceDirectory: ".",
      command: "  ",
    })).toHaveLength(2);
  });
});

describe("persisted state", () => {
  it("restores arrays as arrays rather than object-shaped records", () => {
    const restored = restoreState([{ id: "custom" }], INITIAL_POINTERS);
    expect(Array.isArray(restored)).toBe(true);
    expect(restored).toEqual([{ id: "custom" }]);
  });

  it("merges partial saved settings with defaults", () => {
    const restored = restoreState({ "D-pad Up": "ArrowUp" }, DEFAULT_MAPPINGS);
    expect(restored["D-pad Up"]).toBe("ArrowUp");
    expect(restored.Cross).toBe(DEFAULT_MAPPINGS.Cross);
  });
});
