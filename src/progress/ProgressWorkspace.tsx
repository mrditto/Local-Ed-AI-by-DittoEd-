import { useEffect, useState } from "react";
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { jsPDF } from "jspdf";
import { correctObservation, createBackup, parseBackup, dateValue, goal as defaultGoal, chartMaximum, formatObservation, measurement, measuredValue, unitLabel, sampleObservations, sortedObservations, summary, validateObservation, type Observation, type ProgressData, type ProgressGoal, type Measurement } from "./model";
import { createProgressGoal, exportProgressWorkspace, importProgressWorkspace, listProgressGoals, listProgressHistory, loadProgress, saveProgress, type ProgressRecord } from "./store";
import { parseWorkspace, planWorkspaceImport, workspaceFingerprint, type WorkspaceBackup } from "./workspace";
import { progressCsv } from "./csv";
import { buildCollectionSheet } from "./collectionSheet";
import { saveProgressFile } from "./files";
import type { SaveFileResult } from "../utils/exportMessage";
import "./prototype.css";

const labelDate = (value: number) => new Date(value).toISOString().slice(5, 10);
const selectionKey = "local-ed-progress-fictional-selected-goal";
function localToday() {const d=new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;}
function rememberSelection(id: string) { try { localStorage.setItem(selectionKey,id); } catch { /* Selection preference is optional; records use IndexedDB. */ } }

function buildProgressPdf(rows: Observation[], goal: ProgressGoal): Uint8Array {
  // Render chart from the same numerical model as the screen; no screenshot/network/AI.
  const pdf = new jsPDF({ unit: "pt", format: "letter" });
  pdf.setFontSize(18); pdf.text("Goal Progress - FICTIONAL PROTOTYPE", 40, 44);
  pdf.setFontSize(11);
  const aliasLines: string[] = pdf.splitTextToSize(goal.alias, 530);
  const goalLines: string[] = pdf.splitTextToSize(goal.text, 530);
  pdf.text(aliasLines, 40, 65);
  const goalY = 65 + aliasLines.length * 14 + 8;
  pdf.text(goalLines, 40, goalY);
  const left = 70, top = Math.max(160, goalY + goalLines.length * 14 + 25), width = 480, height = 190;
  const start = dateValue(goal.start), end = Math.max(dateValue(goal.end), ...rows.map(row => dateValue(row.date)));
  const x = (date: string) => left + width * (dateValue(date) - start) / (end - start);
  const maximum = chartMaximum(rows,goal);
  const y = (score: number) => top + height * (1 - score / maximum);
  pdf.setFontSize(9);
  for (let step = 0; step <= 5; step++) {
    const tick=maximum*step/5;
    pdf.setDrawColor(210); pdf.line(left, y(tick), left + width, y(tick));
    pdf.setTextColor(30); pdf.text(`${Number(tick.toFixed(2))}`, left - 30, y(tick) + 3);
  }
  pdf.setDrawColor(40); pdf.line(left, top, left, top + height);
  pdf.setDrawColor(70); pdf.setLineDashPattern([5, 4], 0);
  pdf.line(left, y(goal.target), left + width, y(goal.target));
  pdf.setLineDashPattern([], 0); pdf.text(`${goal.target} ${unitLabel(goal)} target`, left + 5, y(goal.target) - 7);
  let previous: Observation | null = null;
  for (const row of rows) {
    const score = measuredValue(row, goal);
    if (score === null) { previous = null; continue; }
    pdf.setDrawColor(31, 78, 140); pdf.setFillColor(31, 78, 140);
    if (previous) pdf.line(x(previous.date), y(measuredValue(previous, goal)!), x(row.date), y(score));
    pdf.circle(x(row.date), y(score), 3, "FD"); previous = row;
  }
  pdf.setTextColor(30); pdf.text(goal.start, left, top + height + 17);
  pdf.text(new Date(end).toISOString().slice(0, 10), left + width, top + height + 17, { align: "right" });
  pdf.text("Date; lines connect observations only. Missing observations break the line.", 40, top + height + 43);
  const summaryLines: string[] = pdf.splitTextToSize(summary(rows, goal.target, goal), 530);
  pdf.text(summaryLines, 40, top + height + 67);
  let rowY = top + height + 67 + summaryLines.length * 12 + 30;
  pdf.setFontSize(11); pdf.text(`Source data - ${unitLabel(goal)}`, 40, rowY);
  for (const row of rows) {
    const lines: string[]=pdf.splitTextToSize(`${row.date}     ${formatObservation(row,goal)}\nConditions: ${row.context || "Not recorded"}${row.notes ? `\nNotes: ${row.notes}` : ""}`,530);
    for(const line of lines) {rowY+=14; if(rowY>735){pdf.addPage();rowY=45;} pdf.text(line,40,rowY);}
    rowY+=6;
  }
  return new Uint8Array(pdf.output("arraybuffer"));
}

export function ProgressWorkspace({onBack}: {onBack?: () => void}) {
  const [rows, setRows] = useState<Observation[]>(sampleObservations);
  const [goals, setGoals] = useState<ProgressRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [newStudent, setNewStudent] = useState("new");
  const [newAlias, setNewAlias] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [newText, setNewText] = useState("");
  const [newStart, setNewStart] = useState(localToday);
  const [newEnd, setNewEnd] = useState("");
  const [newKind, setNewKind] = useState<Measurement["kind"]>("accuracy");
  const [newUnit, setNewUnit] = useState("points");
  const [newDirection, setNewDirection] = useState<Measurement["direction"]>("higher");
  const [newTarget, setNewTarget] = useState("80");
  const [newWindow, setNewWindow] = useState("20");
  const [newTrials, setNewTrials] = useState("");
  const [workspace, setWorkspace] = useState<{backup:WorkspaceBackup; existing:ProgressRecord[]; fingerprint:string} | null>(null);
  const [goal, setGoal] = useState(defaultGoal);
  const [draft, setDraft] = useState(defaultGoal);
  const [revision, setRevision] = useState(0);
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [restore, setRestore] = useState<ProgressData | null>(null);
  const [restoreSource, setRestoreSource] = useState("backup");
  const [history, setHistory] = useState<ProgressRecord[]>([]);
  const [editingDate, setEditingDate] = useState<string | null>(null);
  const [date, setDate] = useState(localToday);
  const [correct, setCorrect] = useState("");
  const [attempted, setAttempted] = useState("10");
  const [absent, setAbsent] = useState(false);
  const [numericValue, setNumericValue] = useState("");
  const [context, setContext] = useState("");
  const [notes, setNotes] = useState("");
  const [minutes, setMinutes] = useState("1");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    let disposed = false;
    void (async () => {
      const savedGoals = await listProgressGoals(true);
      let preferred: string | null = null;
      try { preferred = localStorage.getItem(selectionKey); } catch { /* Use first saved goal. */ }
      const saved = savedGoals.find(record=>record.goalId === preferred) ?? savedGoals[0];
      if (disposed) return;
      setGoals(savedGoals); setSelectedId(saved.goalId!); setGoal(saved.goal); setDraft(saved.goal); setRows(saved.rows); setRevision(saved.revision);
      setReady(true); setNotice("Loaded saved fictional data from this browser.");
      void listProgressHistory(saved.goalId).then(records => {if (!disposed) setHistory(records);}).catch(() => {if (!disposed) setError("Saved data loaded, but revision history could not be read. Reload to retry.");});
    })().catch(() => { if (!disposed) setError("Local storage could not be opened. Changes are disabled; reload to retry."); });
    return () => { disposed = true; };
  }, []);
  async function persist(next: ProgressData) {
    setSaving(true); setError("");
    try {
      if (!selectedId) throw Error("Select a goal before saving.");
      const saved = await saveProgress(next, revision, selectedId);
      setGoal(saved.goal); setDraft(saved.goal); setRows(saved.rows); setRevision(saved.revision); setRestore(null);
      setGoals(current => current.map(record=>record.goalId === selectedId ? saved : record));
      setEditingDate(null);
      setContext(""); setNotes("");
      setCorrect(""); setNumericValue("");
      setNotice(`Saved locally · revision ${saved.revision}. Use a downloaded backup to move or recover records.`);
      void listProgressHistory(selectedId).then(setHistory).catch(() => setError("Changes were saved, but revision history could not be refreshed. Reload to retry."));
    } catch (e) { setError(e instanceof Error ? e.message : "Save failed. Existing data was not replaced."); }
    finally { setSaving(false); }
  }
  async function runExport(action:()=>Promise<SaveFileResult>) {
    setSaving(true); setError(""); setNotice("Preparing export…");
    try {
      const result=await action();
      if(result.cancelled) setNotice("Export cancelled. Saved records were not changed.");
      else if(result.ok) setNotice(result.savedTo ? `Export saved to ${result.savedTo}` : "Export download requested. Check your downloads.");
      else throw Error("Export could not be saved.");
    } catch(e) {setError(`Export failed: ${e instanceof Error ? e.message : String(e)}`); setNotice("Saved records were not changed. You can retry the export.");}
    finally {setSaving(false);}
  }
  async function selectGoal(id: string) {
    setReady(false); setError(""); setHistory([]); setRestore(null); setEditingDate(null); setContext(""); setNotes("");
    try {
      const saved = await loadProgress(id);
      if (!saved) throw Error("Goal could not be loaded. Reload to retry.");
      setSelectedId(id); setGoal(saved.goal); setDraft(saved.goal); setRows(saved.rows); setRevision(saved.revision);
      setCorrect(""); setAttempted(String(measurement(saved.goal).trials ?? "")); setNumericValue(""); setMinutes("1"); setAbsent(false);
      rememberSelection(id);
      setHistory(await listProgressHistory(id)); setReady(true); setNotice(`Loaded ${saved.title} for ${saved.goal.alias}.`);
    } catch(e) {setError(e instanceof Error ? e.message : "Goal could not be loaded.");}
  }
  const selected = goals.find(record=>record.goalId === selectedId);
  const students = [...new Map(goals.map(record=>[record.studentId!,record])).values()];
  const importPlan = workspace ? planWorkspaceImport(workspace.backup, workspace.existing) : [];
  const measure=measurement(goal);
  const maxValue=chartMaximum(rows,goal);
  const ordered = sortedObservations(rows);
  const chartRows = ordered.map(row => ({ time: dateValue(row.date), accuracy: measuredValue(row, goal) }));
  const hasUnsubmittedEdits = JSON.stringify(draft) !== JSON.stringify(goal) || Boolean(correct.trim() || numericValue.trim() || context.trim() || notes.trim() || newAlias.trim() || newTitle.trim() || newText.trim());
  return <section className="progress-workspace">
    {onBack && <><button disabled={saving} onClick={()=>{if(hasUnsubmittedEdits)setLeaving(true); else onBack();}}>Back to Local Ed AI</button>{leaving && <div role="region" aria-label="Unsaved form edits"><p>Leaving discards unsubmitted form edits. Saved goals and observations stay on this computer.</p><button disabled={saving} onClick={onBack}>Leave workspace</button> <button onClick={()=>setLeaving(false)}>Keep editing</button></div>}</>}
    <div className="prototype-notice">Fictional data only · Saved in this browser after changes · No AI calls · Not part of the released app. This prototype is not an encrypted student-record system.</div>
    <header><p>Local Ed AI / Special education</p><h1>Goal Progress</h1><p>Enter a result. See the evidence. Prepare for the conversation.</p></header>
    {error && <p role="alert" className="error">{error}</p>}<p role="status">{saving ? "Saving…" : notice}</p>
    <section aria-labelledby="choose-heading"><h2 id="choose-heading">Students and goals</h2>
      <label>Saved student / goal<select disabled={!ready || saving} value={selectedId ?? ""} onChange={e=>void selectGoal(e.target.value)}>{goals.map(record=><option key={record.goalId} value={record.goalId}>{record.goal.alias} — {record.title}</option>)}</select></label>
      <p>Each goal has its own results and revision history. Switching goals discards unsubmitted form edits.</p>
      <details><summary>Add a student or goal</summary><form onSubmit={async event=>{
        event.preventDefault(); setSaving(true); setError("");
        try {
          const student = students.find(record=>record.studentId === newStudent);
          const definition: Measurement={kind:newKind,direction:newDirection,unit:newKind === "accuracy" ? "%" : newKind === "duration" ? "seconds" : newUnit,
            ...(newKind === "accuracy" && newTrials.trim() ? {trials:Number(newTrials)} : {}),
            ...((newKind === "count" || newKind === "duration") ? {observationMinutes:Number(newWindow)} : {})};
          const data = {goal:{...defaultGoal,alias:student?.goal.alias ?? newAlias,text:newText,target:Number(newTarget),start:newStart,end:newEnd,measurement:definition},rows:[]};
          const saved=await createProgressGoal(data,newTitle,student?.studentId);
          setGoals(await listProgressGoals()); await selectGoal(saved.goalId!); setNewTitle(""); setNewText(""); setNewAlias("");
        } catch(e) {setError(e instanceof Error ? e.message : "Could not create goal.");}
        finally {setSaving(false);}
      }}><fieldset disabled={!ready || saving}><legend>Fictional goal — choose its measurement before recording results</legend>
        <label>Student<select value={newStudent} onChange={e=>setNewStudent(e.target.value)}><option value="new">New student alias</option>{students.map(record=><option key={record.studentId} value={record.studentId}>{record.goal.alias}</option>)}</select></label>
        {newStudent === "new" && <label>New student alias<input required maxLength={80} value={newAlias} onChange={e=>setNewAlias(e.target.value)}/></label>}
        <label>Goal title<input required maxLength={80} value={newTitle} onChange={e=>setNewTitle(e.target.value)}/></label>
        <label>New goal and conditions<textarea required maxLength={400} value={newText} onChange={e=>setNewText(e.target.value)}/></label>
        <label>Goal start date<input required type="date" value={newStart} onChange={e=>setNewStart(e.target.value)}/></label>
        <label>Goal end date<input required type="date" value={newEnd} onChange={e=>setNewEnd(e.target.value)}/></label>
        <label>Measurement type<select value={newKind} onChange={e=>{setNewKind(e.target.value as Measurement["kind"]); setNewUnit(e.target.value === "score" ? "points" : "events");}}><option value="accuracy">Accuracy — correct / opportunities</option><option value="score">Raw score</option><option value="count">Event count — fixed observation window</option><option value="rate">Rate — count per minute</option><option value="duration">Duration — seconds in observation window</option></select></label>
        <label>Improvement direction<select value={newDirection} onChange={e=>setNewDirection(e.target.value as Measurement["direction"])}><option value="higher">Higher is improvement</option><option value="lower">Lower is improvement</option></select></label>
        {newKind !== "accuracy" && newKind !== "duration" && <label>Measure unit (e.g. points, words, events)<input required maxLength={40} value={newUnit} onChange={e=>setNewUnit(e.target.value)}/></label>}
        {newKind === "accuracy" && <label>Fixed opportunities per session (leave blank for variable)<input type="number" min="1" max="10000" step="1" value={newTrials} onChange={e=>setNewTrials(e.target.value)}/></label>}
        {(newKind === "count" || newKind === "duration") && <label>Observation window (minutes)<input required type="number" min="0.01" max="1440" step="any" value={newWindow} onChange={e=>setNewWindow(e.target.value)}/></label>}
        <label>New numerical target<input required type="number" min="0" max={newKind === "accuracy" ? 100 : 1e9} step="any" value={newTarget} onChange={e=>setNewTarget(e.target.value)}/></label>
        <p>Use the approved goal's dates. New goals start empty. Measurement type, units, direction and observation protocol stay fixed; use a new goal if they change.</p>
        <button type="submit">Create sample goal</button>
      </fieldset></form></details>
    </section>
    <section aria-labelledby="goal-heading"><h2 id="goal-heading">{goal.alias} · {selected?.title}</h2><p>{goal.text}</p><p>Goal dates: {goal.start} to {goal.end}</p><p>Measure: {measure.kind} · {unitLabel(goal)} · Target: {goal.target} · {measure.direction === "lower" ? "Lower" : "Higher"} is improvement{measure.observationMinutes ? ` · ${measure.observationMinutes}-minute observation window` : ""}{measure.trials ? ` · ${measure.trials} opportunities per session` : ""}. Follow the complete goal conditions.</p>
      <details><summary>Edit sample goal</summary><form onSubmit={event => {event.preventDefault(); void persist({goal:draft, rows});}}>
        <fieldset disabled={!ready || saving}><legend>Goal settings — changes are versioned locally</legend>
          <p>Student alias: {goal.alias}. Renaming students is not available in this prototype.</p>
          <label>Approved goal and conditions<textarea required maxLength={400} value={draft.text} onChange={e => setDraft({...draft,text:e.target.value})}/></label>
          <label>Numerical target<input type="number" required min="0" max={measure.kind === "accuracy" ? 100 : 1e9} step="any" value={draft.target} onChange={e => setDraft({...draft,target:e.target.value === "" ? NaN : Number(e.target.value)})}/></label>
          <label>Target date<input type="date" required value={draft.end} onChange={e => setDraft({...draft,end:e.target.value})}/></label>
          <p>The measurement protocol stays fixed. A target change does not change past results or determine mastery.</p>
          <button type="submit">Save goal settings</button>
        </fieldset>
      </form></details>
    </section>
    <section aria-labelledby="entry-heading"><h2 id="entry-heading">{editingDate ? `Correct result from ${editingDate}` : "Add a sample result"}</h2>
      <form onSubmit={event => {
        event.preventDefault(); setError(""); setNotice("");
        try {
          const next: Observation = measure.kind === "accuracy" ? { date, correct: absent ? null : correct.trim() ? Number(correct) : NaN, attempted: absent ? null : attempted.trim() ? Number(attempted) : NaN, ...(absent ? { reason: "Absent" } : {}) }
            : {date,correct:null,attempted:null,value:absent ? null : numericValue.trim() ? Number(numericValue) : NaN,...(absent ? {reason:"Absent"} : measure.kind === "rate" ? {windowMinutes:Number(minutes)} : {})};
          validateObservation(next, rows.filter(row => row.date !== editingDate),goal);
          if (dateValue(date) < dateValue(goal.start)) throw Error("Use a date on or after the goal start.");
          const annotated={...next,...(context.trim() ? {context:context.trim()} : {}),...(notes.trim() ? {notes:notes.trim()} : {})};
          void persist(editingDate ? correctObservation({goal,rows}, editingDate, annotated) : {goal, rows:[...rows, annotated]});
        } catch (e) { setError(e instanceof Error ? e.message : "Could not add result."); }
      }}>
        <label>Date<input id="result-date" type="date" required value={date} onChange={event => setDate(event.target.value)} /></label>
        {measure.kind === "accuracy" ? <><label>Correct<input type="number" min="0" max="10000" step="1" required={!absent} disabled={absent} value={correct} onChange={event => setCorrect(event.target.value)} /></label>
        <label>Attempted<input type="number" min="1" max="10000" step="1" required={!absent} disabled={absent} value={attempted} onChange={event => setAttempted(event.target.value)} /></label></> : <>
        <label>{measure.kind === "rate" ? "Count observed" : `Result (${unitLabel(goal)})`}<input type="number" required={!absent} disabled={absent} min="0" max="1000000000" step={measure.kind === "count" || measure.kind === "rate" ? "1" : "any"} value={numericValue} onChange={e=>setNumericValue(e.target.value)}/></label>
        {measure.kind === "rate" && <label>Measurement period (minutes)<input type="number" required={!absent} disabled={absent} min="0.01" max="1440" step="any" value={minutes} onChange={e=>setMinutes(e.target.value)}/></label>}</>}
        <label className="checkbox"><input type="checkbox" checked={absent} onChange={event => setAbsent(event.target.checked)} />Absent / no score</label>
        <label>Support / conditions recorded<input maxLength={120} placeholder="e.g. independent; visual cue; small group" value={context} onChange={e=>setContext(e.target.value)}/></label>
        <label>Observation notes<textarea maxLength={500} value={notes} onChange={e=>setNotes(e.target.value)}/></label>
        <button type="submit" disabled={!ready || saving}>{editingDate ? "Save corrected result" : "Add sample result"}</button>
        {editingDate && <button type="button" disabled={saving} onClick={() => {setEditingDate(null); setError("");}}>Cancel correction</button>}
      </form>
    </section>
    <section aria-labelledby="graph-heading"><h2 id="graph-heading">Progress over time</h2>
      <p id="chart-description">{unitLabel(goal)} by date. Dashed line: {goal.target} {unitLabel(goal)} numerical target. {measure.direction === "lower" ? "Lower" : "Higher"} is improvement. An absence is a gap, not a zero. Full values appear in the table below.</p>
      <div className="chart" role="group" aria-labelledby="graph-heading" aria-describedby="chart-description">{chartRows.length ? <ResponsiveContainer width="100%" height={300}>
        <LineChart data={chartRows} margin={{ top: 20, right: 25, bottom: 15, left: 0 }} accessibilityLayer>
          <CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="time" type="number" domain={[dateValue(goal.start), Math.max(dateValue(goal.end), ...chartRows.map(row => row.time))]} tickFormatter={labelDate} />
          <YAxis domain={[0, maxValue]} /><Tooltip labelFormatter={value => new Date(Number(value)).toISOString().slice(0, 10)} />
          <ReferenceLine y={goal.target} stroke="#5d4932" strokeDasharray="6 4" label={`Target ${goal.target}`} />
          <Line dataKey="accuracy" name={unitLabel(goal)} type="linear" stroke="#1f4e8c" strokeWidth={2} dot={{ r: 5 }} connectNulls={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer> : <p>No results yet. Add an observation to start this goal's graph.</p>}</div><p>{summary(rows, goal.target, goal)}</p>
      <button disabled={!ready || saving} onClick={()=>void runExport(()=>saveProgressFile(buildProgressPdf(ordered,goal),"pdf","fictional-goal-progress"))}>Export PDF report</button>
      {" "}<button disabled={!ready || saving} onClick={()=>void runExport(()=>saveProgressFile(progressCsv({goal,rows},selected?.title ?? "Goal"),"csv","fictional-goal-results"))}>Export results CSV</button>
      {" "}<button disabled={!ready || saving} onClick={()=>void runExport(()=>saveProgressFile(buildCollectionSheet(goal,selected?.title ?? "Goal"),"pdf","fictional-blank-collection-sheet"))}>Export blank collection sheet</button>
    </section>
    <section aria-labelledby="backup-heading"><h2 id="backup-heading">Backup and restore fictional data</h2><p>This backup covers only the selected goal and its current observations, not the whole student list or revision archive. Selected-goal backups restore to the same goal. Use full workspace import below to transfer records to another computer. Choose its location carefully; that folder may sync according to your device settings.</p>
      <h3>Full workspace backup</h3><p>Includes every student alias, goal, result and saved revision. This file is not encrypted. Import adds missing goals, skips existing goal IDs and never overwrites them; it is not a replacement or synchronization operation. Student aliases may be adjusted to avoid collisions.</p>
      <button disabled={!ready || saving} onClick={()=>void runExport(async()=>{
        const content=JSON.stringify(await exportProgressWorkspace());
        if(new TextEncoder().encode(content).length > 5_000_000) throw Error("Workspace exceeds the 5 MB backup limit.");
        return saveProgressFile(content,"json","fictional-progress-workspace");
      })}>Export full workspace backup</button>
      <label>Preview workspace import<input type="file" accept=".json,application/json" disabled={!ready || saving} onChange={async event=>{
        const file=event.target.files?.[0]; event.target.value=""; setWorkspace(null); setError(""); if(!file)return;
        setSaving(true);
        try {
          if(file.size>5_000_000) throw Error("Workspace backup exceeds 5 MB.");
          const backup=parseWorkspace(await file.text()); const existing=await listProgressGoals();
          setWorkspace({backup,existing,fingerprint:workspaceFingerprint(existing)});
        } catch(e) {setError(e instanceof Error ? e.message : "Workspace backup could not be read.");} finally {setSaving(false);}
      }}/></label>
      {workspace && <div role="region" aria-label="Workspace import preview"><h3>Workspace import preview</h3><p>{importPlan.filter(item=>!item.skip).length} goals to add; {importPlan.filter(item=>item.skip).length} existing goals to skip. No existing data will be replaced.</p><ul>{importPlan.map(item=><li key={item.group.current.goalId}>{item.group.current.goal.alias} — {item.group.current.title}: {item.skip ? "SKIP existing goal" : item.renamed ? "ADD with adjusted alias/title" : "ADD"} · {item.group.current.rows.length} current observations · {item.group.history.length} earlier revisions</li>)}</ul>
        <button disabled={saving || !importPlan.some(item=>!item.skip)} onClick={async()=>{
          setSaving(true); setError("");
          try {
            const count=await importProgressWorkspace(workspace.backup,workspace.fingerprint); const updated=await listProgressGoals(); setGoals(updated); setWorkspace(null);
            if(selectedId) await selectGoal(selectedId);
            setNotice(`Imported ${count} goals. Existing goals were preserved.`);
          } catch(e) {setError(e instanceof Error ? e.message : "Workspace import failed.");} finally {setSaving(false);}
        }}>Import missing goals</button> <button disabled={saving} onClick={()=>setWorkspace(null)}>Cancel workspace import</button>
      </div>}
      <h3>Selected goal backup</h3>
      <button disabled={!ready || saving} onClick={()=>void runExport(()=>saveProgressFile(createBackup({goal,rows},selectedId ?? undefined),"json","fictional-goal-backup"))}>Export goal backup</button>
      <label>Preview backup to restore<input type="file" accept=".json,application/json" disabled={!ready || saving} onChange={async event => {
        const file = event.target.files?.[0]; event.target.value=""; setRestore(null); setError(""); if (!file) return;
        try { if (file.size > 1_000_000) throw Error("Backup exceeds 1 MB."); setRestore(parseBackup(await file.text(),selectedId ?? undefined)); setRestoreSource("backup for selected goal (review carefully when using an older unscoped backup)"); }
        catch (e) { setError(e instanceof Error ? e.message : "Backup could not be read."); }
      }}/></label>
      {restore && <div role="region" aria-label="Restore preview"><h3>Preview {restoreSource}</h3><p>{restore.goal.alias} · {restore.rows.length} observations · target {restore.goal.target} {unitLabel(restore.goal)}.</p><p>{restore.goal.text}</p><ul>{restore.rows.map(row => <li key={row.date}>{row.date}: {formatObservation(row,restore.goal)} · Conditions: {row.context || "Not recorded"}{row.notes ? ` · Notes: ${row.notes}` : ""}</li>)}</ul><p>Applying replaces the current goal and observations with this version. The current version is retained in local history. Unsaved form edits will be discarded.</p><button disabled={saving} onClick={() => void persist(restore)}>Apply restored version</button> <button disabled={saving} onClick={() => setRestore(null)}>Cancel restore</button></div>}
    </section>
    <section aria-labelledby="data-heading"><h2 id="data-heading">Recorded evidence</h2><div className="table-scroll"><table><caption>Fictional observations; no real student data</caption><thead><tr><th scope="col">Date</th><th scope="col">Recorded result</th><th scope="col">Value</th><th scope="col">Conditions / notes</th><th scope="col">Action</th></tr></thead><tbody>{ordered.map(row => <tr key={row.date}><th scope="row">{row.date}</th><td>{formatObservation(row,goal)}</td><td>{measuredValue(row, goal) === null ? "No score" : `${measuredValue(row, goal)!.toFixed(2)} ${unitLabel(goal)}`}</td><td>{row.context || "Not recorded"}{row.notes && <p>{row.notes}</p>}</td><td><button disabled={!ready || saving} onClick={() => {setEditingDate(row.date); setDate(row.date); setCorrect(String(row.correct ?? 0)); setAttempted(String(row.attempted ?? 10)); setAbsent(measuredValue(row,goal) === null); setNumericValue(String(row.value ?? 0)); setMinutes(String(row.windowMinutes ?? 1)); setContext(row.context ?? ""); setNotes(row.notes ?? ""); setError(""); document.getElementById("entry-heading")?.scrollIntoView({block:"start"}); document.getElementById("result-date")?.focus();}}>Correct {row.date}</button></td></tr>)}</tbody></table></div></section>
    <section aria-labelledby="history-heading"><h2 id="history-heading">Saved revision history</h2><p>Current revision: {revision}. Preview before restoring. Restoration creates a new revision and preserves the version you replace.</p>{history.length ? <ul>{history.map(record => <li key={record.revision}>Revision {record.revision} · {record.goal.alias} · {record.rows.length} observations · {new Date(record.savedAt).toLocaleString()} <button disabled={!ready || saving} onClick={() => {setRestore({goal:{...record.goal,alias:goal.alias},rows:record.rows}); setRestoreSource(`revision ${record.revision} (student alias kept as ${goal.alias})`); document.getElementById("backup-heading")?.scrollIntoView({block:"start"});}}>Preview revision {record.revision}</button></li>)}</ul> : <p>No earlier saved revisions yet.</p>}</section>
  </section>;
}
