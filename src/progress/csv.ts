import { measuredValue, measurement, sortedObservations, unitLabel, validateProgressData, type ProgressData } from "./model";

/** Quote every field; neutralize formulas in text without changing the stored record. */
export function csvCell(value: string | number | null | undefined): string {
  let text=value == null ? "" : String(value);
  if(typeof value === "string" && (/^\s*[=+\-@]/.test(text) || /^[\t\r\n]/.test(text))) text="'"+text;
  return `"${text.replace(/"/g,'""')}"`;
}
export function progressCsv(input: ProgressData, title: string): string {
  const {goal,rows}=validateProgressData(input); const m=measurement(goal);
  const header=["Student alias","Goal title","Goal and conditions","Goal start","Goal end","Measure","Unit","Improvement direction","Target","Date","Correct","Attempted","Raw value","Measurement minutes","Fixed observation minutes","Calculated value","No-data reason","Support / conditions recorded","Observation notes"];
  const data=sortedObservations(rows).map(row=>[
    goal.alias,title,goal.text,goal.start,goal.end,m.kind,unitLabel(goal),m.direction,goal.target,row.date,row.correct,row.attempted,row.value,row.windowMinutes,m.observationMinutes,measuredValue(row,goal),row.reason,row.context,row.notes,
  ]);
  return "\uFEFF"+[header,...data].map(row=>row.map(csvCell).join(",")).join("\r\n")+"\r\n";
}
