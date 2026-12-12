import { jsPDF } from "jspdf";
import { measurement, unitLabel, validateProgressData, type ProgressGoal } from "./model";

export function buildCollectionSheet(input: ProgressGoal, title: string): Uint8Array {
  const goal=validateProgressData({goal:input,rows:[]}).goal;
  const m=measurement(goal);
  const pdf=new jsPDF({unit:"pt",format:"letter",orientation:"landscape"});
  pdf.setFontSize(16); pdf.text("Goal Progress - Blank collection sheet (fictional prototype)",40,36);
  pdf.setFontSize(10); let y=58;
  for(const text of [`${goal.alias} / ${title}`,goal.text,`Dates: ${goal.start} to ${goal.end}. Target: ${goal.target} ${unitLabel(goal)}. ${m.direction === "lower" ? "Lower" : "Higher"} is improvement.`,
    `Measure: ${m.kind}. ${m.trials ? `${m.trials} opportunities per session.` : ""} ${m.observationMinutes ? `Use a full ${m.observationMinutes}-minute observation window.` : m.kind === "rate" ? "Record the raw count AND measurement time in minutes." : "Follow the approved measurement procedure."}`]) {
    const lines: string[]=pdf.splitTextToSize(text,712); pdf.text(lines,40,y); y+=lines.length*12+5;
  }
  y+=5;
  const widths=[70,140,110,160,232];
  const headings=["Date",m.kind === "accuracy" ? "Correct / attempted" : `Raw result (${m.kind === "rate" ? m.unit : unitLabel(goal)})`,"Time / no-data reason","Support / conditions","Notes / observer initials"];
  let x=40; pdf.setFontSize(9);
  headings.forEach((text,index)=>{pdf.rect(x,y,widths[index],30); pdf.text(pdf.splitTextToSize(text,widths[index]-10),x+5,y+12);x+=widths[index];});
  y+=30;
  for(let row=0;row<8 && y+32<575;row++) {x=40; widths.forEach(width=>{pdf.rect(x,y,width,32);x+=width;}); y+=32;}
  pdf.setFontSize(9); pdf.text("Do not enter zero for an absence or an uncollected observation. Check conditions against the goal before interpreting results.",40,595);
  return new Uint8Array(pdf.output("arraybuffer"));
}
