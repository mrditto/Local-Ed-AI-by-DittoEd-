# Fraction and startup maintenance release plan

Prepared December 12, 2026. Draft PR: https://github.com/mrditto/Local-Ed-AI-by-DittoEd-/pull/38 . No merge or Store submission performed.

## Proposed public update notes

- Fractions are easier to read in AI responses, copied text, and Word/PDF exports.
- Loading progress now appears at the top when Local Ed AI opens, so you can see when the local AI is preparing.

No new tracker, curriculum import, OCR, legal-compliance or performance claims belong in this update.

## Review evidence

Maintenance code 4501b9809a268ea98251804ee9871c536111f291; documentation head b9472ad11ac3655c2aa9282c1e3132f1ab179459. Integrated Windows build 49029585580 passed; native executable verified by SHA256 and source receipt. Actual model-backed ready transition, top-visible loading, restored raw-LaTeX response display, native Copy, Word save and PDF save passed. Word XML and rendered PDF show 1/2,2/4,3/6 with no raw fraction/spacing commands. Four regression tests, inference tests, lint and typecheck passed. Generic PR run 49034439827 passed both lint/typecheck and Windows installer jobs. Generic workflow artifact is not the integrated Store candidate.

Second-computer testing skipped by owner. No implication of testing on other hardware. Full details in MAINTENANCE-FRACTIONS-STARTUP.md.

## Before producing a Store candidate

1. Review PR38 and obtain explicit owner merge authorization. Do not merge automatically. Keep tracker/curriculum/OCR outside this maintenance release.
2. Reconcile the production baseline: master bundle.config.json currently has 1.0.2.0, while publication history records 1.0.3.0 and commit ac9cb9e prepared that release. Inspect that commit's packaging/runtime changes before producing a package; do not silently regress approved release behavior.
3. Check actual Partner Center published/submission versions once. Choose a strictly higher valid Store version; 1.0.4.0 is only a proposed candidate if no higher version exists. Do not overwrite identity/publisher or assume version based on Git alone.
4. Preserve production identity DittoED.LocalEdAI and publisher CN=1E8CAC31-13E1-436C-A5ED-F5F454796ADD. Preserve current listing, publish timing and teacher data.
5. Verify pinned runtime against RUNTIME-FILES.csv, bundled Qwen model size/hash and required licenses. Native preview artifact intentionally lacked bundled resources; it is NOT install-ready or upload-ready.
6. Build from reviewed integrated production source, package the actual MSIX with model/runtime, verify receipt-to-EXE hash, manifest/architecture/version/publisher, assets and bundled file inventory. Do not use the generic PR installer or development executable as a Store package.
7. Install/test the final candidate through the established permitted development/package test process: visible loading and ready, local generation, fraction copy/Word/PDF, cancellation/recovery and data preservation. Record exact package path/hash and limitations; second machine remains skipped.
8. Only upload/submit a complete verified candidate within owner authorization. Do not submit unfinished packages or change public listing beyond approved update notes. Microsoft determines certification approval.

## Current next action

Resolve release baseline differences and prepare the concrete reviewed package changes before any submission. App maintenance behavior passed; package release preparation is not yet complete. Draft PR can be reviewed now. Store remains unchanged.

## Production baseline reconciliation completed

Cherry-picked the four missing published-release commits 61d8510, d929702, 7bfb731, ac9cb9e into maintenance as 7109416,788c68c,44f72b1,ceb66fb. Rust feature/capability configurations, integrated build/packager scripts, inference guardrails and MessageActions now match ac9cb9e exactly (targeted git diff empty). Baseline Store version restored to1.0.3.0; not a new submission version. Preserved current master public docs and .dev-launch name; did not revert to old release documentation.

Typecheck/lint passed; 4 fraction tests and10 inference/SSE tests passed after reconciliation. Prior native4501b98 artifact predates restored production guards, so rebuild/recheck needed before release. Tracker/curriculum/OCR excluded. Next hosted development build should record integratedOnly:true; final Store version still requires checking Partner Center before candidate packaging. No merge/submission.
