// Logic chính — dashboard realtime, bán hàng, nhập lợn, chấm công, lương, báo cáo
let db = loadDB();
window.__thitlonDB = db; // sync.js đọc db để tính tổng ngày gửi lên Sheet
const $ = id => document.getElementById(id);

// Đồng hồ realtime
setInterval(()=>{ const n=new Date();
  $("clock").textContent = n.toLocaleTimeString("vi-VN");
  $("todayLabel").textContent = n.toLocaleDateString("vi-VN",{weekday:"long",day:"2-digit",month:"2-digit",year:"numeric"});
}, 1000);

// Chuyển tab
$("tabs").addEventListener("click", e=>{
  const b = e.target.closest("button"); if(!b) return;
  document.querySelectorAll(".tabs button").forEach(x=>x.classList.toggle("active",x===b));
  document.querySelectorAll(".panel").forEach(p=>p.classList.toggle("active", p.id==="tab-"+b.dataset.tab));
});

// Đổ select sản phẩm / nhân viên
function fillSelects(){
  $("fProduct").innerHTML = PRODUCTS.map(p=>`<option value="${p.name}">${p.name} — ${fmtVND(p.price)}/kg</option>`).join("");
  $("fPrice").value = PRODUCTS[0].price;
  const sellers = STAFF.filter(s=>["NV03","NV04"].includes(s.id));
  $("fSeller").innerHTML = sellers.map(s=>`<option>${s.name}</option>`).join("");
  $("aStaff").innerHTML = STAFF.map(s=>`<option value="${s.id}">${s.name} — ${s.role}</option>`).join("");
  $("priceTable").querySelector("tbody").innerHTML =
    PRODUCTS.map(p=>`<tr><td>${p.name}</td><td>${fmtVND(p.price)}</td></tr>`).join("");
  $("staffCards").innerHTML = STAFF.map(s=>
    `<div class="staff"><h3>${s.name}</h3><p>${s.role}</p><p>Ca 02:00–11:00 · Lương ${fmtVND(CONFIG.wagePerDay)}/ngày</p></div>`).join("");
}
$("fProduct").addEventListener("change", ()=>{
  const p = PRODUCTS.find(x=>x.name===$("fProduct").value); if(p) $("fPrice").value = p.price; updateQrBox();
});
$("fIn").value = nowTime();

// Thanh toán: chọn Chuyển khoản thì hiện mã VietQR + số tiền của đơn cho khách quét
function updateQrBox(){
  const isTransfer = $("fPayment").value === "Chuyển khoản";
  $("qrBox").hidden = !isTransfer;
  const kg = parseFloat($("fKg").value)||0, price = parseFloat($("fPrice").value)||0;
  $("qrAmount").textContent = fmtVND(kg*price);
}
$("fPayment").addEventListener("change", updateQrBox);
["fKg","fPrice"].forEach(id=>$(id).addEventListener("input", updateQrBox));
document.querySelectorAll("#btnPrintQr,#btnPrintQr2").forEach(b=>b.addEventListener("click", ()=>window.print()));

// Bán hàng
$("btnOutNow").addEventListener("click", ()=>{ $("fOut").value = nowTime(); });
$("saleForm").addEventListener("submit", e=>{
  e.preventDefault();
  const kg = parseFloat($("fKg").value), price = parseFloat($("fPrice").value);
  db.sales.push({ id:"S"+Date.now(), date: todayStr(), inTime:$("fIn").value,
    outTime:$("fOut").value||nowTime(), channel:$("fChannel").value,
    product:$("fProduct").value, kg, price, total: kg*price, seller:$("fSeller").value,
    payment: $("fPayment").value });
  saveDB(db); window.__thitlonDB = db;
  if (window.SheetSync) SheetSync.syncSale(db.sales[db.sales.length-1]);
  $("fIn").value = nowTime(); $("fOut").value=""; render();
});
$("salesTable").addEventListener("click", e=>{
  const id = e.target.dataset && e.target.dataset.del; if(!id) return;
  db.sales = db.sales.filter(s=>s.id!==id); saveDB(db); render();
});

// Nhập lợn — xem trước thịt dự kiến / tiền nhập
function pigPreview(){
  const kg = parseFloat($("pLiveKg").value)||0, price = parseFloat($("pPrice").value)||0;
  $("pMeat").textContent = Math.round(kg*CONFIG.meatYield)+" kg";
  $("pCost").textContent = fmtVND(kg*price);
}
["pLiveKg","pPrice"].forEach(id=>$(id).addEventListener("input", pigPreview));
$("pDate").value = todayStr();
$("pigForm").addEventListener("submit", e=>{
  e.preventDefault();
  db.pigs.push({ date:$("pDate").value, count:parseInt($("pCount").value),
    liveKg:parseFloat($("pLiveKg").value), price:parseFloat($("pPrice").value) });
  saveDB(db); window.__thitlonDB = db;
  if (window.SheetSync) SheetSync.syncPig(db.pigs[db.pigs.length-1]);
  render();
});

// Chấm công
$("aDate").value = todayStr();
$("attForm").addEventListener("submit", e=>{
  e.preventDefault();
  db.attendance.push({ date:$("aDate").value, staffId:$("aStaff").value,
    inTime:$("aIn").value, outTime:$("aOut").value, allowance:0, bonus:0, advance:0 });
  saveDB(db); window.__thitlonDB = db;
  if (window.SheetSync) { const _a = db.attendance[db.attendance.length-1]; const _st = STAFF.find(s=>s.id===_a.staffId); SheetSync.syncAttendance(Object.assign({}, _a, { staffName: _st ? _st.name : _a.staffId })); }
  render();
});

// Tính lương tháng hiện tại cho 1 nhân viên
function payroll(staffId, monthKey){
  const rows = db.attendance.filter(a=>a.staffId===staffId && a.date.startsWith(monthKey));
  const late = sumBy(rows, a=>lateMinutes(a.inTime));
  const pay = rows.length*CONFIG.wagePerDay + sumBy(rows,a=>(a.allowance||0)+(a.bonus||0))
    - late*CONFIG.lateFinePerMinute - sumBy(rows,a=>a.advance||0);
  return { days: rows.length, late, fine: late*CONFIG.lateFinePerMinute, pay };
}

function drawChart(canvas, data){
  const ctx = canvas.getContext("2d"), w = canvas.width = canvas.clientWidth||560, h = canvas.height = 180;
  const max = Math.max(...data.map(d=>d.value), 1), bw = w/(data.length*1.6);
  ctx.clearRect(0,0,w,h);
  data.forEach((d,i)=>{ const bh = (d.value/max)*(h-30), x = 10+i*(w-20)/data.length;
    ctx.fillStyle = "#8f1d22"; ctx.fillRect(x, h-20-bh, bw, bh);
    ctx.fillStyle = "#5c4f43"; ctx.font = "10px sans-serif"; ctx.fillText(d.label, x, h-6); });
}

let selectedYear = String(new Date().getFullYear());
function syncYearSelects(){
  const years = yearsInDB(db);
  if (!years.includes(selectedYear)) selectedYear = years[years.length-1];
  [$("rYearSelect"), $("backupYearSelect")].forEach(sel=>{
    if (!sel) return;
    const cur = sel.id === "rYearSelect" ? selectedYear : sel.value;
    sel.innerHTML = years.map(y=>`<option value="${y}">Năm ${y}</option>`).join("");
    sel.value = years.includes(cur) ? cur : selectedYear;
  });
}
$("rYearSelect").addEventListener("change", ()=>{ selectedYear = $("rYearSelect").value; render(); });

function render(){
  syncYearSelects();
  const now = new Date(), today = todayStr(), mk = today.slice(0,7);
  const tSales = db.sales.filter(s=>s.date===today);
  const [m1,m2] = monthRange(now), [q1,q2] = quarterRange(now), [y1,y2] = yearRange(now);
  const ySales = filterByYear(db.sales, selectedYear);
  $("kpiToday").textContent = fmtVND(sumBy(tSales,s=>s.total));
  $("kpiCustomers").textContent = tSales.length;
  $("kpiKg").textContent = sumBy(tSales,s=>s.kg).toLocaleString("vi-VN")+" kg";
  $("kpiMinutes").textContent = tSales.length ?
    (sumBy(tSales,s=>minutesBetween(s.inTime,s.outTime))/tSales.length).toFixed(1).replace(".",",")+" phút" : "0 phút";
  $("kpiMonth").textContent = fmtVND(revenueInRange(db.sales,m1,m2));
  $("kpiQuarter").textContent = fmtVND(revenueInRange(db.sales,q1,q2));
  $("kpiYear").textContent = fmtVND(revenueInRange(db.sales,y1,y2));
  const payToday = revenueByPayment(tSales);
  $("kpiCash").textContent = fmtVND(payToday["Tiền mặt"]);
  $("kpiTransfer").textContent = fmtVND(payToday["Chuyển khoản"]);
  $("rMonth").textContent = fmtVND(revenueInRange(db.sales,m1,m2));
  $("rQuarter").textContent = fmtVND(revenueInRange(db.sales,q1,q2));
  $("rYear").textContent = fmtVND(sumBy(ySales,s=>s.total));
  const payYear = revenueByPayment(ySales);
  $("rCash").textContent = fmtVND(payYear["Tiền mặt"]);
  $("rTransfer").textContent = fmtVND(payYear["Chuyển khoản"]);
  $("rPigCost").textContent = fmtVND(sumBy(db.pigs.filter(p=>p.date>=m1&&p.date<=m2), p=>p.liveKg*p.price));
  $("rSalary").textContent = fmtVND(sumBy(STAFF, s=>payroll(s.id, mk).pay));

  const top = {}; tSales.forEach(s=>{ top[s.product]=(top[s.product]||0)+s.total; });
  $("topProducts").innerHTML = Object.entries(top).sort((a,b)=>b[1]-a[1]).slice(0,5)
    .map(([k,v])=>`<li><span>${k}</span><strong>${fmtVND(v)}</strong></li>`).join("") || "<li>Chưa có đơn</li>";
  const ch = {}; db.sales.forEach(s=>{ ch[s.channel]=(ch[s.channel]||0)+s.total; });
  $("byChannel").innerHTML = Object.entries(ch).map(([k,v])=>`<li><span>${k}</span><strong>${fmtVND(v)}</strong></li>`).join("");
  const payAll = revenueByPayment(db.sales);
  $("byPayment").innerHTML = Object.entries(payAll).map(([k,v])=>`<li><span>${k}</span><strong>${fmtVND(v)}</strong></li>`).join("");

  const last14 = Array.from({length:14},(_,i)=>{ const d=new Date(now); d.setDate(d.getDate()-(13-i));
    const ds=fmtDateLocal(d);
    return { label:(d.getDate())+"/"+(d.getMonth()+1), value: sumBy(db.sales.filter(s=>s.date===ds),s=>s.total) }; });
  drawChart($("chart14"), last14);

  const months = {}; ySales.forEach(s=>{ const k=s.date.slice(0,7); months[k]=(months[k]||0)+s.total; });
  $("byMonth").innerHTML = Object.entries(months).sort().reverse()
    .map(([k,v])=>`<li><span>Tháng ${k.slice(5)}/${k.slice(0,4)}</span><strong>${fmtVND(v)}</strong></li>`).join("") || "<li>Chưa có đơn trong năm này</li>";
  const quarters = {}; ySales.forEach(s=>{ const q = "Q"+(Math.floor((+s.date.slice(5,7)-1)/3)+1); quarters[q]=(quarters[q]||0)+s.total; });
  $("byQuarter").innerHTML = ["Q1","Q2","Q3","Q4"].map(q=>`<li><span>Quý ${q.slice(1)} / ${selectedYear}</span><strong>${fmtVND(quarters[q]||0)}</strong></li>`).join("");
  const yearsAgg = {}; db.sales.forEach(s=>{ const k=s.date.slice(0,4); yearsAgg[k]=(yearsAgg[k]||0)+s.total; });
  $("byYear").innerHTML = Object.entries(yearsAgg).sort().reverse()
    .map(([k,v])=>`<li><span>Năm ${k}</span><strong>${fmtVND(v)}</strong></li>`).join("");
  $("yearTable").querySelector("tbody").innerHTML = yearsInDB(db).slice().reverse().map(y=>{
    const ys = filterByYear(db.sales, y), yp = revenueByPayment(ys);
    return `<tr><td><strong>${y}</strong></td><td>${ys.length}</td><td>${fmtVND(sumBy(ys,s=>s.total))}</td>`+
    `<td>${fmtVND(yp["Tiền mặt"])}</td><td>${fmtVND(yp["Chuyển khoản"])}</td>`+
    `<td>${filterByYear(db.pigs,y).length}</td><td>${filterByYear(db.attendance,y).length}</td>`+
    `<td><button data-view-year="${y}">Xem báo cáo</button></td></tr>`; }).join("");

  $("salesTable").querySelector("tbody").innerHTML = tSales.map(s=>
    `<tr><td>${s.inTime}</td><td>${s.outTime}</td><td>${minutesBetween(s.inTime,s.outTime)}′</td><td>${s.channel}</td>`+
    `<td>${s.product}</td><td>${s.kg}</td><td>${fmtVND(s.total)}</td>`+
    `<td><span class="badge ${s.payment==="Chuyển khoản"?"transfer":"cash"}">${s.payment||"Tiền mặt"}</span></td><td>${s.seller}</td>`+
    `<td>${window.SheetSync ? (SheetSync.isSynced("sale:"+s.id) ? '<span class="badge sync-ok">✓ Đã lên Sheet</span>' : (SheetSync.pendingCount() ? '<span class="badge sync-wait">⏳ Chờ gửi</span>' : '<span class="badge sync-wait">Chưa kết nối</span>')) : ""}</td>`+
    `<td><button data-del="${s.id}">Xóa</button></td></tr>`).join("");
  $("pigTable").querySelector("tbody").innerHTML = [...db.pigs].sort((a,b)=>b.date.localeCompare(a.date)).map(p=>
    `<tr><td>${p.date}</td><td>${p.count}</td><td>${p.liveKg}</td><td>${fmtVND(p.price)}</td>`+
    `<td>${fmtVND(p.liveKg*p.price)}</td><td>${Math.round(p.liveKg*CONFIG.meatYield)} kg</td></tr>`).join("");
  $("attTable").querySelector("tbody").innerHTML = [...db.attendance].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,30).map(a=>{
    const st = STAFF.find(s=>s.id===a.staffId), late = lateMinutes(a.inTime);
    return `<tr><td>${a.date}</td><td>${st?st.name:a.staffId}</td><td>${a.inTime}</td><td>${a.outTime}</td>`+
    `<td>${(minutesBetween(a.inTime,a.outTime)/60).toFixed(1)}h</td><td>${late}′</td><td>${late?"Đi muộn":"Đúng giờ"}</td></tr>`; }).join("");
  $("payTable").querySelector("tbody").innerHTML = STAFF.map(s=>{ const p = payroll(s.id, mk);
    return `<tr><td>${s.name}</td><td>${p.days}</td><td>${p.late}′</td><td>${fmtVND(p.fine)}</td><td><strong>${fmtVND(p.pay)}</strong></td></tr>`; }).join("");
}

// Xuất CSV (có cột Hình thức thanh toán) + sao lưu / khôi phục theo năm + reset
const SALES_CSV_HEAD = ["Ngày","Giờ vào","Giờ ra","Phút ở quầy","Điểm bán","Sản phẩm","Số kg","Đơn giá","Thành tiền","Hình thức thanh toán","Người bán"];
const saleRow = s=>[s.date,s.inTime,s.outTime,minutesBetween(s.inTime,s.outTime),s.channel,s.product,s.kg,s.price,s.total,s.payment||"Tiền mặt",s.seller];
$("btnCsvSales").addEventListener("click", ()=>downloadCSV("ban-hang-"+selectedYear+".csv", SALES_CSV_HEAD, filterByYear(db.sales, selectedYear).map(saleRow)));
$("btnCsvYear").addEventListener("click", ()=>{ const y=$("backupYearSelect").value; downloadCSV("ban-hang-"+y+".csv", SALES_CSV_HEAD, filterByYear(db.sales, y).map(saleRow)); });
$("btnCsvAtt").addEventListener("click", ()=>downloadCSV("cham-cong.csv",
  ["Ngày","Nhân viên","Giờ vào","Giờ ra","Phút muộn","Phạt"],
  db.attendance.map(a=>{ const st=STAFF.find(s=>s.id===a.staffId), late=lateMinutes(a.inTime);
    return [a.date, st?st.name:a.staffId, a.inTime, a.outTime, late, late*CONFIG.lateFinePerMinute]; })));
$("btnBackupYear").addEventListener("click", ()=>{ const y=$("backupYearSelect").value; downloadJSON("thit-lon-sao-luu-"+y+".json", backupYear(db, y)); });
$("btnBackupAll").addEventListener("click", ()=>downloadJSON("thit-lon-sao-luu-toan-bo.json", { version:2, exportedAt:new Date().toISOString(), year:"all", sales:db.sales, pigs:db.pigs, attendance:db.attendance }));
$("yearTable").addEventListener("click", e=>{
  const y = e.target.dataset && e.target.dataset.viewYear; if(!y) return;
  selectedYear = y; $("rYearSelect").value = y;
  document.querySelector('[data-tab="baocao"]').click(); render();
});
$("restoreFile").addEventListener("change", e=>{
  const f = e.target.files[0]; if(!f) return;
  f.text().then(t=>{
    try {
      const inc = normalizeDB(JSON.parse(t));
      const ids = new Set(db.sales.map(s=>s.id));
      inc.sales.forEach(s=>{ if(!ids.has(s.id)) db.sales.push(s); });
      const pigKey = p=>p.date+"|"+p.count+"|"+p.liveKg+"|"+p.price;
      const pigKeys = new Set(db.pigs.map(pigKey));
      inc.pigs.forEach(p=>{ if(!pigKeys.has(pigKey(p))) db.pigs.push(p); });
      const attKey = a=>a.date+"|"+a.staffId+"|"+a.inTime;
      const attKeys = new Set(db.attendance.map(attKey));
      inc.attendance.forEach(a=>{ if(!attKeys.has(attKey(a))) db.attendance.push(a); });
      saveDB(db); render(); alert("Đã gộp dữ liệu từ file sao lưu xong.");
    } catch(err){ alert("File không đúng định dạng sao lưu JSON của app."); }
    e.target.value = "";
  });
});
$("btnReset").addEventListener("click", ()=>{ if(confirm("Nạp lại dữ liệu mẫu? Dữ liệu hiện tại (mọi năm) sẽ bị xóa. Hãy sao lưu JSON trước nếu cần giữ.")){
  localStorage.removeItem(DB_KEY); localStorage.removeItem(DB_KEY_OLD); db = loadDB(); window.__thitlonDB = db; render(); }});

// --- Đồng bộ Google Sheet: gắn nút ở thẻ Tổng quan ---
(function(){
  var $s = function(id){ return document.getElementById(id); };
  if (!$s("btnSyncSave")) return;
  if (window.SheetSync) SheetSync.updateSyncUI();
  $s("btnSyncSave").addEventListener("click", function(){
    if (!window.SheetSync) return;
    SheetSync.saveConfig({ url: $s("syncUrl").value.trim(), auto: $s("syncAuto").checked, enabled: true });
    alert("Đã lưu. Bấm \"Kiểm tra kết nối\" để chắc chắn URL đúng.");
  });
  $s("syncAuto").addEventListener("change", function(){
    if (window.SheetSync) SheetSync.saveConfig({ auto: $s("syncAuto").checked });
  });
  $s("btnSyncTest").addEventListener("click", function(){
    if (!window.SheetSync) return;
    $s("syncStatus").textContent = "Đang kiểm tra kết nối…";
    SheetSync.testConnection().then(function(r){
      alert(r.ok ? "Kết nối OK — Apps Script đã trả lời. Đơn bán sẽ tự lên Sheet." : "Chưa kết nối được: " + (r.error || "") + "\nKiểm tra lại URL và quyền Deploy (Anyone).");
      render();
    });
  });
  $s("btnSyncNow").addEventListener("click", function(){
    if (!window.SheetSync) return;
    $s("syncStatus").textContent = "Đang gửi các đơn còn chờ lên Sheet…";
    SheetSync.syncAllPending().then(function(r){
      if (r.ok) alert("Đã gửi " + (r.sent||0) + " mục lên Sheet. Còn chờ: " + (r.pending||0) + ".");
      else alert("Chưa gửi được (" + (r.reason || r.error || "") + "). Kiểm tra URL / mạng rồi bấm lại.");
      render();
    });
  });
  $s("btnSyncToday").addEventListener("click", function(){
    if (!window.SheetSync) return;
    // Gửi lại toàn bộ đơn hôm nay + tổng ngày hôm nay (dùng khi Sheet bị thiếu dòng cũ)
    var today = todayStr();
    var day = db.sales.filter(function(s){ return s.date===today; });
    day.forEach(function(s){ SheetSync.syncSale(s); });
    alert("Đã đưa " + day.length + " đơn hôm nay vào hàng đợi đồng bộ. Mở tab Bán hàng ngày trong Sheet để kiểm tra.");
    render();
  });
  // Khi render xong, trạng thái Sheet ở bảng đơn hôm nay cũng được cập nhật
  // (SheetSync.updateSyncUI chạy theo chu kỳ trong sync.js).
})();

fillSelects(); pigPreview(); updateQrBox(); render();
