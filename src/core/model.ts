export const PAD_BUTTONS = [
  "D-pad Up",
  "D-pad Down",
  "D-pad Left",
  "D-pad Right",
  "Cross",
  "Circle",
  "Square",
  "Triangle",
  "L Trigger",
  "R Trigger",
  "Start",
  "Select",
] as const;

export type PadButton = (typeof PAD_BUTTONS)[number];
export type InputMappings = Record<PadButton, string>;

export const DEFAULT_MAPPINGS: InputMappings = {
  "D-pad Up": "W",
  "D-pad Down": "S",
  "D-pad Left": "A",
  "D-pad Right": "D",
  Cross: "J",
  Circle: "K",
  Square: "U",
  Triangle: "I",
  "L Trigger": "Q",
  "R Trigger": "E",
  Start: "Enter",
  "Select": "Shift",
};

export function restoreState<T extends object>(stored: unknown, fallback: T): T {
  if (Array.isArray(fallback)) return (Array.isArray(stored) ? stored : fallback) as T;
  if (stored && typeof stored === "object" && !Array.isArray(stored)) {
    return { ...fallback, ...stored } as T;
  }
  return fallback;
}

export type BlockKind = "event" | "psp" | "structure" | "pointer" | "libretro";
export interface EditorBlock {
  id: string;
  kind: BlockKind;
  title: string;
  detail: string;
  color: string;
}

export interface PointerEdge {
  id: string;
  from: string;
  to: string;
  label: string;
}

export const INITIAL_BLOCKS: EditorBlock[] = [
  { id: "event-key", kind: "event", title: "when key pressed", detail: "[ W ]", color: "violet" },
  { id: "psp-up", kind: "psp", title: "map to PSP button", detail: "[ D-pad Up ]", color: "blue" },
  { id: "struct-state", kind: "structure", title: "struct PPSSPPInputState", detail: "buttons · analog · frame", color: "orange" },
  { id: "pointer-state", kind: "pointer", title: "connect pointer", detail: "PPSSPPInputState* → input_state", color: "pink" },
  { id: "libretro-poll", kind: "libretro", title: "libretro_input_poll()", detail: "read current controller state", color: "lime" },
  { id: "libretro-input-state", kind: "libretro", title: "libretro callback handoff", detail: "typed pointer input", color: "lime" },
];

export const INITIAL_POINTERS: PointerEdge[] = [
  { id: "ptr-1", from: "struct-state", to: "pointer-state", label: "state*" },
  { id: "ptr-2", from: "pointer-state", to: "libretro-input-state", label: "input_state" },
];

export function updateMapping(mappings: InputMappings, button: PadButton, key: string): InputMappings {
  const normalized = key === " " ? "Space" : key.length === 1 ? key.toUpperCase() : key;
  return { ...mappings, [button]: normalized };
}

let nextBlockId = 1;
export function createBlock(kind: BlockKind): EditorBlock {
  const presets: Record<BlockKind, Omit<EditorBlock, "id">> = {
    event: { kind, title: "when project starts", detail: "on launch", color: "violet" },
    psp: { kind, title: "read PSP button", detail: "[ Cross ]", color: "blue" },
    structure: { kind, title: "struct InputFrame", detail: "buttons · axes", color: "orange" },
    pointer: { kind, title: "connect pointer", detail: "InputFrame* → frame", color: "pink" },
    libretro: { kind, title: "libretro_input_state()", detail: "port 0 · joypad", color: "lime" },
  };
  return { id: `new-${nextBlockId++}`, ...presets[kind] };
}

export function togglePointer(edges: PointerEdge[], from: string, to: string): PointerEdge[] {
  if (from === to) return edges;
  const existing = edges.find((edge) => edge.from === from && edge.to === to);
  if (existing) return edges.filter((edge) => edge.id !== existing.id);
  return [...edges, { id: `ptr-${Date.now()}-${edges.length}`, from, to, label: "data*" }];
}

export interface BuildSettings {
  repository: string;
  ref: string;
  sourceDirectory: string;
  command: string;
}

export function validateBuildSettings(settings: BuildSettings): string[] {
  const errors: string[] = [];
  if (settings.repository && !/^https?:\/\//i.test(settings.repository) && !/^[\w.-]+\/[\w.-]+$/.test(settings.repository)) {
    errors.push("Repository must be an HTTPS URL or owner/repo.");
  }
  if (!settings.ref.trim()) errors.push("A branch or tag is required.");
  if (!settings.command.trim()) errors.push("A build command is required.");
  return errors;
}
