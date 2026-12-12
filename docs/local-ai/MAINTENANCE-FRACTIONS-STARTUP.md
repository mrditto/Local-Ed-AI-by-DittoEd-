# Fraction and startup maintenance checkpoint

December 12, 2026. Branch fix/fractions-startup, based on master d3506f8. Isolated checkout: C:/Users/bradl/.codex/worktrees/fractions-startup/local-ed-ai.

Changes: readable fraction notation in rendered/streaming responses, clipboard and Word/PDF processing; code/currency/unsupported math preserved. Startup begins with a visible checking status, top-aligned card, loading panel above model information, and errors above model cards. Cancel disabled until setup status is available.

Scope: six source/test files only. No tracker, curriculum/OCR, dependency, permission, Rust, packaging identity, Store version or listing changes. Existing master's startup flow remains intact.

Verification on this checkout: npm ci --prefer-offline --no-audit --no-fund completed; npm run typecheck passed; npm run lint passed; node --test tests/fraction-text.test.mjs passed 3; npm run build:integrated passed. Existing large-chunk warning remains (main 2,026.53 kB, gzip 594.39 kB); no build error. npm reported unapproved optional dependency install scripts; build nonetheless passed, no blanket approval granted.

Native acceptance remains: install/run a development package containing actual runtime/model, confirm top-visible loading on launch and successful ready transition, generate fractions and verify copy/Word/PDF outputs. Existing tracker-only native artifact is not evidence for this maintenance build. Local native compilation has prior Application Control 4551 blocker; do not disable security or retry unchanged environment. Use appropriate hosted development build after publication authorization. Second-computer test explicitly skipped by owner, not passed.

No merge, push, Store upload or submission performed for this maintenance branch. Current installed app and teacher data untouched. Broader feature/curriculum-materials checkout and unfinished changes preserved separately.
