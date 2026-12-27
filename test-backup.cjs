const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const source = name=>fs.readFileSync("js/"+name+".js","utf8");
const storage = {
  getItem(key){return this[key] ?? null},
  setItem(key,value){this[key] = value},
  removeItem(key){delete this[key]},
  "rent:v2:profile":"owner-secret",
  "rent:v2:2026-Q1-Jan":"owner-reading"
};

function page(uid){
  const controls = {};
  const get = id=>controls[id] ||= {
    focus(){},elements:{displayName:{}},querySelector(){return {}},querySelectorAll(){return []},
    replaceChildren(image){image.parentNode=this;this.image=image}
  };
  let confirm;
  const context = vm.createContext({
    window:{addEventListener(){}},URL,setTimeout:fn=>fn(),crypto,TextEncoder,Blob,Image:class {},
    sessionStorage:{getItem:key=>key==="rent:google:active"?uid:null},
    document:{
      body:{hasAttribute:()=>false},getElementById:get,addEventListener(){},
      querySelectorAll:s=>s==="[data-photo]"?[get("header"),get("portrait")]:s==="[data-name]"?[get("name")]:[],
      createElement:()=>({click(){controls.downloaded=fetch(this.href).then(response=>response.json())},getContext:()=>({drawImage(){}}),toDataURL:()=>"data:image/jpeg;base64,YQ=="})
    },
    createImageBitmap:async ()=>({width:20,height:30,close(){}}),
    fetch,notifySaved(){},askAction(...args){confirm=args.at(-1)},storage,uid
  });
  const run = code=>vm.runInContext(code,context);
  const shell = source("shell");
  run(source("session")+ `
    rentAuth.provider="google";
    rentAuth.user={uid,displayName:"Synthetic",photoURL:"https://example.invalid/image",token:"secret"};
    rentStore=googleSpace(uid,storage);
  ` + shell.slice(shell.indexOf("const overrideKey"),shell.indexOf("if (protectedPage) {",shell.indexOf("function refreshIdentity"))) +
    source("account")+"\n"+source("records")+"\n"+source("backup"));
  return {get,run,controls,accept:()=>confirm()};
}

(async()=>{
  const a=page("A");
  const b=page("B");
  a.get("header").image.onerror();
  assert.equal(a.get("header").textContent,"S");
  a.get("profile").elements.displayName.value="Alice";
  await a.get("profile").onsubmit({preventDefault(){}});
  a.get("file").files=[{type:"image/png",size:20}];
  await a.get("file").onchange();
  assert.equal(a.get("name").textContent,"Alice");
  const reload=page("A");
  assert.equal(reload.get("name").textContent,"Alice");
  assert.match(reload.get("portrait").image.src,/^data:image/);
  assert.equal(b.run("googleProfile().name"),"Synthetic");
  reload.get("remove").onclick();
  await reload.accept();
  assert.equal(page("A").run("googleProfile().photo"),null);
  reload.get("restoreGoogle").onclick();
  await reload.accept();
  assert.equal(page("A").run("googleProfile().name"),"Synthetic");
  assert.equal(reload.get("portrait").image.src,"https://example.invalid/image");

  const scope=await a.run("backupScope()");
  const other=await b.run("backupScope()");
  const row={period:"2026-Q1-Jan",front:12,back:2,elec:4};
  const data={version:1,scope,readings:[row],rates:[{from:202601,front:15.25,back:15,elec:6,rent:6000}]};
  const raw=JSON.stringify(data);
  const empty=a.run("snapshot('"+scope+"')");
  assert.throws(()=>b.run("checkBackup("+raw+",'"+other+"')"));
  for(const bad of [{version:2},{token:"secret"},{readings:[row,row]},
    {readings:[{...row,front:-2}]},{readings:[{...row,period:"2026-Q2-Jan"}]},
    {rates:[{...data.rates[0],from:202613}]},{rates:[{...data.rates[0],rent:0.001}]}]){
    assert.throws(()=>a.run("checkBackup("+JSON.stringify({...data,...bad})+",'"+scope+"')"));
  }
  a.run("rentStore.setItem('rent:v2:2026-Q1-Jan',JSON.stringify({front:1,back:2,elec:3}))");
  const picker=a.get("importFile");
  picker.files=[{size:1,text:async()=>"{"}];
  await picker.onchange();
  assert.equal(a.get("applyBackup").hidden,true);
  picker.files=[{size:raw.length,text:async()=>raw}];
  await picker.onchange();
  assert.match(a.get("changes").textContent,/ทับข้อมูลเดิม/);
  a.get("applyBackup").onclick();
  assert.equal(a.run("getMonthRecord(2026,'Q1','Jan').front"),1);
  a.accept();
  assert.deepEqual(JSON.parse(a.run("JSON.stringify(snapshot('"+scope+"'))")),data);
  await a.get("download").onclick();
  assert.deepEqual(await a.controls.downloaded,data);
  assert.equal(a.run("JSON.parse(rentStore.getItem(previousKey)).readings[0].front"),1);
  assert.equal(b.run("snapshot('"+other+"').readings.length"),0);
  assert.equal(storage["rent:v2:profile"],"owner-secret");
  assert.equal(storage["rent:v2:2026-Q1-Jan"],"owner-reading");
  assert.throws(()=>a.run("restoreBackup("+JSON.stringify(empty)+","+raw+")"));
  a.run("restoreBackup(snapshot('"+scope+"'),JSON.parse(rentStore.getItem(previousKey)))");
  assert.equal(a.run("getMonthRecord(2026,'Q1','Jan').front"),1);
  a.run("const write=rentStore.setItem; rentStore.setItem=(key,value)=>{if(key===historyKey) throw Error('quota');write(key,value)}");
  assert.throws(()=>a.run("restoreBackup(snapshot('"+scope+"'),"+raw+")"),/quota/);
  assert.equal(a.run("getMonthRecord(2026,'Q1','Jan').front"),1);
  const owner=page("owner");
  owner.run(`rentAuth.user=null;rentAuth.provider="owner";rentStore=storage;
    sessionStorage.getItem=key=>key==="rent:v2:loggedIn"?"true":null`);
  const localScope=await owner.run("backupScope()");
  assert.throws(()=>owner.run("checkBackup("+raw+",'"+localScope+"')"));
  storage["rent:v2:2026-Q1-Jan"]=JSON.stringify({front:99,back:3,elec:1});
  const local=owner.run("snapshot('"+localScope+"')");
  assert.equal(local.readings.length,1);
  assert.equal(local.readings[0].front,99);
  assert.ok(!JSON.stringify(local).includes("owner-secret"));
  console.log("Synthetic profile, isolation and restore checks passed");
})();
