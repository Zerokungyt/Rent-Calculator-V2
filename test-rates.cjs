const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const data = new Map();
const localStorage = {
  keys:()=>Array.from(data.keys()),
  get length(){return data.size},
  key:i=>Array.from(data.keys())[i],
  getItem:k=>data.get(k)??null,
  setItem:(k,v)=>data.set(k,v)
};
const receipt = {showModal(){},querySelector(){return {focus(){}}}};
const context = {Date:class extends Date {constructor(){super(2026,11,1)}},rentStore:localStorage, sessionStorage:{getItem:()=>"true"},requireLogin(){},
  document:{getElementById:id=>({yearSelect:{value:"2027"},quarterSelect:{value:"Q1"}}[id] || receipt)}};
const source = ["records","rates","calculator"].map(name=>fs.readFileSync("js/"+name+".js","utf8")).join("\n");
function run(code){
  return vm.runInNewContext(source+"\n"+code,{...context});
}
function bill(){
  run("renderCalc()");
  return receipt.innerHTML;
}
const months = ["2026-Q4-Dec","2027-Q1-Jan","2027-Q1-Feb","2027-Q1-Mar"];
months.forEach((m,i)=>data.set("rent:v2:"+m,JSON.stringify({front:i,back:i,elec:i})));
const original = [...data];
assert.match(bill(),/18,108/);
assert.equal(run("lastLocked(rateHistory())"),202703);
data.set("rent:v2:rates",JSON.stringify([{from:202702,front:20,back:20,elec:10,rent:7000}]));
assert.match(bill(),/20,136/);
assert.equal(run("rateAt(rateHistory(),202701).rent"),6000);
assert.equal(run("rateAt(rateHistory(),202801).rent"),7000);
assert.deepEqual([...data].slice(0,4),original);
for(const m of months){
  let key="rent:v2:"+m;
  let old=data.get(key);
  data.delete(key);
  assert.doesNotMatch(bill(),/class="total"/);
  assert.equal(data.has(key),false);
  data.set(key,old);
}
data.set("rent:v2:2027-Q1-Mar",'{"front":0,"back":3,"elec":3}');
assert.doesNotMatch(bill(),/class="total"/);
console.log("Synthetic receipt checks passed");
