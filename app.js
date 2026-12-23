const $=s=>document.querySelector(s), KEY='spendflow', form=$('#form');
const esc=s=>String(s).replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';');
const rs=n=>'₹'+n.toLocaleString('en-IN');
const icons={Food:'🍽️',Travel:'🚌',Books:'📚',Shopping:'🛍️',Bills:'💡',Salary:'💼',Other:'📌'};
const today=()=>new Date(Date.now()-new Date().getTimezoneOffset()*6e4).toISOString().slice(0,10);
const sample=()=>[['Salary',20000,'income','Salary'],['Lunch',100,'expense','Food'],['Bus pass',200,'expense','Travel'],['Textbook',300,'expense','Books'],['Shoes',500,'expense','Shopping']].map(([name,amount,type,cat],i)=>({id:i+1,name,amount,type,cat,date:today()}));
let saved; try{saved=JSON.parse(localStorage.getItem(KEY))}catch{}
let list=new DoublyLinkedList(saved?.items||sample()), budget=saved?.budget??5000;
let undo=[],redo=[],busy=false,editing=null,charts=[];
const snap=()=>JSON.stringify(list.toArray());
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify({items:list.toArray(),budget}))}catch{}};
const wait=()=>new Promise(r=>setTimeout(r,+$('#speed').value));
const say=t=>$('#status').textContent=t;
const step=t=>$('#steps').insertAdjacentHTML('beforeend',`<li>${esc(t)}</li>`);
const el=d=>$(`.node[data-id="${d.id}"]`);
const names=()=>['NULL',...list.toArray().map(d=>d.name),'NULL'].join(' ↔ ');
async function light(n){ const e=el(n.data); e.classList.add('hot'); e.scrollIntoView({block:'nearest',inline:'center'}); await wait(); e.classList.remove('hot'); }

function render(){
  let h='<span>NULL</span>';
  for(let n=list.head;n;n=n.next){const d=n.data;h+=`<span class="arrow">⇄</span><div class="node ${d.type}" data-id="${d.id}">${icons[d.cat]} <b>${esc(d.name)}</b><br>${rs(d.amount)}<small>ID ${d.id}, ${d.date}</small><small>prev: ${esc(n.prev?.data.name??'NULL')}</small><small>next: ${esc(n.next?.data.name??'NULL')}</small></div>`}
  $('#viz').innerHTML=h+'<span class="arrow">⇄</span><span>NULL</span>';
  const all=list.toArray(), month=today().slice(0,7), sum=(a,t)=>a.filter(d=>d.type===t).reduce((s,d)=>s+d.amount,0);
  const now=all.filter(d=>d.date.startsWith(month)), inc=sum(all,'income'), exp=sum(all,'expense'), spent=sum(now,'expense');
  $('#stats').innerHTML=[['Balance',rs(inc-exp)],['Income',rs(inc)],['Expenses',rs(exp)],['Savings this month',rs(sum(now,'income')-spent)],['Transactions',list.size]].map(([a,b])=>`<div>${a}<b>${b}</b></div>`).join('');
  const pct=budget?spent/budget*100:0;
  $('#budget').value=budget; $('#bar').value=Math.min(pct,100);
  $('#btext').textContent=budget?`${Math.round(pct)}% used. ${pct>100?'Over budget':pct>=80?'Approaching limit':'Within budget'}`:'Set a budget';
  const q=$('#find').value.toLowerCase();
  $('#rows').innerHTML=all.filter(d=>(d.name+d.cat).toLowerCase().includes(q)).map(d=>`<tr><td>${d.date}</td><td>${esc(d.name)}</td><td>${d.cat}</td><td style="color:var(--${d.type==='income'?'green':'red'})">${d.type==='income'?'+':'−'}${rs(d.amount)}</td><td><button data-edit="${d.id}">Edit</button> <button data-del="${d.id}">Delete</button></td></tr>`).join('')||'<tr><td>No matching transactions</td></tr>';
  $('#stack').textContent=`Undo stack: ${undo.length}. Redo stack: ${redo.length}.`;
  if(!window.Chart)return;
  charts.forEach(c=>c.destroy());
  const group=(a,k)=>a.reduce((o,d)=>(o[k(d)]=(o[k(d)]||0)+d.amount,o),{});
  const cats=group(all.filter(d=>d.type==='expense'),d=>d.cat), ms=[...new Set(all.map(d=>d.date.slice(0,7)))].sort();
  charts=[new Chart($('#pie'),{type:'pie',data:{labels:Object.keys(cats),datasets:[{data:Object.values(cats)}]}}),
   new Chart($('#months'),{type:'bar',data:{labels:ms,datasets:['income','expense'].map(t=>({label:t,backgroundColor:t==='income'?'#0f8a5f':'#c93651',data:ms.map(m=>sum(all.filter(d=>d.date.startsWith(m)),t))}))}})];
}
function commit(before){ undo.push(before); redo=[]; save(); render(); }
function read(){
  if(!form.reportValidity())return null;
  const d=Object.fromEntries(new FormData(form)); d.amount=+d.amount;
  d.id=editing??Math.max(0,...list.toArray().map(x=>x.id))+1; return d;
}
async function insert(i){
  const d=read(); if(!d)return;
  const before=snap(); step('Before: '+names()); step('Create a new node for '+d.name);
  const n=list.insertAt(i,d);
  step(`Set its prev pointer to ${n.prev?.data.name??'NULL'}`); step(`Set its next pointer to ${n.next?.data.name??'NULL'}`);
  step(n.prev?`Point ${n.prev.data.name}.next to the new node`:'Move head to the new node');
  step(n.next?`Point ${n.next.data.name}.prev to the new node`:'Move tail to the new node');
  step('After: '+names()); commit(before); form.reset(); form.date.value=today();
  for(const x of [n.prev,n,n.next]) if(x) await light(x);
  say('Inserted '+d.name);
}
async function remove(n){
  if(!n)return say('Transaction not found');
  const before=snap(), {prev,next,data}=n; step('Before: '+names());
  await light(n); el(data).classList.add('gone'); await wait();
  step(prev?`Point ${prev.data.name}.next to ${next?.data.name??'NULL'}`:'Move head forward');
  step(next?`Point ${next.data.name}.prev to ${prev?.data.name??'NULL'}`:'Move tail backward');
  list.remove(n); step('After: '+names()); commit(before); say('Deleted '+data.name);
}
async function walk(back,match){
  const seen=[];
  for(let n=back?list.tail:list.head;n;n=back?n.prev:n.next){
    seen.push(n.data.name); step(`Visit ${n.data.name}. prev: ${n.prev?.data.name??'NULL'}, next: ${n.next?.data.name??'NULL'}`); await light(n);
    if(match?.(n.data))return say('Found '+n.data.name+', ID '+n.data.id);
  }
  say(match?'Transaction not found':'Order: '+seen.join(' → '));
}
function travel(from,to){ if(!from.length)return say('Nothing to '+(from===undo?'undo':'redo')); to.push(snap()); list=new DoublyLinkedList(JSON.parse(from.pop())); save(); render(); say('Restored'); }
const key=()=>$('#key').value.trim().toLowerCase();
const match=d=>String(d.id)===key()||d.name.toLowerCase()===key();
const ops={
  begin:()=>insert(0), end:()=>insert(list.size),
  at:()=>{const i=+$('#pos').value; return $('#pos').value!==''&&Number.isInteger(i)&&i>=0&&i<=list.size?insert(i):say('Enter a position from 0 to '+list.size)},
  first:()=>remove(list.head), last:()=>remove(list.tail), byid:()=>remove(list.find(d=>String(d.id)===key())),
  search:()=>key()?walk(false,match):say('Enter an ID or name'), fwd:()=>walk(false), back:()=>walk(true),
  rev:async()=>{const before=snap();step('Before: '+names());for(let n=list.head;n;n=n.next){step(`Swap prev and next of ${n.data.name}`);await light(n)}list.reverse();step('Swap head and tail');step('After: '+names());commit(before);say('List reversed')},
  count:()=>say('Node count: '+list.size),
  reset:()=>{const b=snap();list=new DoublyLinkedList(sample());commit(b);say('Sample data restored')},
  undo:()=>travel(undo,redo), redo:()=>travel(redo,undo)
};
async function run(fn){ if(busy)return; busy=true; $('#steps').innerHTML=''; document.querySelectorAll('button').forEach(b=>b.disabled=true); try{await fn()}finally{busy=false;document.querySelectorAll('button').forEach(b=>b.disabled=false)} }
document.addEventListener('click',e=>{
  const b=e.target.closest('button'); if(!b)return; const {op,edit,del}=b.dataset;
  if(op)run(ops[op]);
  if(del){ if(editing==del){editing=null;form.reset();} run(()=>remove(list.find(d=>d.id==del))); }
  if(edit){const d=list.find(x=>x.id==edit).data;editing=d.id;for(const k of ['name','amount','type','cat','date'])form[k].value=d[k];form.querySelector('button').textContent='Save changes';form.scrollIntoView()}
});
form.onsubmit=e=>{e.preventDefault(); if(busy)return;
  if(editing===null)return run(ops.end);
  const d=read(), before=snap(); list.find(x=>x.id===editing).data=d; editing=null; commit(before); form.reset(); form.date.value=today(); form.querySelector('button').textContent='Add at end';
};
$('#find').oninput=()=>{if(!busy)render()};
$('#budget').onchange=e=>{budget=Math.max(0,+e.target.value);save();if(!busy)render()};
form.date.value=today(); render();
