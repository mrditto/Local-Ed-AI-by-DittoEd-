export interface Observation {
  date: string;
  correct: number | null;
  attempted: number | null;
  reason?: string;
  value?: number | null;
  windowMinutes?: number;
  context?: string;
  notes?: string;
}
export interface Measurement { kind:"accuracy"|"score"|"count"|"rate"|"duration"; unit:string; direction:"higher"|"lower"; trials?:number; observationMinutes?:number }
export interface ProgressGoal { alias: string; text: string; start: string; end: string; target: number; measurement?:Measurement }
export function measurement(goal: ProgressGoal): Measurement {
  return goal.measurement ?? {kind:"accuracy",unit:"%",direction:"higher",trials:10};
}
export function unitLabel(goal: ProgressGoal): string {
  const m=measurement(goal); return m.kind === "accuracy" ? "%" : m.kind === "duration" ? "seconds" : m.kind === "rate" ? `${m.unit}/min` : m.unit;
}
export function measuredValue(row: Observation, goal: ProgressGoal): number | null {
  const m=measurement(goal);
  if(m.kind === "accuracy") return percentage(row);
  if(row.value === null || row.value === undefined) return null;
  return m.kind === "rate" ? row.value / row.windowMinutes! : row.value;
}
export function formatObservation(row: Observation, goal: ProgressGoal): string {
  const value=measuredValue(row,goal); if(value === null) return row.reason ?? "No score";
  const m=measurement(goal);
  if(m.kind === "accuracy") return `${row.correct}/${row.attempted} (${value.toFixed(1)}%)`;
  return `${value.toFixed(2)} ${unitLabel(goal)}${m.kind === "rate" ? ` (${row.value} in ${row.windowMinutes} min)` : m.observationMinutes ? ` in ${m.observationMinutes} min observation` : ""}`;
}
export function chartMaximum(rows: Observation[], goal: ProgressGoal): number {
  return measurement(goal).kind === "accuracy" ? 100 : Math.max(1,goal.target,...rows.map(row=>measuredValue(row,goal) ?? 0))*1.1;
}
export const goal: ProgressGoal = {
  alias: "Sample student A",
  text: "Independently answer 8 of 10 comprehension questions in three consecutive comparable sessions by January 29, 2027.",
  start: "2026-12-01", end: "2027-01-29", target: 80,
};
export const sampleObservations: Observation[] = [
  { date: "2026-12-01", correct: 4, attempted: 10 },
  { date: "2026-12-04", correct: 5, attempted: 10 },
  { date: "2026-12-08", correct: null, attempted: null, reason: "Absent" },
  { date: "2026-12-11", correct: 6, attempted: 10 },
  { date: "2026-12-15", correct: 8, attempted: 10 },
];
export function dateValue(date: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw Error("Enter a valid date.");
  const value = Date.parse(`${date}T00:00:00Z`);
  if (!Number.isFinite(value) || new Date(value).toISOString().slice(0, 10) !== date) throw Error("Enter a valid date.");
  return value;
}
export function validateObservation(observation: Observation, existing: Observation[], forGoal: ProgressGoal = goal): void {
  dateValue(observation.date);
  if (existing.some(row => row.date === observation.date)) throw Error("A result already exists for this date in this prototype.");
  const { correct, attempted } = observation;
  const m=measurement(forGoal);
  if(observation.windowMinutes !== undefined && (typeof observation.windowMinutes !== "number" || !Number.isFinite(observation.windowMinutes) || observation.windowMinutes <= 0 || observation.windowMinutes > 1440)) throw Error("Invalid measurement period.");
  if((m.kind === "count" || m.kind === "duration") && observation.windowMinutes !== undefined && observation.windowMinutes !== m.observationMinutes) throw Error("Use the goal's fixed observation window.");
  if (correct === null && attempted === null && observation.value == null && observation.reason?.trim()) return;
  if(m.kind !== "accuracy") {
    if(correct !== null || attempted !== null || typeof observation.value !== "number" || !Number.isFinite(observation.value) || observation.value < 0 || observation.value > 1e9) throw Error("Enter a nonnegative numeric result for this measure.");
    if((m.kind === "count" || m.kind === "rate") && !Number.isInteger(observation.value)) throw Error("Counts must be whole numbers.");
    if(m.kind === "rate" && (typeof observation.windowMinutes !== "number" || !Number.isFinite(observation.windowMinutes) || observation.windowMinutes <= 0 || observation.windowMinutes > 1440)) throw Error("Enter a measurement period above zero and at most 1,440 minutes.");
    if(m.kind === "duration" && observation.value > m.observationMinutes! * 60) throw Error("Duration cannot exceed the configured observation window.");
    return;
  }
  if(observation.value !== undefined || observation.windowMinutes !== undefined) throw Error("Numeric measurements cannot be mixed with accuracy results.");
  if (correct === null || attempted === null || !Number.isInteger(correct) || !Number.isInteger(attempted)
    || attempted <= 0 || attempted > 10000 || correct < 0 || correct > attempted) throw Error("Use whole counts: attempted must be 1–10,000, and correct must be between zero and attempted.");
  if(m.trials !== undefined && attempted !== m.trials) throw Error(`This goal requires ${m.trials} opportunities per session.`);
}
export function percentage(row: Observation): number | null {
  return row.correct === null || row.attempted === null ? null : 100 * row.correct / row.attempted;
}
export function sortedObservations(rows: Observation[]): Observation[] {
  return [...rows].sort((a, b) => dateValue(a.date) - dateValue(b.date));
}
export function summary(rows: Observation[], target = goal.target, forGoal: ProgressGoal = {...goal,target}): string {
  const measured = rows.filter(row => measuredValue(row,forGoal) !== null);
  const lower=measurement(forGoal).direction === "lower";
  const meeting = measured.filter(row => lower ? measuredValue(row,forGoal)! <= target : measuredValue(row,forGoal)! >= target).length;
  return `${measured.length} recorded sessions; ${meeting} at or ${lower ? "below" : "above"} the ${target}${unitLabel(forGoal) === "%" ? "%" : ` ${unitLabel(forGoal)}`} numerical target. Full goal attainment has not been determined. Review the complete goal criterion and observation conditions.`;
}

export interface ProgressData { goal: ProgressGoal; rows: Observation[] }
export function validateProgressData(input: unknown): ProgressData {
  const fail = () => { throw Error("Invalid goal data. Check the file format, dates and results."); };
  if (!input || typeof input !== "object") return fail();
  const data = input as ProgressData;
  if (!data.goal || !Array.isArray(data.rows) || data.rows.length > 1000) return fail();
  const g = data.goal;
  if(g.measurement !== undefined && (!g.measurement || typeof g.measurement !== "object")) return fail();
  if (typeof g.alias !== "string" || !g.alias.trim() || g.alias.length > 80
    || typeof g.text !== "string" || !g.text.trim() || g.text.length > 400
    || typeof g.start !== "string" || typeof g.end !== "string"
    || !Number.isFinite(g.target) || g.target < 0 || g.target > 1e9
    || dateValue(g.end) <= dateValue(g.start)) return fail();
  const m=measurement(g);
  if(!["accuracy","score","count","rate","duration"].includes(m.kind) || !["higher","lower"].includes(m.direction)
    || typeof m.unit !== "string" || !m.unit.trim() || m.unit.length > 40) return fail();
  if((m.kind === "accuracy" && m.unit !== "%") || (m.kind === "duration" && m.unit !== "seconds")) return fail();
  if(m.kind === "accuracy" && (g.target > 100 || (m.trials !== undefined && (!Number.isInteger(m.trials) || m.trials <= 0 || m.trials > 10000)))) return fail();
  if((m.kind === "count" || m.kind === "duration") && (typeof m.observationMinutes !== "number" || !Number.isFinite(m.observationMinutes) || m.observationMinutes <= 0 || m.observationMinutes > 1440)) return fail();
  if(m.kind === "duration" && g.target > m.observationMinutes! * 60) return fail();
  const cleanMeasurement: Measurement={kind:m.kind,unit:m.unit.trim(),direction:m.direction,...(m.kind === "accuracy" && m.trials !== undefined ? {trials:m.trials} : {}),...((m.kind === "count" || m.kind === "duration") ? {observationMinutes:m.observationMinutes} : {})};
  const cleanGoal: ProgressGoal={alias:g.alias.trim(), text:g.text.trim(), start:g.start, end:g.end, target:g.target,...(g.measurement ? {measurement:cleanMeasurement} : {})};
  const rows: Observation[] = [];
  for (const row of data.rows) {
    if (!row || typeof row !== "object" || typeof row.date !== "string"
      || (row.reason !== undefined && (typeof row.reason !== "string" || row.reason.length > 80))
      || (row.context !== undefined && (typeof row.context !== "string" || row.context.length > 120))
      || (row.notes !== undefined && (typeof row.notes !== "string" || row.notes.length > 500))) return fail();
    validateObservation(row, rows, cleanGoal);
    if (dateValue(row.date) < dateValue(g.start)) return fail();
    rows.push({date: row.date, correct: row.correct, attempted: row.attempted, ...(row.reason ? {reason: row.reason} : {}),...(row.value !== undefined ? {value:row.value} : {}),...(row.windowMinutes !== undefined ? {windowMinutes:row.windowMinutes} : {}),...(row.context?.trim() ? {context:row.context.trim()} : {}),...(row.notes?.trim() ? {notes:row.notes.trim()} : {})});
  }
  return {goal:cleanGoal, rows:sortedObservations(rows)};
}
export function createBackup(data: ProgressData, goalId?: string): string {
  return JSON.stringify({format:"local-ed-progress-fictional",version:data.rows.some(row=>row.context || row.notes) ? 4 : data.goal.measurement ? 3 : goalId ? 2 : 1,...(goalId ? {goalId} : {}),data:validateProgressData(data)}, null, 2);
}
export function correctObservation(data: ProgressData, originalDate: string, replacement: Observation): ProgressData {
  if (!data.rows.some(row => row.date === originalDate)) throw Error("That observation no longer exists. Reload before correcting it.");
  const remaining = data.rows.filter(row => row.date !== originalDate);
  validateObservation(replacement, remaining, data.goal);
  return validateProgressData({goal:data.goal, rows:[...remaining, replacement]});
}
export function parseBackup(text: string, selectedGoalId?: string): ProgressData {
  if (text.length > 1_000_000) throw Error("Backup is too large (maximum 1 MB).");
  const envelope = JSON.parse(text);
  if (envelope?.format !== "local-ed-progress-fictional" || ![1,2,3,4].includes(envelope.version)) throw Error("Unsupported progress backup format or version.");
  if ((envelope.version === 2 || envelope.goalId !== undefined) && (typeof envelope.goalId !== "string" || !envelope.goalId || envelope.goalId.length > 100)) throw Error("Invalid backup goal identifier.");
  if (envelope.goalId && selectedGoalId && envelope.goalId !== selectedGoalId) throw Error("This backup belongs to another goal. Select that goal before restoring it.");
  return validateProgressData(envelope.data);
}
