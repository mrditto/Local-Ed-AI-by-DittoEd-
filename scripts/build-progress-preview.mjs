import { spawnSync } from 'node:child_process';
for (const args of [
  ['scripts/prepare-ocr-assets.mjs','--offline'],
  ['node_modules/typescript/bin/tsc','--noEmit'],
  ['node_modules/vite/bin/vite.js','build','--config','vite.progress-app.config.ts'],
  ['scripts/verify-ocr-assets.mjs','local-ai-data/progress-app-preview-dist'],
]) {
  const result=spawnSync(process.execPath,args,{stdio:'inherit'});
  if(result.status !== 0) process.exit(result.status ?? 1);
}
