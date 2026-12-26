# Static demo

Run `node build-static.mjs` from this folder. The generated `dist/static` directory contains the complete browser app, a SHA-256 manifest, the bundled classifier and the vendored dependency licence. It uses relative asset paths and works under a project subdirectory.

The static build runs the same structured and hybrid analysis engine as the local server. Ollama and llama.cpp options are unavailable in this build. The browser processes notice text locally. No API server is included.

Run `node --test static-demo.test.mjs` for API parity across all presets and both modes, module closure and file hashes. Set `CHROME_PATH` to a Chromium executable and run `node static-browser-check.mjs` for real headless interaction checks under a project subdirectory. This test serves only static files and checks that no API request occurs.

The export is local. The owner must review the files and configure any hosting separately. No site has been published by this build process. The local server remains available for model integrations and the full development workflow.
