import { openDB, type DBSchema } from "idb";
import { goal, sampleObservations, measurement, validateProgressData, type ProgressData } from "./model";
import { planWorkspaceImport, validateWorkspace, workspaceFingerprint, type WorkspaceBackup } from "./workspace";

export interface ProgressRecord extends ProgressData { revision: number; savedAt: string; goalId?: string; studentId?: string; title?: string }
type Record = ProgressRecord;
interface ProgressSchema extends DBSchema { records: { key: string; value: Record }; goals: {key:string; value:Record} }
const database = () => openDB<ProgressSchema>("local-ed-progress-fictional-prototype", 2, {
  upgrade(db) {
    if (!db.objectStoreNames.contains("records")) db.createObjectStore("records");
    if (!db.objectStoreNames.contains("goals")) db.createObjectStore("goals");
  },
});
const legacyId = "legacy-goal";
export async function listProgressGoals(seedSample = false): Promise<ProgressRecord[]> {
  const db = await database();
  try {
    const tx = db.transaction(["records","goals"],"readwrite");
    const store = tx.objectStore("goals");
    if (!(await store.count())) {
      const old = tx.objectStore("records");
      const keys = await old.getAllKeys();
      for (const key of keys) {
        const record = await old.get(key);
        if (record) await store.put({...record,goalId:legacyId,studentId:"legacy-student",title:"Reading comprehension"},`${legacyId}/${key}`);
      }
    }
    // Seed within this transaction so StrictMode / simultaneous windows cannot duplicate it.
    if(seedSample && !(await store.count())) {
      const id=crypto.randomUUID();
      await store.add({...validateProgressData({goal,rows:sampleObservations}),goalId:id,studentId:crypto.randomUUID(),title:"Reading comprehension",revision:1,savedAt:new Date().toISOString()},`${id}/current`);
    }
    const keys = await store.getAllKeys();
    const records: ProgressRecord[] = [];
    for (const key of keys.filter(key => key.endsWith("/current"))) {
      const record = await store.get(key);
      if (record) records.push({...record,...validateProgressData(record)});
    }
    await tx.done; return records;
  } finally { db.close(); }
}
export async function createProgressGoal(data: ProgressData, title: string, studentId?: string): Promise<ProgressRecord> {
  const clean = validateProgressData(data);
  if (!title.trim() || title.length > 80) throw Error("Enter a goal title of 1–80 characters.");
  const db = await database();
  try {
    const tx = db.transaction("goals","readwrite");
    const existing = await tx.store.getAll();
    const sibling = studentId ? existing.find(record=>record.studentId === studentId) : undefined;
    if (studentId && (!sibling || sibling.goal.alias !== clean.goal.alias)) {
      await tx.done; throw Error("Selected student changed. Reload before adding this goal.");
    }
    if (!studentId && existing.some(record=>record.goal.alias.toLowerCase() === clean.goal.alias.toLowerCase())) {
      await tx.done; throw Error("That alias already exists. Select the existing student to add another goal.");
    }
    if (studentId && existing.some(record=>record.studentId === studentId && record.title?.toLowerCase() === title.trim().toLowerCase())) {
      await tx.done; throw Error("That student already has a goal with this title. Use a distinct title.");
    }
    const id = crypto.randomUUID();
    const next = {...clean,goalId:id,studentId:studentId ?? crypto.randomUUID(),title:title.trim(),revision:1,savedAt:new Date().toISOString()};
    await tx.store.add(next,`${id}/current`); await tx.done; return next;
  } finally { db.close(); }
}
export async function loadProgress(goalId?: string): Promise<Record | null> {
  const db = await database();
  try {
    const record = goalId ? await db.get("goals", `${goalId}/current`) : await db.get("records", "current");
    if (!record) return null;
    return {...record,...validateProgressData(record)};
  } finally { db.close(); }
}
export async function saveProgress(data: ProgressData, expectedRevision: number, goalId?: string): Promise<Record> {
  const clean = validateProgressData(data);
  const db = await database();
  try {
    const tx = db.transaction(goalId ? "goals" : "records", "readwrite");
    const key = goalId ? `${goalId}/current` : "current";
    const current = await tx.store.get(key);
    if ((current?.revision ?? 0) !== expectedRevision) {
      await tx.done;
      throw Error("Another window saved changes. Reload before editing to avoid overwriting them.");
    }
    if (goalId && current?.goal.alias !== clean.goal.alias) {await tx.done; throw Error("Restore a backup for the selected student alias, or create a separate student goal.");}
    if(current && JSON.stringify(measurement(validateProgressData(current).goal)) !== JSON.stringify(measurement(clean.goal))) {
      await tx.done; throw Error("Create a new goal to change measurement type, units, direction or collection protocol. Existing results cannot be reinterpreted.");
    }
    const next = {...current,...clean, revision:expectedRevision + 1, savedAt:new Date().toISOString()};
    if (current) await tx.store.put(current, `${goalId ? `${goalId}/` : ""}history-${current.revision}`);
    await tx.store.put(next, key);
    await tx.done;
    return next;
  } finally { db.close(); }
}
export async function listProgressHistory(goalId?: string): Promise<ProgressRecord[]> {
  const db = await database();
  try {
    const tx = db.transaction(goalId ? "goals" : "records", "readonly");
    const entries = await tx.store.getAll();
    const current = await tx.store.get(goalId ? `${goalId}/current` : "current");
    await tx.done;
    return entries.filter(record => (!goalId || record.goalId === goalId) && record.revision !== current?.revision)
      .map(record => ({...record,...validateProgressData(record)}))
      .sort((a,b) => b.revision - a.revision);
  } finally { db.close(); }
}
export async function exportProgressWorkspace(): Promise<WorkspaceBackup> {
  const db = await database();
  try {
    const tx = db.transaction("goals","readonly");
    const keys = await tx.store.getAllKeys();
    const records = await tx.store.getAll();
    const goals = records.filter((_,index)=>keys[index].endsWith("/current"));
    await tx.done;
    return validateWorkspace({format:"local-ed-progress-workspace-fictional",version:1,goals:goals.map(current=>({current,history:records.filter(record=>record.goalId === current.goalId && record.revision < current.revision)}))});
  } finally {db.close();}
}
export async function importProgressWorkspace(backup: WorkspaceBackup, expectedFingerprint: string): Promise<number> {
  const clean = validateWorkspace(backup);
  const db = await database();
  try {
    const tx = db.transaction("goals","readwrite");
    const keys = await tx.store.getAllKeys();
    const existing: ProgressRecord[] = [];
    for (const key of keys.filter(key=>key.endsWith("/current"))) {const record=await tx.store.get(key); if(record) existing.push(record);}
    if (workspaceFingerprint(existing) !== expectedFingerprint) {await tx.done; throw Error("Workspace changed since preview. Select the backup again before importing.");}
    const planned = planWorkspaceImport(clean,existing).filter(item=>!item.skip);
    for (const {group} of planned) {
      for (const record of group.history) await tx.store.add(record,`${record.goalId}/history-${record.revision}`);
      await tx.store.add(group.current,`${group.current.goalId}/current`);
    }
    await tx.done; return planned.length;
  } finally {db.close();}
}
