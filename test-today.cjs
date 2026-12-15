const assert=require('node:assert/strict');
const {build}=require('./dist/hub/today-logic.js');
const now=new Date('2026-10-24T08:00:00Z'),zone='Asia/Dubai';
const task={id:'t',title:'Дело',date:'2026-10-23',time:'14:00',repeat:'daily',days:[],timezone:zone,shifts:{'2026-10-23':{date:'2026-10-24',time:'13:00'}}};
let rows=build('tasks',{tasks:[task],done:{}},now,zone).tasks;
assert.equal(rows.length,2);assert.equal(new Set(rows.map(r=>r.id)).size,2);
assert.match(rows[0].href,/occurrence=2026-10-23/);
assert.equal(build('tasks',{tasks:[task],done:{'t|2026-10-23':'yes'}},now,zone).tasks.length,1);
assert.equal(build('tasks',{tasks:[{...task,shifts:{'2026-10-24':{date:'2026-10-25',time:'14:00'}}}],done:{}},now,zone).tasks.length,0);
const other={...task,id:'other',repeat:'once',date:'2026-10-23',time:'23:30',timezone:'Pacific/Honolulu',shifts:{}};
assert.equal(build('tasks',{tasks:[other],done:{}},now,zone).tasks.length,1);
assert.match(build('tasks',{tasks:[other],done:{}},now,zone).tasks[0].meta,/Pacific\/Honolulu/);
const interval={...task,repeat:'interval',interval:2,shifts:{}};
assert.equal(build('tasks',{tasks:[interval],done:{}},now,zone).tasks.length,0);
const many=Array.from({length:120},(_,i)=>({...task,id:String(i),time:'07:00',shifts:{}}));
assert.equal(build('tasks',{tasks:many,done:{}},now,zone).tasks.length,120);
const med={id:'m',name:'Препарат',dose:'1',start:'2026-10-23',end:'',days:[0,1,2,3,4,5,6],times:['23:00'],shifts:[{from:'2026-10-23T23:00',minutes:120,scope:'once'}]};
const state={meds:[med],taken:{},skipped:{}};
rows=build('state',state,now,zone).medicine;assert.equal(rows.length,2);assert.match(rows[0].meta,/01:00/);
for(const [meal,label] of [['before','До еды'],['during','Во время еды'],['after','После еды'],['fasting','Натощак'],['any','']]){
 const sample={...state,meds:[{...med,meal}]};
 const row=build('state',sample,now,zone,true).medicine[0];
 assert.equal(row.meal,label);
 assert.equal(build('state',sample,now,zone).medicine[0].meta,['01:00','1',label,'Не отмечено'].filter(Boolean).join(' · '));
}
state.taken['2026-10-23|m|23:00']='yes';state.skipped['2026-10-24|m|23:00']='yes';assert.equal(build('state',state,now,zone).medicine.length,0);
const food={recipes:[{id:'r',name:'Обед',kind:'Обед'}],plans:[{id:'p',recipeId:'r',date:'2026-10-24',servings:2},{id:'old',recipeId:'r',date:'2026-10-23',servings:1}],stocks:[{id:'s',name:'Яйца',unit:'шт',lots:[{quantity:9,expiry:'2026-10-23'},{quantity:2,expiry:'2026-10-24'},{quantity:3,expiry:'2026-10-24'},{quantity:4,expiry:'2026-10-27'},{quantity:0,expiry:'2026-10-24'}]}]};
const before=JSON.stringify(food),result=build('food',food,now,zone);
assert.equal(result.menu.length,1);assert.equal(result.expiry.length,1);assert.match(result.expiry[0].meta,/5 шт/);assert.equal(JSON.stringify(food),before);
assert.equal(build('gym',{selected:null,days:[]},now,zone).gym.length,0);
assert.equal(build('gym',{selected:'b',days:[{id:'a',name:'A',exercises:[]},{id:'b',name:'B',exercises:[]}]},now,zone).gym[0].title,'B');
// DST and midnight use each task's own calendar, not the machine's date.
const dst={...task,repeat:'once',date:'2026-10-25',timezone:'Europe/Berlin',shifts:{},time:'02:30'};
assert.equal(build('tasks',{tasks:[dst],done:{}},new Date('2026-10-25T01:15:00Z'),zone).tasks.length,1);
assert.equal(build('food',food,new Date('2026-10-24T20:00:00Z'),zone).menu.length,0);
console.log('PASS: today recurrence, shifts, per-record dates, completed doses, lots, midnight, DST and read-only state');
