# Local Ed AI Goal Progress Preview

Development testing only. This executable is not the Microsoft Store app or a release installer. It uses a separate application identity and fictional prototype database. Do not enter real student information. Backups/exports are not encrypted.

The artifact contains the preview executable, a tracker-only resource placeholder, build receipt and notices. The AI engine and model weights are not included or needed for tracker/file-dialog tests. AI drafting is not expected to work in this artifact. Preserve the extracted folder structure. The Store app and its data remain separate through the distinct preview application identity.

## Verification checklist

1. Check build-receipt.json: identifier must be com.dittoed.localai.progress.preview, status built-not-tested, sourceCommit must match the intended workflow revision. Verify educatorllm.exe against its SHA256 before opening.
2. Open educatorllm.exe. If Windows blocks it, stop and record the exact message; do not disable security controls to proceed.
3. At startup select Open Goal Progress preview — no AI required. It should work without loading a model. Confirm there is one sample student/goal.
4. Record a fictional result and notes; close/reopen and verify persistence. Test a second student and two goals without cross-contamination.
5. Export PDF, CSV, collection sheet and both JSON backups. In each native Save dialog, choose a test folder. Verify the actual file and export status. Cancel one export and confirm no file was created and records remain unchanged.
6. Test an export to an unavailable/unwritable location using the dialog's normal controls. Error must be visible, saved observations unchanged, export retry available.
7. Select a valid backup through the normal file picker, preview it, then cancel. Next apply a selected-goal restore and verify revision recovery. Try a wrong-goal backup and malformed file; existing records must remain intact.
8. Test a complete workspace transfer in another permitted test profile/machine. Import preview must show adds/skips, existing goals preserved, history readable. Re-import must not duplicate goals. This is additive import, not synchronization.
9. Confirm Back offers keep-editing/leave when forms have unsubmitted changes. Confirm other app screens retain their original styling.

Record exact build SHA, Windows version, results and failure messages. Automated mocked native tests do not substitute for these checks. No certification, encryption, real-record readiness or Windows installed-test success is implied by compilation.
