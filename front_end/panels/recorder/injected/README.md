# Recording Client

This folder contains the recorder client code injected into target pages (`window.DevToolsRecorder`). Its TypeScript modules are bundled into a single self-contained IIFE via the `bundled_library` target in `BUILD.gn` so the output can be evaluated directly inside the inspected page.
