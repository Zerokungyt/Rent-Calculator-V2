requireLogin();

const yearSelect = document.getElementById("yearSelect");
const quarterSelect = document.getElementById("quarterSelect");

// ฟังก์ชันดึงข้อมูลเดือนจาก record.js
function getRecord(year, quarter, month){
  return getMonthRecord(year, quarter, month);
}

// ฟังก์ชันหาข้อมูลเดือนก่อนของเดือนนั้นๆ
function getPrevMonth(year, quarter, monthIndex){
  if(monthIndex > 0) return getRecord(year, quarter, QUARTERS[quarter][monthIndex-1]);

  // เดือนแรกของไตรมาส → ใช้เดือนสุดท้ายของไตรมาสก่อน
  const quarters = ["Q1","Q2","Q3","Q4"];
  let qIndex = quarters.indexOf(quarter);
  let prevQuarter = qIndex===0 ? "Q4" : quarters[qIndex-1];
  let prevYear = qIndex===0 ? year-1 : year;
  let prevMonth = QUARTERS[prevQuarter][2]; // เดือนสุดท้ายของไตรมาสก่อน
  return getRecord(prevYear, prevQuarter, prevMonth);
}

// คำนวณหน่วย + บาท
function calcMonth(prev, curr, rate){
  const result = {rent:rate.rent};
  for(const key of ['front','back','elec']){
    const before = prev?.[key];
    const after = curr?.[key];
    if(!Number.isSafeInteger(before) || !Number.isSafeInteger(after) ||
       before < 0 || after < before) return null;
    result[key+'Prev'] = before;
    result[key+'Curr'] = after;
    result[key+'Units'] = after-before;
    result[key] = (after-before)*Math.round(rate[key]*100);
  }
  return result;
}

function renderCalc(){
  const year = parseInt(yearSelect.value);
  const quarter = quarterSelect.value;
  if(!year || !quarter) return showError(!year ? yearSelect : quarterSelect, "กรุณาเลือกปีและไตรมาส");

  const months = QUARTERS[quarter];
  let totalRent=0, incomplete=false;
  const history = rateHistory();
  let totalFront=0, totalBack=0, totalElec=0;

  let html = `<div class="receipt"><h2>ใบเสร็จ: ไตรมาส ${quarter} / ปี ${year}</h2>`;
  html += `<p class="hint">เลื่อนตารางแนวนอนเพื่อดูข้อมูลมิเตอร์ทั้งหมด</p><div class="scroll" tabindex="0" role="region" aria-label="ตารางมิเตอร์"><table>
    <tr>
      <th>เดือน</th>
      <th>น้ำหน้า (ปัจจุบัน)</th>
      <th>น้ำหน้า (เดือนก่อน)</th>
      <th>หน่วยน้ำหน้าใช้จริง</th>
      <th>น้ำหลัง (ปัจจุบัน)</th>
      <th>น้ำหลัง (เดือนก่อน)</th>
      <th>หน่วยน้ำหลังใช้จริง</th>
      <th>ไฟ (ปัจจุบัน)</th>
      <th>ไฟ (เดือนก่อน)</th>
      <th>หน่วยไฟใช้จริง</th>
      <th>อัตรา หน้า / หลัง / ไฟ / เช่า</th><th>รวม (บาท)</th>
    </tr>`;

  const money = cents => (cents/100).toLocaleString("en-US");
  months.forEach((m,i)=>{
    const prevMonth = getPrevMonth(year, quarter, i);
    const currMonth = getRecord(year, quarter, m);
    const rate = rateAt(history, year*100 + Object.keys(QUARTERS).indexOf(quarter)*3+i+1);
    const r = calcMonth(prevMonth, currMonth, rate);
    if(!r){
      incomplete = true;
      html += `<tr><th>${m}</th><td colspan="10">ข้อมูลไม่ครบ • ตรวจสอบมิเตอร์เดือนนี้และเดือนก่อนหน้า</td></tr>`;
      return;
    }
    totalRent += Math.round(rate.rent*100);

    totalFront += r.front;
    totalBack  += r.back;
    totalElec  += r.elec;

    html += `<tr>
      <th scope="row">${m}</th>
      <td>${r.frontCurr}</td>
      <td>${r.frontPrev}</td>
      <td>${r.frontUnits}</td>
      <td>${r.backCurr}</td>
      <td>${r.backPrev}</td>
      <td>${r.backUnits}</td>
      <td>${r.elecCurr}</td>
      <td>${r.elecPrev}</td>
      <td>${r.elecUnits}</td>
      <td>${rate.front} / ${rate.back} / ${rate.elec} / ${rate.rent}</td>
      <td>${money(r.front+r.back+r.elec+Math.round(r.rent*100))}</td>
    </tr>`;
  });



  html += `</table></div>`;
  if(incomplete) html += `<h3>ข้อมูลไม่ครบ • ยังสรุปยอดไตรมาสไม่ได้</h3></div>`;
  else {
  html += `<p class="total">รวม น้ำหน้า<strong>${money(totalFront)} บาท</strong></p>`;
  html += `<p class="total">รวม น้ำหลัง<strong>${money(totalBack)} บาท</strong></p>`;
  html += `<p class="total">รวม ไฟ<strong>${money(totalElec)} บาท</strong></p>`;
  html += `<p class="total">ค่าเช่า<strong>${money(totalRent)} บาท</strong></p>`;
  html += `<h3 class="total">รวมทั้งหมด<strong>${money(totalFront + totalBack + totalElec + totalRent)} บาท</strong></h3></div>`;

  }
  const modal = document.getElementById("receiptModal");
  document.getElementById("receiptContent").innerHTML = html;
  modal.showModal();
  modal.querySelector("[tabindex]").focus();
}


function closeReceipt(){
  document.getElementById("receiptModal").close();
}

function goDashboard(){
  location.href="dashboard.html?v=8.3";
}
