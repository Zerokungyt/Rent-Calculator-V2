const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const source = fs.readFileSync("js/session.js","utf8");
const localStorage = {
  "rent:v2:rates":"owner",
  "rent:v2:profile":"owner",
  getItem(k){return this[k]??null},
  setItem(k,v){this[k]=v},
  removeItem(k){delete this[k]}
};
const sessionStorage = Object.create(localStorage);
let failure, uid, observer, redirect;
const google = {
  watch(fn){observer=fn;fn(uid?{uid}:null)},
  async login(){
    if(failure) throw {code:failure};
    uid="A";
    observer({uid});
    return {user:{uid}};
  },
  async logout(){uid=null;observer(null)}
};
async function page(login){
  const button = {disabled:true};
  const status = {remove(){}};
  const main = {hidden:true};
  const context = vm.createContext({localStorage,sessionStorage,google,Event,setTimeout,clearTimeout,
    location:{pathname:"/",replace(url){redirect=url}},
    window:{addEventListener(){}},
    document:{body:{hasAttribute:()=>login},addEventListener(){},dispatchEvent(){},querySelectorAll(){return []},
      querySelector(s){return {"#authStatus":status,"#googleLogin":login?button:null,main,"#ownerLogin":{}}[s]}}
  });
  await vm.runInContext(source+"\nconnectGoogle=async()=>google;startRent()",context);
  return {button,status,main,run:code=>vm.runInContext(code,context)};
}
(async()=>{
  const login = await page(true);
  for(failure of ["auth/popup-closed-by-user","auth/unauthorized-domain"]){
    await login.button.onclick();
    assert.equal(login.button.disabled,false);
    assert.match(login.status.textContent,failure.includes("popup")?/ยกเลิก/:/โดเมน/);
    assert.equal(redirect,undefined);
  }
  failure=null;
  await login.button.onclick();
  assert.equal(redirect,"dashboard.html");
  const account=await page(false);
  assert.equal(account.main.hidden,false);
  const a=account.run("rentStore");
  assert.equal(a.getItem("rent:v2:rates"),null);
  a.setItem("rent:v2:rates","A");
  assert.equal(account.run("googleSpace('B',localStorage)").getItem("rent:v2:rates"),null);
  assert.equal((await page(false)).run("rentStore").getItem("rent:v2:rates"),"A");
  assert.equal(localStorage["rent:v2:rates"],"owner");
  assert.equal(localStorage["rent:v2:profile"],"owner");
  await account.run("rentAuth.logout()");
  assert.equal(redirect,"index.html");
  assert.equal(sessionStorage.getItem("rent:google:active"),null);
  assert.equal((await page(false)).main.hidden,true);
  console.log("Simulated Google auth checks passed");
})();
