import { measurement, validateProgressData } from "./model";
import type { ProgressRecord } from "./store";

export interface WorkspaceGoal { current: ProgressRecord; history: ProgressRecord[] }
export interface WorkspaceBackup { format: "local-ed-progress-workspace-fictional"; version: 1|2|3; goals: WorkspaceGoal[] }
const identifier = (value: unknown): value is string => typeof value === "string" && /^[A-Za-z0-9_-]{1,100}$/.test(value);
export function validateWorkspace(input: unknown): WorkspaceBackup {
  const fail = (): never => { throw Error("Invalid workspace backup. No records were imported."); };
  const data = input as WorkspaceBackup | null;
  if (!data || data.format !== "local-ed-progress-workspace-fictional" || ![1,2,3].includes(data.version) || !Array.isArray(data.goals) || data.goals.length > 100) return fail();
  const ids = new Set<string>(), aliases = new Map<string,string>();
  let records = 0, observations = 0;
  const goals = data.goals.map(group => {
    if (!group || !Array.isArray(group.history)) return fail();
    const clean = (record: ProgressRecord): ProgressRecord => {
      if (!record || !identifier(record.goalId) || !identifier(record.studentId) || typeof record.title !== "string" || !record.title.trim() || record.title.length > 80
        || !Number.isSafeInteger(record.revision) || record.revision < 1 || record.revision > 1_000_000
        || typeof record.savedAt !== "string" || !Number.isFinite(Date.parse(record.savedAt))) return fail();
      const validated = validateProgressData(record);
      observations += validated.rows.length;
      if (++records > 2000 || observations > 20_000) return fail();
      return {...validated,goalId:record.goalId,studentId:record.studentId,title:record.title.trim(),revision:record.revision,savedAt:record.savedAt};
    };
    const current = clean(group.current);
    if (ids.has(current.goalId!)) return fail(); ids.add(current.goalId!);
    const alias = aliases.get(current.studentId!);
    if (alias && alias !== current.goal.alias) return fail(); aliases.set(current.studentId!,current.goal.alias);
    const revisions = new Set<number>([current.revision]);
    const history = group.history.map(record => {
      const previous = clean(record);
      if (previous.goalId !== current.goalId || previous.studentId !== current.studentId || previous.title !== current.title
        || previous.revision >= current.revision || revisions.has(previous.revision)) return fail();
      if(JSON.stringify(measurement(previous.goal)) !== JSON.stringify(measurement(current.goal))) return fail();
      revisions.add(previous.revision); return previous;
    });
    return {current,history};
  });
  return {format:"local-ed-progress-workspace-fictional",version:3,goals};
}
export function parseWorkspace(text: string): WorkspaceBackup {
  if (text.length > 5_000_000) throw Error("Workspace backup exceeds 5 MB.");
  return validateWorkspace(JSON.parse(text));
}
export function workspaceFingerprint(current: ProgressRecord[]): string {
  return JSON.stringify(current.map(record=>[record.goalId,record.revision,record.studentId,record.goal.alias,record.title]).sort((a,b)=>String(a[0]).localeCompare(String(b[0]))));
}
export function planWorkspaceImport(backup: WorkspaceBackup, existing: ProgressRecord[]) {
  const knownIds = new Set(existing.map(record=>record.goalId));
  const students = new Map(existing.map(record=>[record.studentId!,record.goal.alias]));
  const usedAliases = new Set(existing.map(record=>record.goal.alias.toLowerCase()));
  const titles = new Set(existing.map(record=>`${record.studentId}/${record.title?.toLowerCase()}`));
  return validateWorkspace(backup).goals.map(group => {
    if (knownIds.has(group.current.goalId)) return {group,skip:true,renamed:false};
    const id = group.current.studentId!;
    let alias = students.get(id);
    if (!alias) {
      alias = group.current.goal.alias;
      let count = 1;
      while (usedAliases.has(alias.toLowerCase())) {const suffix=` (import ${count++})`; alias=group.current.goal.alias.slice(0,80-suffix.length)+suffix;}
      students.set(id,alias); usedAliases.add(alias.toLowerCase());
    }
    const canonicalAlias = alias;
    let title = group.current.title!; let count=1;
    while(titles.has(`${id}/${title.toLowerCase()}`)) {const suffix=` (import ${count++})`; title=group.current.title!.slice(0,80-suffix.length)+suffix;}
    titles.add(`${id}/${title.toLowerCase()}`);
    const adapt = (record: ProgressRecord, current: boolean) => ({...record,title,goal:{...record.goal,alias:current ? canonicalAlias : record.goal.alias}});
    return {group:{current:adapt(group.current,true),history:group.history.map(record=>adapt(record,false))},skip:false,renamed:alias !== group.current.goal.alias || title !== group.current.title};
  });
}
