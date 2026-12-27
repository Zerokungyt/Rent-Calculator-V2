const rateKey = "rent:v2:rates";
const defaults = {from:0, front:15, back:15, elec:6, rent:6000};
const fields = {front:"น้ำหน้า", back:"น้ำหลัง", elec:"ไฟฟ้า", rent:"ค่าเช่า"};
const meters = Object.keys(fields);

function rateHistory(){
  return [defaults, ...JSON.parse(rentStore.getItem(rateKey) || "[]")];
}

function rateAt(history, period){
  return history.findLast(row => row.from <= period);
}

function lastLocked(history){
  const today = new Date();
  let latest = Math.max(history.at(-1).from, today.getFullYear()*100+today.getMonth());
  for(const storedKey of (rentStore.keys ? rentStore.keys() : Object.keys(rentStore))){
    const match = /^rent:v2:(\d{4})-Q[1-4]-([A-Za-z]{3})$/.exec(storedKey);
    if(match) latest = Math.max(latest, Number(match[1])*100 + Object.values(QUARTERS).flat().indexOf(match[2])+1);
  }
  return latest;
}

function setupRates(form){
  const now = new Date();
  const period = now.getFullYear()*100+now.getMonth()+1;
  const history = rateHistory();
  const active = rateAt(history,period);
  const latest = history.at(-1);
  const dateLabel = n => n ? String(n).replace(/(..)$/, " / $1") : "เริ่มต้น";
  const amounts = row => meters.map(k=>fields[k]+" "+row[k]).join(" · ");
  document.querySelector("#current").innerHTML = meters.map((k,i)=>
    `<div><i>${icon(["drop","drop","bolt","home"][i])}</i>${fields[k]}<strong>฿${active[k]}</strong>${i===3?"ต่อเดือน":"ต่อหน่วย"}</div>`).join("");
  document.querySelector("#history").innerHTML = history.slice().reverse().map(row=>
    `<tr><th>${dateLabel(row.from)} ${row===active?"• ปัจจุบัน":row.from>period?"• รอใช้":""}</th>${meters.map(k=>`<td>${row[k]}</td>`).join("")}</tr>`).join("");
  const locked = lastLocked(history);
  const first = locked%100===12 ? locked+89 : locked+1;
  form.elements.year.max = Math.max(2030,Math.floor(first/100));
  form.elements.year.value = Math.floor(first/100);
  form.elements.month.value = first%100;
  form.querySelector("#prices").innerHTML = meters.map(k=>
    `<label>${fields[k]} (บาท/${k==="rent"?"เดือน":"หน่วย"})<input name="${k}" type="number" required min="0" max="9999999" step="0.01" value="${latest[k]}"></label>`).join("");
  form.onsubmit = event => {
    event.preventDefault();
    for(const input of form.querySelectorAll("input")){
      if(!input.validity.valid || !/^\d+(\.\d{1,2})?$/.test(input.value))
        return showError(input,"ตรวจสอบช่วงตัวเลขและทศนิยมไม่เกิน 2 ตำแหน่ง");
    }
    const row = {from:Number(form.elements.year.value)*100+Number(form.elements.month.value)};
    if(row.from<=locked) return showError(form.elements.year,"เลือกตั้งแต่ "+dateLabel(first)+" เพื่อรักษาประวัติเดิม");
    for(const k of meters) row[k] = form.elements[k].valueAsNumber;
    if(amounts(row)===amounts(latest)) return notifySaved("อัตราตรงกับรายการล่าสุด");
    askAction("ยืนยันอัตราใหม่",dateLabel(row.from)+" เป็นต้นไป • "+amounts(row)+" บาท","ยืนยัน",()=>{
      try {
        const saved = rateHistory();
        if(row.from<=lastLocked(saved) || saved.at(-1).from!==latest.from)
          return notifySaved("ข้อมูลเปลี่ยนแล้ว กรุณาโหลดหน้าใหม่");
        rentStore.setItem(rateKey,JSON.stringify([...saved.slice(1),row]));
        setupRates(form);
        notifySaved("บันทึกอัตราแล้ว "+dateLabel(row.from));
      } catch { notifySaved("บันทึกไม่ได้ กรุณาตรวจสอบพื้นที่จัดเก็บ"); }
    });
  };
}
