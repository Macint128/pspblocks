# PSPBlocks — Architecture & Design

## Product shape
A browser-first React + TypeScript workspace for assembling Scratch-like PSP input and libretro blocks. The current release is a front-end prototype: input maps and build settings persist in local storage; build previews and the core harness are explicitly labeled dry-run/sample behavior. The external WASM Linux project and PPSSPP/libretro source are not included because no repository or artifact was supplied.

## Design direction
Three possible directions considered: terminal-native neon (0.08), playful toy-like Scratch blocks (0.08), and a restrained dark hardware lab (0.08). Chosen: **dark hardware lab with Scratch's colorful tactile blocks**.

- **Design Movement:** A compact instrument panel meets a modern node-based code editor, with tactile block shapes inspired by Scratch.
- **Core Principles:** Make state visible; distinguish PSP input, data structures, pointers, and builds by color; keep the canvas dominant; disclose simulated work clearly.
- **Color Philosophy:** Deep indigo-charcoal provides a calm bench for focused work. Acid lime marks ready/running actions, cobalt identifies input, violet denotes pointers, and amber denotes build/configuration.
- **Layout Paradigm:** Persistent narrow tool rail, a wide graph-like workbench, and an inspector dock; purpose-built secondary tabs for mapping, build setup, core lab, and automation.
- **Signature Elements:** Rounded bracket-shaped block sockets; dotted graph paper; small signal/status pills and colored pointer cables.
- **Interaction Philosophy:** Direct manipulation for adding/selecting blocks; keyboard capture for mapping PSP controls; every action reports whether it is local, dry-run, or connected.
- **Animation:** Short 120–180 ms transitions for tab changes, pressed keys, and status indicators; no looping motion except a subtle active status pulse.
- **Typography System:** System sans for headings and labels; a compact system monospace stack for keys, paths, commands, and console output.
- **Brand Essence:** A focused block workbench for PSP/libretro tinkering; precise, playful, experimental.
- **Brand Voice:** Short technical labels with an approachable workshop tone. Examples: “Map a key to a PSP button.” “Source not connected — save a repository to prepare the build.”
- **Wordmark & Logo:** A custom square chip mark with a P-shaped trace and two connector nodes, paired with the PSPBlocks wordmark.
- **Signature Brand Color:** Signal lime `#B8F36B`.

## Project structure
- `src/App.tsx`: application shell, tabs, interactions, panels, persisted UI state.
- `src/core/model.ts`: input mapping, block presets, pointer edge operations, and build validation.
- `src/editor/blockly.ts`: custom Blockly blocks, typed toolbox categories, workspace XML seed, model projection, and pointer-edge extraction.
- `src/editor/blockly.test.ts`: connector compatibility and toolbox-mode tests.
- `src/core/model.test.ts`: focused tests for meaningful state transitions.
- `src/styles.css`: responsive dark workbench design system.
- `public/manus-routes.json`: route manifest (single-page app: `/`).
- `.github/workflows/ci.yml`: web CI and optional external Emscripten/CMake build job.
- `.github/workflows/expo.yml`: manual, optional Expo CI template for a future `apps/expo` app.

## Integration boundaries
- **Block editor:** `react-blockly@9.0.0` owns the React workspace lifecycle and callbacks; `blockly@^13.5.1` supplies PSP/libretro custom blocks, typed value connectors, and the Blockly toolbox. Workspace XML is stored in browser local storage and the PSP mapping tab synchronizes with the key event block. Used APIs: `BlocklyWorkspace` props `initialXml`, `toolboxConfiguration`, `workspaceConfiguration`, `onWorkspaceChange`, `onXmlChange`, and `onInject`. Sources: [react-blockly package](https://www.npmjs.com/package/react-blockly) and [Blockly web setup guide](https://developers.google.com/blockly/guides/get-started/web). The package README notes the original maintainer no longer maintains it, so future upgrades should verify compatibility before updating.
- **PSP input mapping:** client-side only, saved in local storage. A device emulator/runtime is not bundled.
- **WASM Linux build:** build source repository, ref, source directory, and command are configurable in the UI. No remote clone/build runs in the browser. CI uses an optional repository variable and an Emscripten/CMake starting point; adapt toolchain flags to the chosen project.
- **libretro PPSSPP core lab:** mock fixture output only until a real core source/build/test harness is connected. No reverse-engineering result or core test pass is claimed.
- **GitHub Actions:** the web workflow runs real npm checks. The external-core job is opt-in. Expo workflow is manual and skips when `apps/expo/package.json` is absent.
