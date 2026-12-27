const previousKey = "rent:v2:beforeRestore";
const historyKey = "rent:v2:rates";
const readingFields = ["front","back","elec"];
const priceFields = [...readingFields,"rent"];
const maxBytes = 4 * 1024 * 1024;

async function backupScope(){
  if (rentAuth.provider === "owner") return "local-owner";
  const bytes = new TextEncoder().encode("rent-v2/google/" + rentAuth.user.uid);
  const digest = await crypto.subtle.digest("SHA-256",bytes);
  return "google-" + Array.from(new Uint8Array(digest), n=>n.toString(16).padStart(2,"0")).join("");
}

function checkBackup(data,scope){
  function exact(row,keys){
    return row && typeof row === "object" && !Array.isArray(row) &&
      Object.keys(row).length === keys.length && keys.every(k=>Object.hasOwn(row,k));
  }
  function requireValid(ok){
    if (!ok) throw new Error("รูปแบบข้อมูลหรือเวอร์ชันไม่ถูกต้อง");
  }
  requireValid(exact(data,["version","scope","readings","rates"]) && data.version === 1 &&
    Array.isArray(data.readings) && Array.isArray(data.rates));
  if (data.scope !== scope) throw new Error("ไฟล์นี้ไม่ตรงกับบัญชีที่ใช้อยู่");
  const seen = new Set();
  for (const row of data.readings){
    requireValid(exact(row,["period",...readingFields]) && typeof row.period === "string");
    const match = /^(\d{4})-(Q[1-4])-([A-Za-z]{3})$/.exec(row.period);
    requireValid(match && Number(match[1]) >= 2025 && QUARTERS[match[2]].includes(match[3]) &&
      !seen.has(row.period) && readingFields.every(k=>Number.isSafeInteger(row[k]) && row[k]>=0));
    seen.add(row.period);
  }
  let last = 0;
  for (const rate of data.rates){
    requireValid(exact(rate,["from",...priceFields]) && Number.isInteger(rate.from) &&
      rate.from >= 202501 && rate.from <= 999912 && rate.from%100 >= 1 && rate.from%100 <= 12 &&
      rate.from > last && priceFields.every(k=>Number.isFinite(rate[k]) && rate[k]>=0 &&
        rate[k]<=9999999 && Math.round(rate[k]*100)/100 === rate[k]));
    last = rate.from;
  }
  if (new Blob([JSON.stringify(data)]).size > maxBytes) throw new Error("ข้อมูลเกิน 4 MB");
  return data;
}

function snapshot(scope){
  const keys = rentStore.keys ? rentStore.keys() : Object.keys(rentStore);
  const readings = keys.filter(k=>/^rent:v2:\d{4}-Q[1-4]-[A-Za-z]{3}$/.test(k)).sort()
    .map(key=>{
      const row = JSON.parse(rentStore.getItem(key));
      if (!row || typeof row !== "object" || Array.isArray(row) || "period" in row)
        throw new Error("ตรวจสอบข้อมูลมิเตอร์เดิม");
      return {period:key.slice(8),...row};
    });
  const raw = rentStore.getItem(historyKey);
  return checkBackup({version:1,scope,readings,rates:raw === null ? [] : JSON.parse(raw)},scope);
}

function compareBackup(before,after){
  const changes = [];
  function compare(rows,incoming,key,fields,label){
    const old = new Map(rows.map(row=>[row[key],row]));
    const next = new Map(incoming.map(row=>[row[key],row]));
    const values = row=>fields.map(k=>row[k]).join(" / ");
    for (const id of new Set([...old.keys(),...next.keys()])){
      const a = old.get(id);
      const b = next.get(id);
      const title = label+" "+id+"  ";
      if (!a) changes.push("เพิ่ม "+title+values(b));
      else if (!b) changes.push("ลบ "+title+values(a));
      else if (values(a)!==values(b)) changes.push("ทับข้อมูลเดิม "+title+values(a)+" → "+values(b));
    }
  }
  compare(before.readings,after.readings,"period",readingFields,"มิเตอร์");
  compare(before.rates,after.rates,"from",priceFields,"อัตราตั้งแต่");
  return changes;
}

function restoreBackup(before,after){
  const scope = before.scope;
  checkBackup(after,scope);
  if (!rentAuth.authenticated || (rentAuth.user ? sessionStorage.getItem(googleMarker)!==rentAuth.user.uid :
      sessionStorage.getItem("rent:v2:loggedIn")!=="true" || sessionStorage.getItem(googleMarker)) ||
      JSON.stringify(snapshot(scope)) !== JSON.stringify(before))
    throw new Error("บัญชีหรือข้อมูลเปลี่ยนแล้ว กรุณาโหลดหน้าใหม่");
  function entries(data){
    const result = new Map();
    for (const {period,...values} of data.readings)
      result.set("rent:v2:"+period,JSON.stringify(values));
    if (data.rates.length) result.set(historyKey,JSON.stringify(data.rates));
    return result;
  }
  const previous = entries(before);
  const incoming = entries(after);
  const undo = [];
  rentStore.setItem(previousKey,JSON.stringify(before));
  try {
    for (const key of new Set([...previous.keys(),...incoming.keys()])){
      const raw = rentStore.getItem(key);
      if (raw === (incoming.get(key) ?? null)) continue;
      if (incoming.has(key)) rentStore.setItem(key,incoming.get(key));
      else rentStore.removeItem(key);
      undo.push([key,raw]);
    }
  } catch (error){
    for (const [key,raw] of undo.reverse()){
      if (raw === null) rentStore.removeItem(key);
      else rentStore.setItem(key,raw);
    }
    throw error;
  }
}

function setupBackup(){
  const picker = document.getElementById("importFile");
  const summary = document.getElementById("summary");
  const changes = document.getElementById("changes");
  const apply = document.getElementById("applyBackup");
  const previous = document.getElementById("previous");
  let selection = 0;
  previous.hidden = !rentStore.getItem(previousKey);
  function report(error){
    summary.textContent = error.name === "Error" ? error.message : "ตรวจสอบไฟล์ JSON และพื้นที่จัดเก็บ แล้วลองใหม่";
  }
  async function download(old){
    try {
      const scope = await backupScope();
      const data = old ? checkBackup(JSON.parse(rentStore.getItem(previousKey)),scope) : snapshot(scope);
      const link = document.createElement("a");
      link.href = URL.createObjectURL(new Blob([JSON.stringify(data)],{type:"application/json"}));
      link.download = (old ? "rent-before-" : "rent-")+Date.now()+".json";
      link.click();
      setTimeout(()=>URL.revokeObjectURL(link.href),30000);
    } catch(error){ report(error); }
  }
  document.getElementById("download").onclick = ()=>download(false);
  previous.onclick = ()=>download(true);
  picker.onchange = async ()=>{
    const ticket = ++selection;
    apply.hidden = true;
    changes.textContent = summary.textContent = "";
    const file = picker.files[0];
    if (!file) return;
    picker.value = "";
    try {
      if (file.size > maxBytes) throw new Error("เลือกไฟล์ไม่เกิน 4 MB");
      const scope = await backupScope();
      const raw = await file.text();
      if (ticket !== selection) return;
      const after = checkBackup(JSON.parse(raw),scope);
      const before = snapshot(scope);
      const lines = compareBackup(before,after);
      summary.textContent = `ไฟล์นี้มีมิเตอร์ ${after.readings.length} เดือน และอัตรา ${after.rates.length} รายการ • เปลี่ยนแปลง ${lines.length} รายการ`;
      if (!lines.length) return;
      changes.textContent = ["น้ำหน้า / น้ำหลัง / ไฟฟ้า / ค่าเช่า (เฉพาะอัตรา)",...lines].join("\n");
      apply.hidden = false;
      apply.onclick = ()=>askAction("แทนที่ข้อมูลทั้งหมดในบัญชีนี้?",
        "รายการที่ไม่มีในไฟล์จะถูกลบ อัตราย้อนหลังอาจเปลี่ยนยอดเดิม ระบบจะเก็บสำเนาก่อนกู้คืนล่าสุดไว้หนึ่งชุด",
        "ยืนยันแทนที่ "+lines.length+" รายการ",()=>{
          if (ticket !== selection) return;
          apply.hidden = true;
          changes.textContent = "";
          try {
            restoreBackup(before,after);
            summary.textContent = "กู้คืนข้อมูลแล้ว";
          } catch(error){ report(error); }
          previous.hidden = !rentStore.getItem(previousKey);
        });
    } catch(error){ if (ticket === selection) report(error); }
  };
}
setupBackup();
