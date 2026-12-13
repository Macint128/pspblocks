# PSPBlocks

A Scratch-inspired React workbench for experimenting with PSP input mappings and libretro-style data flow. The editor uses `react-blockly` with custom Blockly blocks, grouped struct blocks, typed pointer connectors, a WASM build setup panel, a core test fixture, and GitHub Actions templates.

## Run locally

Requires Node.js 22.12 or newer and npm.

```bash
npm ci
npm run dev
```

Open `http://localhost:3000`. Run the checks with:

```bash
npm test
npm run build
```

## Workbench areas

- **Blocks:** drag blocks from the mode-specific Blockly toolbox or use quick-add; typed value connectors link `PPSSPPInputState` → `PPSSPPInputState*` → libretro callback blocks. The sample graph starts at `W → D-pad Up`.
- **PSP Pad Map:** change keyboard-to-pad mappings; the starter mapping is `W → D-pad Up`. Mapping changes update the Blockly key-event field, and workspace XML plus mappings persist in this browser.
- **WASM Builder:** save external source/build settings and validate them in a dry-run. This browser UI does not clone a repository or execute a compiler.
- **Core Lab:** organizes callback and input-state test setup. Its sample results are explicitly mock fixtures; no PPSSPP core is built, analyzed, or tested.
- **GitHub Actions:** web checks run on pushes and pull requests. The external Emscripten job is opt-in. An optional Expo workflow is manually triggered and skips until an Expo app is added.

## Optional external WASM build

The `external-wasm` job in `.github/workflows/ci.yml` expects a CMake-based project compatible with the Emscripten SDK image. Add these repository **Variables** in GitHub Actions settings:

| Variable | Meaning |
| --- | --- |
| `PSP_WASM_REPOSITORY` | `owner/repo` for the external source; setting it enables the job |
| `PSP_WASM_REF` | Branch/tag, defaults to `main` |
| `PSP_WASM_SOURCE_DIR` | CMake source directory within the checked-out project, defaults to `.` |
| `PSP_WASM_CMAKE_ARGS` | Optional CMake definitions |

For a private source repository, add `PSP_WASM_TOKEN` as an Actions secret with read access to that repository. Adapt the CMake configuration and tests to the actual project's build instructions before relying on its artifacts.

## Optional Expo workflow

`.github/workflows/expo.yml` is a manual template for a future Expo application at `apps/expo/`. Add its package manifest and `package-lock.json`, then add `EXPO_TOKEN` as an Actions secret before running the workflow. PSPBlocks itself is a web project, not an Expo/React Native app.

## Current integration boundary

No WASM Linux source repository, PPSSPP/libretro core source, binaries, test cases, or native runner were provided. As a result, this repository contains integration setup surfaces and CI starting points only; it does not contain upstream emulator code or report reverse-engineering findings.
