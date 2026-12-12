import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import ts from 'typescript';
const code = ts.transpileModule(await fs.readFile(new URL('../src/progress/model.ts', import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const { percentage, dateValue, validateObservation, sortedObservations, sampleObservations, summary, correctObservation, goal, validateProgressData, measuredValue, chartMaximum, createBackup, parseBackup } = await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'));
test('missing observations differ from zero and fractional counts remain exact', () => {
 assert.equal(percentage({correct: null, attempted: null}), null);
 assert.equal(percentage({correct: 0, attempted: 10}), 0);
 assert.equal(percentage({correct: 1, attempted: 3}), 100 / 3);
});
test('flexible measures use their actual units, periods and improvement direction',()=>{
 const date='2026-12-18';
 const accuracy={...goal,measurement:{kind:'accuracy',unit:'%',direction:'higher'}};
 const variable=validateProgressData({goal:accuracy,rows:[{date,correct:3,attempted:4}]});
 assert.equal(measuredValue(variable.rows[0],accuracy),75);
 for(const kind of ['score','count','rate','duration']) {
  const g={...goal,target:kind==='duration'?30:60,measurement:{kind,unit:kind==='duration'?'seconds':kind==='score'?'points':'events',direction:kind==='duration'?'lower':'higher',...(['duration','count'].includes(kind)?{observationMinutes:20}:{})}};
  const row={date,correct:null,attempted:null,value:kind==='duration'?20:120,...(kind==='rate'?{windowMinutes:2}:{})};
  const data=validateProgressData({goal:g,rows:[row]});
  assert.equal(measuredValue(row,g),kind==='rate'?60:row.value);
  assert.ok(chartMaximum([row],g)>=measuredValue(row,g));
  assert.deepEqual(parseBackup(createBackup(data,'test-goal'),'test-goal'),data);
  if(kind==='duration') assert.match(summary([row],30,g),/1 at or below the 30 seconds/);
  assert.throws(()=>validateProgressData({goal:g,rows:[{...row,value:-1}]}));
  assert.throws(()=>validateProgressData({goal:g,rows:[{date,correct:8,attempted:10,value:5}]}));
 }
 const duration={...goal,target:30,measurement:{kind:'duration',unit:'seconds',direction:'lower',observationMinutes:1}};
 assert.throws(()=>validateProgressData({goal:duration,rows:[{date,correct:null,attempted:null,value:61}]}));
 const rate={...goal,measurement:{kind:'rate',unit:'words',direction:'higher'}};
 assert.throws(()=>validateProgressData({goal:rate,rows:[{date,correct:null,attempted:null,value:10,windowMinutes:0}]}));
 assert.throws(()=>validateProgressData({goal:rate,rows:[{date,correct:null,attempted:null,value:1.5,windowMinutes:1}]}));
 const count={...goal,measurement:{kind:'count',unit:'events',direction:'lower',observationMinutes:20}};
 assert.throws(()=>validateProgressData({goal:count,rows:[{date,correct:null,attempted:null,value:2,windowMinutes:10}]}));
 assert.equal(measuredValue({date,correct:null,attempted:null,value:0},count),0);
 assert.equal(measuredValue({date,correct:null,attempted:null,value:null,reason:'Absent'},count),null);
});
test('correction replaces one observation without mutating evidence or accepting duplicates', () => {
 const original={goal,rows:sampleObservations};
 const fixed=correctObservation(original,'2026-12-15',{date:'2026-12-15',correct:9,attempted:10});
 assert.equal(fixed.rows.length,5); assert.equal(fixed.rows.at(-1).correct,9);
 assert.equal(original.rows.at(-1).correct,8);
 assert.throws(()=>correctObservation(original,'2026-12-15',{date:'2026-12-04',correct:9,attempted:10}));
 assert.throws(()=>correctObservation(original,'2026-12-16',{date:'2026-12-16',correct:9,attempted:10}));
 assert.throws(()=>correctObservation(original,'2026-12-15',{date:'2026-12-15',correct:11,attempted:10}));
 const attended=correctObservation(original,'2026-12-08',{date:'2026-12-08',correct:0,attempted:10});
 assert.equal(percentage(attended.rows[2]),0);
});
test('invalid dates, impossible counts and duplicate dates are rejected', () => {
 for (const date of ['2026-02-30', 'bad', '2026-13-01']) assert.throws(() => dateValue(date));
 assert.equal(dateValue('2028-02-29'), Date.UTC(2028, 1, 29));
 for (const [correct, attempted] of [[1,0], [-1,10], [11,10], [1.5,10], [NaN,10], [null,10]]) assert.throws(() => validateObservation({date:'2026-12-18',correct,attempted}, []));
 assert.throws(() => validateObservation(sampleObservations[0], sampleObservations));
 assert.doesNotThrow(() => validateObservation({date:'2026-12-18',correct:null,attempted:null,reason:'Absent'}, []));
});
test('chronological order does not mutate evidence and summary does not declare mastery', () => {
 const input = [sampleObservations[4], sampleObservations[0]];
 assert.equal(sortedObservations(input)[0].date, '2026-12-01');
 assert.equal(input[0].date, '2026-12-15');
 assert.match(summary(sampleObservations), /4 recorded sessions; 1 at or above/);
 assert.match(summary(sampleObservations), /has not been determined/);
});
