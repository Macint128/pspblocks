import { useEffect, useMemo, useState } from "react";
import * as Blockly from "blockly/core";
import { BlocklyWorkspace, type ToolboxDefinition } from "react-blockly";
import type { WorkspaceSvg } from "blockly/core";
import {
  BLOCK_TYPE_BY_KIND,
  collectPointerEdges,
  createToolbox,
  DEFAULT_BLOCKLY_XML,
  editorBlockFromBlockly,
  isPadButton,
  type EditorMode,
  WORKSPACE_CONFIGURATION,
} from "./editor/blockly";
import {
  DEFAULT_MAPPINGS,
  INITIAL_BLOCKS,
  INITIAL_POINTERS,
  PAD_BUTTONS,
  createBlock,
  restoreState,
  updateMapping,
  validateBuildSettings,
  type BlockKind,
  type BuildSettings,
  type EditorBlock,
  type InputMappings,
  type PadButton,
  type PointerEdge,
} from "./core/model";

type PageId = "blocks" | "psp" | "build" | "core" | "actions";
const NAV: { id: PageId; label: string; icon: string; hint: string }[] = [
  { id: "blocks", label: "Blocks", icon: "blocks", hint: "Workspace" },
  { id: "psp", label: "PSP Pad Map", icon: "gamepad", hint: "12 controls" },
  { id: "build", label: "WASM Builder", icon: "terminal", hint: "Source setup" },
  { id: "core", label: "Core Lab", icon: "flask", hint: "Test harness" },
  { id: "actions", label: "GitHub Actions", icon: "branch", hint: "CI workflows" },
];

const kindLabels: Record<BlockKind, string> = {
  event: "Events",
  psp: "PSP Input",
  structure: "Structs",
  pointer: "Pointers",
  libretro: "Libretro",
};

const defaultBuild: BuildSettings = {
  repository: "",
  ref: "main",
  sourceDirectory: ".",
  command: "emcmake cmake -S . -B build && cmake --build build",
};

const readStored = <T extends object,>(key: string, fallback: T): T => {
  try {
    const value = localStorage.getItem(key);
    return value ? restoreState(JSON.parse(value), fallback) : fallback;
  } catch {
    return fallback;
  }
};

const readStoredString = (key: string, fallback: string): string => {
  try {
    return localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
};

function Icon({ name, size = 18 }: { name: string; size?: number }) {
  const common = { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true as const };
  const paths: Record<string, import("react").ReactNode> = {
    blocks: <><path d="M5 4h5v5H5zM14 4h5v5h-5zM5 13h5v5H5zM14 13h5v5h-5z" /><path d="M10 6.5h4M7.5 9v4M16.5 9v4M10 15.5h4" /></>,
    gamepad: <><path d="M7 8h10a4 4 0 0 1 3.9 3.1l1 4.3a2.7 2.7 0 0 1-4.5 2.6l-2.1-1.8H8.7l-2.1 1.8a2.7 2.7 0 0 1-4.5-2.6l1-4.3A4 4 0 0 1 7 8Z" /><path d="M7 11v4M5 13h4M15.5 12h.01M18 14.5h.01" /></>,
    terminal: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="m7 9 3 3-3 3M13 16h4" /></>,
    flask: <><path d="M9 3h6M10 3v6l-5.5 9.1A2 2 0 0 0 6.2 21h11.6a2 2 0 0 0 1.7-2.9L14 9V3" /><path d="M8 15h8" /></>,
    branch: <><circle cx="6" cy="5" r="2" /><circle cx="18" cy="6" r="2" /><circle cx="6" cy="19" r="2" /><path d="M6 7v10M18 8a6 6 0 0 1-6 6H9" /></>,
    chevron: <path d="m9 18 6-6-6-6" />,
    plus: <><path d="M12 5v14M5 12h14" /></>,
    check: <path d="m5 12 4 4L19 6" />,
    play: <path d="m8 5 11 7-11 7z" />,
    save: <><path d="M5 3h12l4 4v14H3V3z" /><path d="M7 3v6h10V3M7 21v-8h10v8" /></>,
    copy: <><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3" /></>,
    upload: <><path d="M12 16V4m0 0L7 9m5-5 5 5" /><path d="M4 16v4h16v-4" /></>,
    spark: <><path d="m12 3 1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7L12 3Z" /><path d="m19 16 .7 2.3L22 19l-2.3.7L19 22l-.7-2.3L16 19l2.3-.7L19 16Z" /></>,
    pointer: <><path d="M5 3v16l4-4 3 5 3-2-3-5h6L5 3Z" /></>,
    settings: <><circle cx="12" cy="12" r="3" /><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.7 1l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.7-1l-1.7.7-1.4-2.4L7.3 15a8 8 0 0 1 0-2l-1.4-1.1 1.4-2.4 1.7.7a8 8 0 0 1 1.7-1l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.7 1l1.7-.7 1.4 2.4-1.4 1.1a8 8 0 0 1-.1 2Z" /></>,
  };
  return <svg {...common}>{paths[name] ?? paths.spark}</svg>;
}

function App() {
  const [page, setPage] = useState<PageId>("blocks");
  const [editorMode, setEditorMode] = useState<EditorMode>("code");
  const [initialBlocklyXml] = useState(() => readStoredString("pspblocks-blockly-xml", DEFAULT_BLOCKLY_XML));
  const [blocklyXml, setBlocklyXml] = useState(initialBlocklyXml);
  const [workspace, setWorkspace] = useState<WorkspaceSvg | null>(null);
  const [blocks, setBlocks] = useState<EditorBlock[]>(() => readStored("pspblocks-blocks", INITIAL_BLOCKS));
  const [pointers, setPointers] = useState<PointerEdge[]>(() => readStored("pspblocks-pointers", INITIAL_POINTERS));
  const [mappings, setMappings] = useState<InputMappings>(() => readStored("pspblocks-mappings", DEFAULT_MAPPINGS));
  const [build, setBuild] = useState<BuildSettings>(() => readStored("pspblocks-build", defaultBuild));
  const [selectedBlock, setSelectedBlock] = useState("psp-up");
  const [notice, setNotice] = useState("Workspace ready · local draft");
  const [consoleLines, setConsoleLines] = useState<string[]>(["[11:35:12] Blockly workspace loaded", "[11:35:12] 6 blocks · 2 typed pointer links · local draft"]);

  useEffect(() => { localStorage.setItem("pspblocks-blockly-xml", blocklyXml); }, [blocklyXml]);
  useEffect(() => { localStorage.setItem("pspblocks-blocks", JSON.stringify(blocks)); }, [blocks]);
  useEffect(() => { localStorage.setItem("pspblocks-pointers", JSON.stringify(pointers)); }, [pointers]);
  useEffect(() => { localStorage.setItem("pspblocks-mappings", JSON.stringify(mappings)); }, [mappings]);
  useEffect(() => { localStorage.setItem("pspblocks-build", JSON.stringify(build)); }, [build]);
  useEffect(() => {
    const eventBlock = workspace?.getAllBlocks(false).find((block) => block.type === "psp_event_key_pressed");
    const mappingBlock = eventBlock?.getNextBlock();
    const button = mappingBlock?.type === "psp_map_button" ? String(mappingBlock.getFieldValue("BUTTON") ?? "") : "";
    if (!eventBlock || !isPadButton(button)) return;
    const mappedKey = mappings[button];
    if (eventBlock.getFieldValue("KEY") !== mappedKey) eventBlock.setFieldValue(mappedKey, "KEY");
  }, [workspace, mappings]);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 4200);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const selected = blocks.find((block) => block.id === selectedBlock) ?? blocks[0];
  const pageTitle = NAV.find((item) => item.id === page)?.label ?? "Blocks";

  const log = (message: string) => {
    const timestamp = new Date().toLocaleTimeString("en-GB", { hour12: false });
    setConsoleLines((lines) => [`[${timestamp}] ${message}`, ...lines].slice(0, 6));
  };

  const handleWorkspaceChange = (nextWorkspace: WorkspaceSvg) => {
    const nextBlocks = nextWorkspace.getAllBlocks(false)
      .map(editorBlockFromBlockly)
      .filter((block): block is EditorBlock => block !== null);
    setBlocks((current) => current.length === nextBlocks.length && current.every((block, index) => {
      const next = nextBlocks[index];
      return block.id === next.id && block.kind === next.kind && block.title === next.title && block.detail === next.detail && block.color === next.color;
    }) ? current : nextBlocks);

            const nextPointers = collectPointerEdges(nextWorkspace);
            setPointers((current) => current.length === nextPointers.length && current.every((edge, index) => {
              const next = nextPointers[index];
              return edge.id === next.id && edge.from === next.from && edge.to === next.to && edge.label === next.label;
            }) ? current : nextPointers);

            const nextXml = Blockly.Xml.domToText(Blockly.Xml.workspaceToDom(nextWorkspace));
            setBlocklyXml((current) => current === nextXml ? current : nextXml);

            const selected = Blockly.common.getSelected();
            const selectedId = selected && "id" in selected ? selected.id : null;
            if (typeof selectedId === "string" && nextWorkspace.getBlockById(selectedId)) setSelectedBlock(selectedId);

    const eventBlock = nextWorkspace.getAllBlocks(false).find((block) => block.type === "psp_event_key_pressed");
    const mappingBlock = eventBlock?.getNextBlock();
    const key = String(eventBlock?.getFieldValue("KEY") ?? "");
    const button = mappingBlock?.type === "psp_map_button" ? String(mappingBlock.getFieldValue("BUTTON") ?? "") : "";
    if (key && isPadButton(button)) {
      setMappings((current) => current[button] === key ? current : updateMapping(current, button, key));
    }
  };

  const selectBlock = (id: string) => {
    setSelectedBlock(id);
    workspace?.getBlockById(id)?.select();
  };

  const toggleWorkspacePointer = (from: string, to: string) => {
    const source = workspace?.getBlockById(from);
    const target = workspace?.getBlockById(to);
    const output = source?.outputConnection;
    const input = target?.getInput("STATE")?.connection;
    if (!workspace || !source || !target || !output || !input) {
      setNotice("Choose a struct or pointer block with a typed STATE connector.");
      return;
    }

    const connected = input.targetBlock();
    if (connected?.id === source.id) {
      input.disconnect();
      return;
    }
    if (connected) input.disconnect();
    const reason = workspace.connectionChecker.canConnectWithReason(input, output, false);
    if (reason !== Blockly.Connection.CAN_CONNECT) {
      setNotice("Connector types do not match. Structs connect to pointers; pointers connect to callbacks.");
      return;
    }
    input.connect(output);
  };

  const saveWorkspace = () => {
    const currentXml = workspace ? Blockly.Xml.domToText(Blockly.Xml.workspaceToDom(workspace)) : blocklyXml;
    localStorage.setItem("pspblocks-blockly-xml", currentXml);
    setBlocklyXml(currentXml);
    localStorage.setItem("pspblocks-blocks", JSON.stringify(blocks));
    localStorage.setItem("pspblocks-pointers", JSON.stringify(pointers));
    localStorage.setItem("pspblocks-mappings", JSON.stringify(mappings));
    localStorage.setItem("pspblocks-build", JSON.stringify(build));
    setNotice("Saved in this browser");
    log("Workspace saved to this browser");
  };

  const runPreview = () => {
    setNotice("Editor preview only · no emulator connected");
    log("Preview only: block graph was not compiled or sent to an emulator");
  };

  const addBlock = (kind: BlockKind) => {
    const preset = createBlock(kind);
    if (!workspace) {
      setBlocks((current) => [...current, preset]);
      setSelectedBlock(preset.id);
      return;
    }
    const id = workspace.getBlockById(preset.id) ? `${preset.id}-${Date.now()}` : preset.id;
    const block = workspace.newBlock(BLOCK_TYPE_BY_KIND[kind], id);
    if (block.type === "psp_event_key_pressed") block.setFieldValue(mappings["D-pad Up"], "KEY");
    block.initSvg();
    block.render();
    const index = workspace.getAllBlocks(false).length - 1;
    block.moveBy(56 + (index % 2) * 245, 48 + Math.floor(index / 2) * 105);
    block.select();
    setSelectedBlock(block.id);
    setNotice(`${kindLabels[kind]} block added to Blockly`);
    log(`Added ${kindLabels[kind]} block · ${preset.title}`);
  };

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand-lockup">
          <div className="brand-mark"><span>P</span><i /><b /></div>
          <div><strong>PSP<span>Blocks</span></strong><small>BLOCK WORKBENCH <em>v0.1</em></small></div>
        </div>
        <div className="workspace-switch"><div className="workspace-avatar">PB</div><div className="workspace-name"><b>Untitled project</b><small>Personal workspace</small></div><span className="switch-caret">⌄</span></div>
        <div className="nav-caption">DEVELOPMENT</div>
        <nav className="side-nav" aria-label="Main sections">
          {NAV.map((item) => (
            <button key={item.id} onClick={() => setPage(item.id)} className={`nav-item ${page === item.id ? "active" : ""}`}>
              <span className="nav-icon"><Icon name={item.icon} /></span><span className="nav-copy"><b>{item.label}</b><small>{item.hint}</small></span>{page === item.id && <i className="active-bar" />}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="side-divider" />
          <button className="nav-item muted" onClick={() => setNotice("Project settings are local to this prototype")}><span className="nav-icon"><Icon name="settings" /></span><span className="nav-copy"><b>Settings</b><small>Project preferences</small></span></button>
          <div className="profile-card"><div className="profile-avatar">J</div><div className="profile-copy"><b>Junho's workspace</b><small>Local draft</small></div><span className="online-dot" /></div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumb"><span>Projects</span><Icon name="chevron" size={14} /><b>Untitled project</b><span className="crumb-slash">/</span><strong>{pageTitle}</strong></div>
          <div className="topbar-actions"><div className="sync-state"><span className="sync-dot" /> All changes saved</div><button className="button button-quiet" onClick={saveWorkspace}><Icon name="save" size={15} /> Save</button><button className="button button-run" onClick={runPreview}><Icon name="play" size={15} /> Run preview</button></div>
        </header>

        {page === "blocks" && <BlocksPage
          blocks={blocks}
          pointers={pointers}
          selected={selected}
          selectedId={selectedBlock}
          mode={editorMode}
          mappings={mappings}
          initialXml={blocklyXml}
          onMode={setEditorMode}
          onSelect={selectBlock}
          onAdd={addBlock}
          onTogglePointer={toggleWorkspacePointer}
          onWorkspaceReady={setWorkspace}
          onWorkspaceChange={handleWorkspaceChange}
          onXmlChange={setBlocklyXml}
          onNotice={setNotice}
        />}
        {page === "psp" && <PspPage mappings={mappings} onMappings={setMappings} />}
        {page === "build" && <BuildPage settings={build} onChange={setBuild} onLog={log} onNotice={setNotice} />}
        {page === "core" && <CorePage onLog={log} />}
        {page === "actions" && <ActionsPage />}

        <footer className="console-bar"><div className="console-title"><span className="console-led" /><b>OUTPUT</b><small>LOCAL CONSOLE</small></div><div className="console-lines">{consoleLines.slice(0, 2).map((line) => <span key={line}>{line}</span>)}</div><button className="console-clear" onClick={() => setConsoleLines([])}>Clear</button></footer>
      </main>
      {notice && <div className="toast"><span className="toast-dot" />{notice}</div>}
    </div>
  );
}

function BlocksPage({ blocks, pointers, selected, selectedId, mode, mappings, initialXml, onMode, onSelect, onAdd, onTogglePointer, onWorkspaceReady, onWorkspaceChange, onXmlChange, onNotice }: {
  blocks: EditorBlock[];
  pointers: PointerEdge[];
  selected?: EditorBlock;
  selectedId: string;
  mode: EditorMode;
  mappings: InputMappings;
  initialXml: string;
  onMode: (mode: EditorMode) => void;
  onSelect: (id: string) => void;
  onAdd: (kind: BlockKind) => void;
  onTogglePointer: (from: string, to: string) => void;
  onWorkspaceReady: (workspace: WorkspaceSvg | null) => void;
  onWorkspaceChange: (workspace: WorkspaceSvg) => void;
  onXmlChange: (xml: string) => void;
  onNotice: (message: string) => void;
}) {
  const [source, setSource] = useState("struct-state");
  const [target, setTarget] = useState("pointer-state");
  const toolboxConfiguration = useMemo(() => createToolbox(mode) as ToolboxDefinition, [mode]);
  const addKinds: BlockKind[] = mode === "psp" ? ["psp", "event"] : mode === "structs" ? ["structure"] : mode === "pointers" ? ["pointer"] : ["event", "psp", "structure", "pointer", "libretro"];
  const modes: { id: EditorMode; label: string; count?: string }[] = [
    { id: "code", label: "Code", count: String(blocks.length).padStart(2, "0") },
    { id: "psp", label: "PSP Blocks", count: "12" },
    { id: "structs", label: "Structs", count: "03" },
    { id: "pointers", label: "Pointers", count: String(pointers.length).padStart(2, "0") },
  ];
  const heading = mode === "code" ? "Input pipeline" : mode === "psp" ? "PSP input blocks" : mode === "structs" ? "Grouped structures" : "Pointer connections";

  return (
    <div className="page-content editor-page">
      <div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-line" /> PSP INPUT · LIBRETRO</div><h1>Build with blocks<span className="heading-period">.</span></h1><p>Drag, snap, and type-check PSP/libretro blocks in a Blockly workspace.</p></div><div className="heading-meta"><span className="pill pill-green"><span /> DRAFT</span><span className="project-path">main / input-map</span></div></div>
      <div className="editor-tabs" role="tablist" aria-label="Block editor views">{modes.map((item) => <button key={item.id} role="tab" aria-selected={mode === item.id} className={mode === item.id ? "selected" : ""} onClick={() => onMode(item.id)}>{item.label}<span>{item.count}</span></button>)}<div className="tab-spacer" /><div className="canvas-tools"><span className="zoom-label">BLOCKLY</span><button title="Add selected block" onClick={() => onAdd(mode === "psp" ? "psp" : mode === "structs" ? "structure" : mode === "pointers" ? "pointer" : "event")}><Icon name="plus" size={16} /></button></div></div>

      <div className="editor-grid">
        <section className="toolbox-panel panel">
          <div className="panel-title-row"><div><span className="section-kicker">QUICK ADD</span><h2>Blocks</h2></div><button className="square-button" title="Add block" onClick={() => onAdd(addKinds[0] ?? "psp")}><Icon name="plus" size={15} /></button></div>
          <div className="tool-search"><span>⌕</span><span>Native Blockly toolbox</span></div>
          <div className="category-label">INSERT BLOCK</div>
          <div className="category-list">{(["event", "psp", "structure", "pointer", "libretro"] as BlockKind[]).map((kind) => <button className={`category-row ${kind}`} key={kind} onClick={() => onAdd(kind)}><span className="category-swatch" /><b>{kindLabels[kind]}</b><span className="category-count">{kind === "psp" ? "12" : kind === "structure" ? "03" : "02"}</span></button>)}</div>
          <div className="toolbox-note"><Icon name="spark" size={15} /><span>Drag from Blockly's toolbox or quick-add a block here. Connections are type-checked.</span></div>
        </section>

        <section className="canvas-panel panel">
          <div className="canvas-header"><div><span className="canvas-breadcrumb">BLOCKLY WORKSPACE <span>/</span> {mode === "code" ? "SCRIPT" : modes.find((item) => item.id === mode)?.label.toUpperCase()}</span><h2>{heading}</h2></div><div className="canvas-actions"><span className="small-status"><i /> {blocks.length} blocks</span><button className="square-button" onClick={() => onAdd(mode === "psp" ? "psp" : mode === "structs" ? "structure" : mode === "pointers" ? "pointer" : "event")}><Icon name="plus" size={15} /></button></div></div>
          <div className={`canvas-body mode-${mode}`}>
            <div className="canvas-watermark workspace-watermark">BLOCKLY<span>·</span>DRAG & CONNECT</div>
            <BlocklyWorkspace
              className="blockly-host"
              initialXml={initialXml}
              toolboxConfiguration={toolboxConfiguration}
              workspaceConfiguration={WORKSPACE_CONFIGURATION}
              onInject={onWorkspaceReady}
              onDispose={() => onWorkspaceReady(null)}
              onWorkspaceChange={onWorkspaceChange}
              onXmlChange={onXmlChange}
              onImportXmlError={() => onNotice("Saved Blockly workspace could not be restored")}
            />
            <div className="canvas-coordinate">DRAG BLOCKS · CONNECT MATCHED TYPES</div>
          </div>
          <div className="canvas-footer"><span><i /> Blockly drag-and-drop · workspace XML saved locally</span><span>Use Blockly zoom controls</span></div>
        </section>

        <aside className="inspector-panel panel"><div className="inspector-head"><div><span className="section-kicker">INSPECTOR</span><h2>Properties</h2></div><button className="square-button" title="Inspector options"><Icon name="settings" size={14} /></button></div>{selected ? <><div className={`inspector-color ${selected.color}`}><span className="inspector-block-icon">{selected.kind === "pointer" ? "↗" : selected.kind === "structure" ? "▦" : selected.kind === "psp" ? "✣" : selected.kind === "event" ? "⚡" : "⌘"}</span><div><b>{kindLabels[selected.kind]}</b><small>BLOCK NODE · {selected.id}</small></div><span className="mini-more">•••</span></div><div className="property-section"><label>LABEL</label><div className="property-value">{selected.title}</div></div><div className="property-section"><label>OUTPUT</label><div className="property-value code-value">{selected.detail}</div></div><div className="property-section"><label>CONNECTOR TYPE</label><div className="type-chip"><span className={selected.kind === "pointer" ? "violet" : selected.kind === "structure" ? "orange" : "blue"} />{selected.kind === "pointer" ? "Pointer · *" : selected.kind === "structure" ? "Struct bundle" : selected.kind === "event" ? "Event · hat" : "Value · data"}</div></div><div className="inspector-section-title"><span>DATA FLOW</span><small>{pointers.filter((edge) => edge.from === selected.id || edge.to === selected.id).length} LINKS</small></div><div className="flow-mini">{pointers.filter((edge) => edge.from === selected.id || edge.to === selected.id).map((edge) => <div className="flow-mini-row" key={edge.id}><span className="flow-line" /><span>{edge.from === selected.id ? "→" : "←"}</span><b>{blocks.find((block) => block.id === (edge.from === selected.id ? edge.to : edge.from))?.title ?? "Unknown block"}</b></div>)}{pointers.filter((edge) => edge.from === selected.id || edge.to === selected.id).length === 0 && <span className="inspector-empty">No links attached</span>}</div><div className="inspector-tip"><Icon name="spark" size={15} /><span>Blocks use real Blockly connectors. Code generation and PPSSPP execution are not connected.</span></div></> : <div className="inspector-placeholder">Select a block to inspect its properties.</div>}</aside>
      </div>
      <div className="editor-status-row"><span><i className="status-lime" /> Ready</span><span>{mappings["D-pad Up"]} → D-pad Up</span><span>{pointers.length} typed pointer links</span><span className="status-right">No compiler attached</span></div>
    </div>
  );
}

function PspPage({ mappings, onMappings }: { mappings: InputMappings; onMappings: (next: InputMappings) => void }) {
  const [listening, setListening] = useState<PadButton | null>(null);
  const [pressedKey, setPressedKey] = useState("");
  useEffect(() => {
    if (!listening) return;
    const onKeyDown = (event: KeyboardEvent) => {
      event.preventDefault();
      onMappings(updateMapping(mappings, listening, event.key));
      setPressedKey(event.key.length === 1 ? event.key.toUpperCase() : event.key);
      setListening(null);
    };
    window.addEventListener("keydown", onKeyDown, { once: true });
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [listening, mappings, onMappings]);
  const keyFor = (button: PadButton) => mappings[button] || "—";
  const padButtons: { id: PadButton; text: string; cls: string }[] = [
    { id: "Triangle", text: "△", cls: "triangle" }, { id: "Circle", text: "○", cls: "circle" }, { id: "Cross", text: "×", cls: "cross" }, { id: "Square", text: "□", cls: "square" },
  ];
  return <div className="page-content subpage psp-page"><div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-line blue" /> CONTROLLER CONFIGURATION</div><h1>PSP Pad Map<span className="heading-period">.</span></h1><p>Map keyboard inputs to PSP joypad buttons.</p></div><div className="heading-meta"><span className="pill pill-blue"><span /> 12 MAPPINGS</span><span className="project-path">LOCAL · BROWSER STORAGE</span></div></div>
    <div className="psp-layout"><section className="pad-preview panel"><div className="panel-title-row"><div><span className="section-kicker">DEVICE PREVIEW</span><h2>PSP Controller</h2></div><span className="hardware-label">PSP · 2000</span></div><div className="console-device"><div className="device-surface"><div className="device-brand"><span>SONY</span><b>PSP</b></div><div className="device-screen"><div className="screen-glow"/><div className="screen-ui"><span>INPUT TEST</span><b>{pressedKey ? `${pressedKey} PRESSED` : "READY"}</b><small>PORT 0 · JOYPAD</small></div><div className="screen-corner">PSP<span>·</span>BLOCKS</div></div><div className="device-dpad"><button className={`dpad-up ${listening === "D-pad Up" ? "listening" : ""}`} onClick={() => setListening("D-pad Up")}>↑</button><button className="dpad-right" onClick={() => setListening("D-pad Right")}>→</button><button className="dpad-down" onClick={() => setListening("D-pad Down")}>↓</button><button className="dpad-left" onClick={() => setListening("D-pad Left")}>←</button><span className="dpad-center">✣</span></div><div className="device-face-buttons">{padButtons.map((button) => <button key={button.id} className={`face-button ${button.cls} ${listening === button.id ? "listening" : ""}`} onClick={() => setListening(button.id)}>{button.text}</button>)}</div><div className="device-speaker left-speaker">•••<br/>•••<br/>•••</div><div className="device-speaker right-speaker">•••<br/>•••<br/>•••</div><span className="device-label">HOME</span><span className="device-label select-label">SELECT</span><div className="device-meta"><span>ANALOG</span><div className="analog-stick"><i/></div></div></div></div><div className="pad-caption"><span>Tap any pad control to remap it.</span><span><i /> Key capture active when armed</span></div></section>
    <section className="mapping-panel panel"><div className="panel-title-row"><div><span className="section-kicker">KEYBOARD → PSP</span><h2>Input bindings</h2></div><button className="button button-quiet compact" onClick={() => { onMappings(DEFAULT_MAPPINGS); setListening(null); }}>Reset</button></div><div className="mapping-hint"><Icon name="spark" size={15} /><span>Choose <b>Remap</b>, then press any key. Default: <kbd>W</kbd> → D-pad Up.</span></div><div className="mapping-table"><div className="mapping-head"><span>PSP BUTTON</span><span>KEY</span><span /></div>{PAD_BUTTONS.map((button) => <div className={`mapping-row ${listening === button ? "row-listening" : ""}`} key={button}><span className="mapping-button-name"><span className={`mapping-dot ${button.startsWith("D-pad") ? "blue" : "lime"}`} />{button}</span><kbd className="mapping-key">{keyFor(button)}</kbd><button className={`remap-button ${listening === button ? "armed" : ""}`} onClick={() => setListening(listening === button ? null : button)}>{listening === button ? "Press a key…" : "Remap"}</button></div>)}</div><div className="mapping-foot"><span><i className="saved-dot" /> Auto-saved to this browser</span><span>12 / 12 active</span></div></section></div>
    <div className="info-strip"><div className="info-icon"><Icon name="gamepad" size={17} /></div><p>These bindings are stored locally for the prototype. A browser keyboard map is not yet forwarded to a running PPSSPP or libretro core.</p><button onClick={() => setListening("D-pad Up")}>Remap D-pad Up <Icon name="chevron" size={14} /></button></div>
  </div>;
}

function BuildPage({ settings, onChange, onLog, onNotice }: { settings: BuildSettings; onChange: (settings: BuildSettings) => void; onLog: (message: string) => void; onNotice: (message: string) => void }) {
  const [dryRun, setDryRun] = useState<string[]>([]);
  const [toolchain, setToolchain] = useState("Emscripten · CMake");
  const update = (key: keyof BuildSettings, value: string) => onChange({ ...settings, [key]: value });
  const handleDryRun = () => {
    const errors = validateBuildSettings(settings);
    if (!settings.repository.trim()) errors.push("Add a source repository before configuring a real build.");
    if (errors.length) {
      setDryRun(errors.map((error) => `ERROR  ${error}`));
      onNotice("Dry-run needs configuration");
      onLog("Build dry-run blocked · repository is not connected");
      return;
    }
    setDryRun(["OK     Repository settings are syntactically valid.", `INFO   Source: ${settings.repository} · ${settings.ref}`, `INFO   Toolchain: ${toolchain}`, "NOTE   Dry-run only. No repository was fetched and no compiler was run."]);
    onNotice("Configuration checked · no build executed");
    onLog("Build settings validated in local dry-run only");
  };
  return <div className="page-content subpage build-page"><div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-line orange" /> BUILD CONFIGURATION</div><h1>WASM Builder<span className="heading-period">.</span></h1><p>Prepare a Linux/WASM source project for an Emscripten build.</p></div><div className="heading-meta"><span className="pill pill-amber"><span /> CONFIG ONLY</span><span className="project-path">NO REPO CONNECTED</span></div></div>
    <div className="build-grid"><section className="build-config panel"><div className="panel-title-row"><div><span className="section-kicker">SOURCE PROJECT</span><h2>External repository</h2></div><span className="step-badge">01 / 03</span></div><div className="build-info-banner"><div className="warning-icon">i</div><p><b>Source is not connected.</b> Add a repository below to prepare the workflow. The browser will not clone or execute remote code.</p></div><div className="form-grid"><label className="form-field full"><span>REPOSITORY <small>HTTPS URL or owner/repo</small></span><div className="input-with-icon"><Icon name="branch" size={15} /><input value={settings.repository} onChange={(event) => update("repository", event.target.value)} placeholder="https://github.com/owner/wasm-linux" /></div></label><label className="form-field"><span>BRANCH / TAG</span><input value={settings.ref} onChange={(event) => update("ref", event.target.value)} placeholder="main" /></label><label className="form-field"><span>SOURCE DIRECTORY</span><input value={settings.sourceDirectory} onChange={(event) => update("sourceDirectory", event.target.value)} placeholder="." /></label><label className="form-field"><span>TOOLCHAIN</span><select value={toolchain} onChange={(event) => setToolchain(event.target.value)}><option>Emscripten · CMake</option><option>Emscripten · Make</option><option>WASI SDK · CMake</option><option>Custom command</option></select></label><label className="form-field"><span>BUILD OUTPUT</span><input value="build/ · .wasm + JS" readOnly /></label><label className="form-field full"><span>BUILD COMMAND <small>previewed, not executed in browser</small></span><textarea rows={3} value={settings.command} onChange={(event) => update("command", event.target.value)} /></label></div><div className="build-actions"><button className="button button-quiet" onClick={() => { localStorage.setItem("pspblocks-build", JSON.stringify(settings)); onNotice("Build settings saved in this browser"); onLog("Build configuration saved locally"); }}><Icon name="save" size={15} /> Save config</button><button className="button button-amber" onClick={handleDryRun}><Icon name="play" size={15} /> Validate dry-run</button></div></section>
      <aside className="build-side"><section className="pipeline-card panel"><div className="panel-title-row"><div><span className="section-kicker">BUILD PIPELINE</span><h2>Three steps</h2></div><Icon name="terminal" size={17} /></div><div className="pipeline-step"><span className="pipeline-number active">01</span><div><b>Import source</b><small>{settings.repository ? "Repository configured" : "Waiting for a repository"}</small></div><span className={`step-state ${settings.repository ? "done" : "waiting"}`}>{settings.repository ? "READY" : "WAIT"}</span></div><div className="pipeline-step"><span className="pipeline-number">02</span><div><b>Compile with Emscripten</b><small>Uses CMake preset / command</small></div><span className="step-state waiting">WAIT</span></div><div className="pipeline-step"><span className="pipeline-number">03</span><div><b>Run core tests</b><small>CTest or configured suite</small></div><span className="step-state waiting">WAIT</span></div><div className="pipeline-foot"><Icon name="spark" size={14} /><span>CI template included · external job is opt-in</span></div></section><section className="terminal-card panel"><div className="terminal-head"><div><span className="terminal-leds"><i/><i/><i/></span><b>BUILD OUTPUT</b></div><small>DRY-RUN</small></div><div className="terminal-output">{dryRun.length ? dryRun.map((line, index) => <div key={`${line}-${index}`} className={line.startsWith("ERROR") ? "terminal-error" : line.startsWith("NOTE") ? "terminal-note" : ""}>{line}</div>) : <><div className="terminal-muted">$ pspblocks build --validate</div><div className="terminal-muted">No command executed.</div><div className="terminal-cursor">_</div></>}</div><div className="terminal-foot"><span><i /> Local UI validation</span><span>0.0s</span></div></section></aside></div>
    <div className="build-note"><span>!</span><p><b>Execution boundary:</b> a real import/compile needs the actual source repository, its supported build system, and a runner. Configure `PSP_WASM_REPOSITORY`, `PSP_WASM_REF`, `PSP_WASM_SOURCE_DIR` and optional CMake args in GitHub Actions Variables to enable the sample CI build.</p></div>
  </div>;
}

function CorePage({ onLog }: { onLog: (message: string) => void }) {
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState<{ name: string; state: string; ms: string }[]>([]);
  const runSuite = () => {
    setRunning(true);
    setResults([]);
    onLog("Core Lab sample suite started · mock fixture");
    window.setTimeout(() => {
      const sample = [
        { name: "input_poll_callback", state: "MOCK PASS", ms: "0.4ms" },
        { name: "joypad_state_read", state: "MOCK PASS", ms: "0.7ms" },
        { name: "pointer_state_handoff", state: "MOCK PASS", ms: "0.5ms" },
      ];
      setResults(sample);
      setRunning(false);
      onLog("Core Lab sample suite complete · mock results only (not PPSSPP)");
    }, 700);
  };
  return <div className="page-content subpage core-page"><div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-line violet" /> CORE ANALYSIS & TEST SETUP</div><h1>Libretro Core Lab<span className="heading-period">.</span></h1><p>Inspect callback surfaces and organize the PPSSPP test harness.</p></div><div className="heading-meta"><span className="pill pill-violet"><span /> FIXTURE MODE</span><span className="project-path">NO CORE ATTACHED</span></div></div>
    <div className="core-warning panel"><div className="core-warning-icon">i</div><div><b>PPSSPP core is not connected</b><p>The panel below is a mock fixture. It does not reverse engineer, compile, or run a libretro PPSSPP core.</p></div><button className="button button-quiet compact" onClick={() => document.getElementById("core-repo")?.focus()}>Set source <Icon name="chevron" size={13} /></button></div>
    <div className="core-grid"><section className="core-setup panel"><div className="panel-title-row"><div><span className="section-kicker">CORE TARGET</span><h2>Test configuration</h2></div><span className="step-badge">LIBRETRO · PPSSPP</span></div><label className="form-field"><span>CORE REPOSITORY / LOCAL PATH</span><input id="core-repo" placeholder="e.g. https://github.com/libretro/ppsspp" /></label><div className="core-meta-row"><label className="form-field"><span>CORE ENTRY</span><input value="retro_run() → input_state()" readOnly /></label><label className="form-field"><span>TEST FIXTURE</span><select defaultValue="Input callback smoke tests"><option>Input callback smoke tests</option><option>Controller state mapping</option><option>Pointer / struct handoff</option></select></label></div><div className="analysis-checklist"><div className="checklist-title"><span className="section-kicker">REVIEW CHECKLIST</span><span>SETUP NOTES</span></div>{["retro_set_environment / callback registration", "retro_input_poll + retro_input_state sequence", "Joypad ID ↔ PSP button mapping", "Pointer ownership and state lifetime"].map((item, index) => <div className="check-row" key={item}><span className="check-number">0{index + 1}</span><span>{item}</span><span className="check-state">{index < 2 ? "TODO" : "TODO"}</span></div>)}</div></section>
      <section className="core-results panel"><div className="results-head"><div><span className="section-kicker">TEST HARNESS</span><h2>Latest run</h2></div><button className="button button-violet" disabled={running} onClick={runSuite}><Icon name="play" size={14} /> {running ? "Running fixture…" : "Run sample suite"}</button></div><div className="mock-banner"><span className="mock-icon">∿</span><div><b>MOCK FIXTURE</b><small>Sample output · not a core execution</small></div><span className="mock-pill">NO CORE</span></div>{running && <div className="running-indicator"><span className="spinner" /> Running the sample fixture…</div>}{!running && results.length === 0 && <div className="results-empty"><div className="empty-graphic"><span>▶</span><i/><i/><i/></div><b>No sample run yet</b><small>Run the mock suite to preview the result layout.</small></div>}{results.length > 0 && <div className="result-list">{results.map((result) => <div className="result-row" key={result.name}><span className="result-check"><Icon name="check" size={13}/></span><code>{result.name}</code><span className="result-state">{result.state}</span><small>{result.ms}</small></div>)}<div className="result-summary"><b>3 / 3</b><span>mock fixture cases</span><small>All sample checks are mock output.</small></div></div>}</section></div>
    <div className="core-note"><Icon name="flask" size={17} /><p>To run a real test, connect the exact core source, compile target and upstream test command. No PPSSPP reverse-engineering findings or test results are included in this prototype.</p><span>REQUIRES SOURCE</span></div>
  </div>;
}

function ActionsPage() {
  const [selected, setSelected] = useState<"web" | "wasm" | "expo">("web");
  const [copied, setCopied] = useState(false);
  const cards = [
    { id: "web" as const, name: "Web checks", file: "ci.yml", tag: "ACTIVE", desc: "npm test + Vite production build", icon: "blocks", tone: "lime" },
    { id: "wasm" as const, name: "External WASM", file: "ci.yml", tag: "OPT-IN", desc: "Emscripten + CMake build job", icon: "terminal", tone: "orange" },
    { id: "expo" as const, name: "Expo export", file: "expo.yml", tag: "MANUAL", desc: "Optional Expo GitHub Action", icon: "spark", tone: "violet" },
  ];
  const snippets: Record<typeof selected, string> = {
    web: `on: [push, pull_request]\njobs:\n  web:\n    steps:\n      - uses: actions/checkout@v4\n      - uses: actions/setup-node@v4\n        with: { node-version: 22, cache: npm }\n      - run: npm ci\n      - run: npm test\n      - run: npm run build`,
    wasm: `# Configure repository Variables first\nPSP_WASM_REPOSITORY=owner/repo\nPSP_WASM_REF=main\nPSP_WASM_SOURCE_DIR=.\n\n# Optional private repo secret\nPSP_WASM_TOKEN=...\n\n# CI checks for CMakeLists.txt, then runs:\nemcmake cmake -S <src> -B build\ncmake --build build --parallel`,
    expo: `# Manual workflow: .github/workflows/expo.yml\n# Add an Expo app at apps/expo/ first.\n# Add EXPO_TOKEN in GitHub Actions secrets.\nexpo/expo-github-action@v8\nnpx expo export --platform all`,
  };
  const copySnippet = async () => {
    try { await navigator.clipboard.writeText(snippets[selected]); setCopied(true); window.setTimeout(() => setCopied(false), 1500); } catch { setCopied(false); }
  };
  return <div className="page-content subpage actions-page"><div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-line lime" /> AUTOMATION</div><h1>GitHub Actions<span className="heading-period">.</span></h1><p>Build the web IDE and prepare optional WASM/Expo workflows.</p></div><div className="heading-meta"><span className="pill pill-green"><span /> 3 WORKFLOWS</span><span className="project-path">.github / workflows</span></div></div>
    <div className="actions-layout"><section className="workflow-list panel"><div className="panel-title-row"><div><span className="section-kicker">WORKFLOW FILES</span><h2>Automation</h2></div><span className="github-mark">GH</span></div>{cards.map((card) => <button key={card.id} onClick={() => { setSelected(card.id); setCopied(false); }} className={`workflow-row ${selected === card.id ? "chosen" : ""}`}><span className={`workflow-icon ${card.tone}`}><Icon name={card.icon} size={16} /></span><span className="workflow-copy"><b>{card.name}</b><small>{card.file} · {card.desc}</small></span><span className={`workflow-tag ${card.tone}`}>{card.tag}</span><Icon name="chevron" size={15} /></button>)}<div className="workflow-tip"><Icon name="spark" size={15} /><p>Web CI runs on push and pull request. The WASM job waits for repository Variables. Expo CI is manual and skips until an Expo app exists.</p></div></section>
      <section className="workflow-detail panel"><div className="workflow-detail-head"><div><span className="section-kicker">SELECTED WORKFLOW</span><h2>{cards.find((card) => card.id === selected)?.name}</h2></div><span className={`workflow-tag ${cards.find((card) => card.id === selected)?.tone}`}>{cards.find((card) => card.id === selected)?.tag}</span></div><div className="workflow-file-path"><Icon name="branch" size={14} /> .github/workflows/{cards.find((card) => card.id === selected)?.file}<button onClick={copySnippet}><Icon name={copied ? "check" : "copy"} size={14} /> {copied ? "Copied" : "Copy snippet"}</button></div><pre className="workflow-code"><code>{snippets[selected].split("\n").map((line, index) => <span className="code-line" key={`${index}-${line}`}><i>{String(index + 1).padStart(2, "0")}</i>{line || " "}</span>)}</code></pre><div className="workflow-security"><span className="security-icon">✓</span><p><b>Least privilege</b><small>Read-only repository permission by default. Add only the source token needed for a private external repository.</small></p></div></section></div>
    <div className="actions-note"><span>i</span><p>The workflows are included in the project. External WASM compilation is opt-in and currently assumes a CMake project. Expo workflow is a future-app template; this web project does not currently contain a React Native Expo app.</p></div>
  </div>;
}

export default App;
