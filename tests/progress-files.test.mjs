import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
import ts from 'typescript';
const source=ts.transpileModule(await fs.readFile(new URL('../src/utils/exportMessage.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const compile=async file=>ts.transpileModule(await fs.readFile(new URL(file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
async function harness(native) {
 const calls={dialogs:[],writes:[],downloads:[],revoked:[],timers:[]};
 let path='C:/chosen/result.csv', writeError=false;
 const context=vm.createContext({Uint8Array,TextEncoder,Blob,window:{...(native?{__TAURI_INTERNALS__:{}}:{}),setTimeout:fn=>calls.timers.push(fn)},document:{createElement:()=>({click(){calls.downloads.push({href:this.href,name:this.download});}})},URL:{createObjectURL:()=> 'blob:export',revokeObjectURL:url=>calls.revoked.push(url)}});
 const synthetic=values=>new vm.SyntheticModule(Object.keys(values),function(){for(const [name,value]of Object.entries(values))this.setExport(name,value);},{context});
 const imports={
  docx:synthetic({AlignmentType:{},HeadingLevel:{},LevelFormat:{},Paragraph:class{},TextRun:class{}}),
  jspdf:synthetic({jsPDF:class{}}),
  '@tauri-apps/plugin-dialog':synthetic({save:async opts=>{calls.dialogs.push(opts);return path;}}),
  '@tauri-apps/plugin-fs':synthetic({writeFile:async (file,bytes)=>{if(writeError)throw Error('disk full');calls.writes.push({file,bytes});}}),
  '@tauri-apps/plugin-clipboard-manager':synthetic({writeText:async()=>{}}),
  './fractionText':synthetic({formatFractionText:text=>text}),
 };
 const shared=new vm.SourceTextModule(source,{context}); await shared.link(name=>imports[name] ?? Promise.reject(Error(name))); await shared.evaluate();
 const progress=new vm.SourceTextModule(await compile('../src/progress/files.ts'),{context}); await progress.link(name=>name==='../utils/exportMessage'?shared:Promise.reject(Error(name))); await progress.evaluate();
 return {calls,save:progress.namespace.saveProgressFile,setPath:value=>{path=value;},failWrite:()=>{writeError=true;}};
}
test('native exports choose a destination, preserve bytes, cancel without writes and propagate failures',async()=>{
 const h=await harness(true);
 let result=await h.save('a,b\r\n1,2','csv','results');
 assert.equal(result.savedTo,'C:/chosen/result.csv'); assert.equal(h.calls.dialogs[0].defaultPath,'results.csv');
 assert.equal(h.calls.dialogs[0].filters[0].name,'CSV spreadsheet');
 assert.equal(new TextDecoder().decode(h.calls.writes[0].bytes),'a,b\r\n1,2');
 h.setPath(null); result=await h.save('{}','json','backup');
 assert.equal(result.cancelled,true); assert.equal(h.calls.writes.length,1);
 assert.equal(h.calls.dialogs[1].filters[0].extensions[0],'json');
 h.setPath('C:/chosen/report.pdf'); h.failWrite();
 await assert.rejects(h.save(new Uint8Array([37,80,68,70]),'pdf','report'),/disk full/);
 assert.equal(h.calls.downloads.length,0);
});
test('browser fallback downloads through the same API and revokes its URL after dispatch',async()=>{
 const h=await harness(false); const result=await h.save('{}','json','backup');
 assert.equal(result.ok,true); assert.equal(result.savedTo,undefined);
 assert.equal(h.calls.dialogs.length,0); assert.equal(h.calls.writes.length,0);
 assert.equal(h.calls.downloads[0].name,'backup.json'); assert.equal(h.calls.revoked.length,0);
 h.calls.timers[0](); assert.equal(h.calls.revoked[0],'blob:export');
});
