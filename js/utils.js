// Tiện ích: tiền, thời gian, tổng doanh thu, CSV
const fmtVND = n => Math.round(n).toLocaleString("vi-VN") + "đ";
// FIX 2026-12-08: ngày phải theo giờ địa phương (quầy làm 02:00-11:00 giờ VN).
// Bản cũ dùng toISOString() (giờ UTC) nên đơn bán buổi sáng bị ghi lùi sang
// ngày hôm trước, doanh thu "hôm nay" và đồng bộ Sheet đều sai ngày.
function fmtDateLocal(d){ const y=d.getFullYear(), m=String(d.getMonth()+1).padStart(2,"0"), day=String(d.getDate()).padStart(2,"0"); return y+"-"+m+"-"+day; }
const todayStr = () => fmtDateLocal(new Date());
const nowTime = () => new Date().toTimeString().slice(0,5);
function minutesBetween(a, b) {
  if (!a || !b) return 0;
  const [ah,am]=a.split(":").map(Number), [bh,bm]=b.split(":").map(Number);
  return Math.max(0,(bh*60+bm)-(ah*60+am));
}
function lateMinutes(inTime) { return minutesBetween(CONFIG.shiftStart, inTime); }
function sumBy(arr, fn) { return arr.reduce((s,x)=>s+fn(x),0); }
function revenueInRange(sales, from, to) {
  return sumBy(sales.filter(s=>s.date>=from && s.date<=to), s=>s.total);
}
function monthRange(d) {
  const y=d.getFullYear(), m=d.getMonth();
  return [fmtDateLocal(new Date(y,m,1)), fmtDateLocal(new Date(y,m+1,0))];
}
function quarterRange(d) {
  const y=d.getFullYear(), q=Math.floor(d.getMonth()/3)*3;
  return [fmtDateLocal(new Date(y,q,1)), fmtDateLocal(new Date(y,q+3,0))];
}
function yearRange(d) { return [d.getFullYear()+"-01-01", d.getFullYear()+"-12-31"]; }
function downloadCSV(filename, headers, rows) {
  const esc = v => `"${String(v??"").replace(/"/g,'""')}"`;
  const csv = "\uFEFF" + [headers, ...rows].map(r=>r.map(esc).join(",")).join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));
  a.download = filename; a.click(); URL.revokeObjectURL(a.href);
}
// --- Cơ sở dữ liệu nhiều năm (dùng xuyên suốt, không mất khi sang năm mới) ---
// Toàn bộ dữ liệu các năm nằm chung trong 1 kho localStorage "thitlon_db_v2".
// Mỗi bản ghi đều có trường date (YYYY-MM-DD) nên lọc theo năm chỉ cần lấy 4 ký tự đầu.
// Đơn cũ (v1, chưa có payment) được tự nâng cấp: payment mặc định "Tiền mặt".
const DB_KEY = "thitlon_db_v2", DB_KEY_OLD = "thitlon_db_v1";
function normalizeDB(db) {
  db = db || {};
  db.version = 2;
  db.sales = (db.sales || []).map(s => ({ payment: "Tiền mặt", ...s }));
  db.pigs = db.pigs || [];
  db.attendance = db.attendance || [];
  return db;
}
function loadDB() {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (raw) return normalizeDB(JSON.parse(raw));
    const old = localStorage.getItem(DB_KEY_OLD);
    if (old) { const db = normalizeDB(JSON.parse(old)); saveDB(db); return db; }
  } catch(e){}
  const db = seedDB(); saveDB(db); return db;
}
function saveDB(db) { localStorage.setItem(DB_KEY, JSON.stringify(normalizeDB(db))); }
function yearsInDB(db) {
  const ys = new Set();
  [...(db.sales||[]), ...(db.pigs||[]), ...(db.attendance||[])].forEach(r => {
    if (r.date && /^\d{4}/.test(r.date)) ys.add(r.date.slice(0,4));
  });
  ys.add(String(new Date().getFullYear()));
  return [...ys].sort();
}
function filterByYear(rows, year) {
  if (!year || year === "all") return rows || [];
  return (rows || []).filter(r => String(r.date||"").slice(0,4) === String(year));
}
function revenueByPayment(sales) {
  const out = { "Tiền mặt": 0, "Chuyển khoản": 0 };
  (sales||[]).forEach(s => { const k = s.payment === "Chuyển khoản" ? "Chuyển khoản" : "Tiền mặt"; out[k] += s.total || 0; });
  return out;
}
function downloadJSON(filename, obj) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 2)], {type:"application/json;charset=utf-8"}));
  a.download = filename; a.click(); URL.revokeObjectURL(a.href);
}
function backupYear(db, year) {
  return { version: 2, exportedAt: new Date().toISOString(), year: String(year),
    sales: filterByYear(db.sales, year), pigs: filterByYear(db.pigs, year),
    attendance: filterByYear(db.attendance, year) };
}
