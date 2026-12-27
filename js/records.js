
const QUARTERS = {Q1:["Jan","Feb","Mar"], Q2:["Apr","May","Jun"], Q3:["Jul","Aug","Sep"], Q4:["Oct","Nov","Dec"]};

// ---------------- LocalStorage
function getMonthKey(year, quarter, month){ return `rent:v2:${year}-${quarter}-${month}`; }
function getMonthRecord(year, quarter, month){
  const data = rentStore.getItem(getMonthKey(year, quarter, month));
  return data ? JSON.parse(data) : null;
}
function saveMonthRecord(year, quarter, month, record){
  rentStore.setItem(getMonthKey(year, quarter, month), JSON.stringify(record));
}

// ---------------- Month access control
function isAllowedMonth(year, quarter, month){
  if(year<2025) return false;
  if(year===2025 && QUARTERS[quarter].indexOf(month)<QUARTERS["Q3"].indexOf("Sep")) return false;
  return true;
}

// ---------------- Render Quarters/Months
function renderQuarters(year){
  const container = document.getElementById("quarterContainer");
  container.innerHTML = "";
  ["Q1","Q2","Q3","Q4"].forEach(q=>{
    const months = QUARTERS[q];
    months.forEach(m=>{
      const record = getMonthRecord(year,q,m);
      const complete = record && ["front","back","elec"].every(k=>Number.isSafeInteger(record[k]) && record[k]>=0);
      const status = record && !complete ? "ข้อมูลไม่ครบ" : complete ? "✓ บันทึกแล้ว" : "– ว่าง";
      const btn = document.createElement("button");
      btn.textContent = `${q} · ${m}`;
      const detail = document.createElement("span");
      detail.textContent = status;
      if (complete) detail.className = "saved";
      btn.appendChild(detail);
      btn.dataset.period = q + m;
      btn.onclick = ()=>{
        if(!isAllowedMonth(year,q,m)){
          showError(btn, "ไม่สามารถกรอกได้");
          return;
        }
        openMonthModal(year,q,m);
      };
      container.appendChild(btn);
    });
  });
}

// ---------------- Modal
function openMonthModal(year, quarter, month){
  const modal = document.getElementById("monthModal");
  const container = document.getElementById("monthContainer");
  const record = getMonthRecord(year,quarter,month) || {};

  container.innerHTML = `
    <h2>${month} / ${quarter} / ${year}</h2>
    <label for="front">น้ำหน้า:</label><input id="front" type="number" value="${record.front ?? ""}" min="0">
    <label for="back">น้ำหลัง:</label><input id="back" type="number" value="${record.back ?? ""}" min="0">
    <label for="elec">ไฟ:</label><input id="elec" type="number" value="${record.elec ?? ""}" min="0">
    <button onclick="saveMonth('${year}','${quarter}','${month}')">บันทึก</button>
    <button class="backBtn" onclick="closeMonthModal()">กลับ</button>
  `;
  modal.showModal();
  container.querySelector("input").focus();
}

function closeMonthModal(){ document.getElementById("monthModal").close(); }

function saveMonth(year, quarter, month){
  const front = document.getElementById("front").valueAsNumber;
  const back  = document.getElementById("back").valueAsNumber;
  const elec  = document.getElementById("elec").valueAsNumber;
  if(![front,back,elec].every(n=>Number.isSafeInteger(n) && n>=0)){
    return showError(document.getElementById('monthContainer').querySelector('input'),"กรุณากรอกมิเตอร์ครบทั้งสามช่อง เป็นจำนวนเต็มตั้งแต่ 0")
  }
  saveMonthRecord(year,quarter,month,{front,back,elec});
  notifySaved(`บันทึกเรียบร้อย: ${month} / ${quarter} / ${year}`);
  closeMonthModal();
  renderQuarters(year);
  document.querySelector(`[data-period="${quarter}${month}"]`)?.focus();
}

// ---------------- Dashboard
function goDashboard(){ location.href="../dashboard.html?v=8.3"; }
