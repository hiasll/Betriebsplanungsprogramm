import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdirSync} from 'node:fs';
mkdirSync('work',{recursive:true});
await build({entryPoints:['lib/time-report.ts'],bundle:true,platform:'node',format:'esm',outfile:'work/time-report-test.mjs'});
const {buildTimeReport,timeReportHtml}=await import('../work/time-report-test.mjs');
const data={employees:[{id:'e1',name:'Anna <Test>'},{id:'e2',name:'Bernd'}],customers:[{id:'c1',name:'Kunde & Co'}],orders:[{id:'o1',number:'100',title:'Tor <script>alert(1)</script>',customer:'c1',type:'Produktion',ledger:{labor:[{id:'l1',employee:'e1',date:'2030-01-07',duration:'02:30'}],machines:[{id:'m1',name:'Plasma',date:'2030-01-07',duration:'10:00'}]}}],times:[{id:'t1',employee:'e1',order:'o1',date:'2030-01-07',start:'07:30',end:'09:00',type:'Produktion'},{id:'p1',employee:'e1',date:'2030-01-07',start:'09:00',end:'09:15',type:'Pause'},{id:'t2',employee:'e2',date:'2030-01-07',start:'10:00',end:'11:00',type:'Service'},{id:'t3',employee:'e1',date:'2030-01-08',start:'10:00',end:'12:00',type:'Service'}]};
test('Druckbericht grenzt Mitarbeiter und Datum ein, gruppiert Aufträge und zählt Pausen separat',()=>{
 const reports=buildTimeReport(data,['2030-01-07'],['e1']);assert.equal(reports.length,1);assert.equal(reports[0].hours,4);assert.equal(reports[0].pauseHours,.25);assert.equal(reports[0].orders.length,1);assert.equal(reports[0].orders[0].hours,4);assert.equal(reports[0].orders[0].customer,'Kunde & Co');assert.equal(reports[0].rows.length,3);
 assert.equal(buildTimeReport(data,['2030-01-07'],['e1'],'Auftrag')[0].hours,2.5);assert.equal(buildTimeReport(data,['2030-01-07'],['e1'],'Zeiterfassung')[0].hours,1.5);
});
test('Mehrfachauswahl und Mitarbeiter ohne Buchungen bleiben druckbar; leere Auswahl ist leer',()=>{
 const reports=buildTimeReport(data,['2030-01-07'],['e1','e2']);assert.equal(reports.length,2);assert.equal(reports[1].hours,1);assert.equal(buildTimeReport(data,['2030-01-09'],['e2'])[0].hours,0);assert.deepEqual(buildTimeReport(data,['2030-01-07'],[]),[]);
});
test('Druck-HTML escaped Kundendaten, enthält Zeitraum, Seitenlayout und optionale Tagesdetails',()=>{
 const reports=buildTimeReport(data,['2030-01-07'],['e1']);const html=timeReportHtml(reports,['2030-01-07'],true);assert(html.includes('Anna &lt;Test&gt;'));assert(html.includes('Kunde &amp; Co'));assert(!html.includes('<script>'));assert(html.includes('7.1.2030'));assert(html.includes('A4 landscape'));assert(html.includes('break-before:page'));assert(html.includes('Dauerbuchung'));assert(html.includes('Einzelne Tagesbuchungen'));assert(!timeReportHtml(reports,['2030-01-07'],false).includes('Einzelne Tagesbuchungen'));assert(!html.includes('Plasma'));
});

test('Abwesenheiten werden je ausgewähltem Tag und Mitarbeiter begrenzt, gelöschte Tage ausgelassen',()=>{
 const d={...data,absences:[{id:'a1',employee:'e1',date:'2030-01-05',end:'2030-01-10',type:'Urlaub',excludedDates:['2030-01-08']},{id:'a2',employee:'e1',date:'2030-01-07',end:'2030-01-07',type:'Krankenstand',cancelled:true},{id:'a3',employee:'e2',date:'2030-01-07',end:'2030-01-07',type:'Schulung'}]};
 const [r]=buildTimeReport(d,['2030-01-07','2030-01-08','2030-01-09','2030-01-09'],['e1']);assert.deepEqual(r.absences.map(a=>a.date),['2030-01-07','2030-01-09']);assert.equal(r.absenceDays,2);assert.equal(r.hours,6);assert.equal(r.pauseHours,.25);
 const filtered=buildTimeReport(d,['2030-01-07'],['e1'],'Auftrag')[0];assert.equal(filtered.absences.length,1);assert.equal(filtered.hours,2.5);assert.equal(buildTimeReport(d,['2030-01-07'],['e2'])[0].absences[0].type,'Schulung');
});
test('Alle Abwesenheitsarten drucken auch ohne Buchungsdetails und ohne Arbeitsbuchungen',()=>{
 for(const type of ['Urlaub','Krankenstand','Zeitausgleich','Berufsschule','Schulung','Sonstige Abwesenheit']){const d={...data,times:[],orders:[],absences:[{id:'a',employee:'e1',date:'2030-01-07',end:'2030-01-07',type}]};const reports=buildTimeReport(d,['2030-01-07'],['e1']);assert.equal(reports[0].hours,0);const html=timeReportHtml(reports,['2030-01-07'],false);assert(html.includes(type));assert(html.includes('Ganztägig'));assert(html.includes('1 Kalendertage'));assert(!html.includes('Einzelne Tagesbuchungen'));}
 const reports=buildTimeReport({...data,absences:[{id:'x',employee:'e1',date:'2030-01-07',end:'2030-01-07',type:'<script>unsicher</script>'}]},['2030-01-07'],['e1']);assert(!timeReportHtml(reports,['2030-01-07'],true).includes('<script>'));
});
