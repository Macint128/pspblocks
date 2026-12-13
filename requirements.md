# Requirements

## Product requirements
1. Provide a React web workspace with a Scratch-inspired visual block editor.
2. Include a dedicated PSP block/input tab that maps keyboard keys to PSP controller buttons, including the default mapping `W → D-pad Up`.
3. Include grouped structure blocks and explicit pointer connector concepts in the editor.
4. Provide a WASM/Linux build setup panel for configuring an external repository, ref, source directory, and build command.
5. Provide a libretro PPSSPP core lab for organizing core analysis/test setup.
6. Include GitHub Actions automation, including an Expo workflow template as requested.

## Initial implementation scope
- Input mappings, editor blocks, pointer edges, and build settings are interactive and persist locally in the browser.
- The editor's sample graph is illustrative; blocks do not compile to executable PSP/libretro code yet.
- Build validation is a local dry-run only. The browser does not fetch external repositories or run native/WASM toolchains.
- The core test panel reports sample/mock fixture results only. It must not imply that a PPSSPP core was analyzed or tested.
- `.github/workflows/ci.yml` runs the web project's tests and build; an external Emscripten/CMake job is skipped until repository variables are configured.
- `.github/workflows/expo.yml` is manual and optional; it skips when `apps/expo/package.json` is not present and requires `EXPO_TOKEN` for an actual Expo app.

## Integration prerequisites / limitations
- A specific WASM Linux project URL, supported build system, and desired artifact are needed to implement a real source import/build connection.
- A PPSSPP/libretro core source repository or binary, target platform/ABI, and test cases are needed to implement real core analysis and execution.
- No external repository was supplied in this request. The UI and CI are prepared as replaceable integration shells; no source is cloned, no core is reverse engineered, and no binary is generated in this initial prototype.
