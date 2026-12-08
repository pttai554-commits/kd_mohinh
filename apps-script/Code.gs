// ============================================================
//  Cầu nối: App Mô Hình Kinh Doanh Thịt Lợn  →  Google Sheet
//  Dán toàn bộ file này vào Apps Script của Sheet, Deploy 1 lần.
//  Hướng dẫn từng bước: HUONG-DAN-DONG-BO-TU-DONG.md
//
//  App gửi POST JSON: {action:"batch", items:[{type, payload}, ...]}
//  hoặc {action:"ping"} để kiểm tra kết nối.
//  type: "sale" | "pig" | "attendance" | "daily"
//  - sale: ghi 1 dòng vào tab "Bán hàng ngày" (chống trùng theo Mã đơn)
//  - daily: ghi / cập nhật 1 dòng theo ngày vào tab "Doanh thu"
//  - pig: ghi 1 dòng vào tab "Nhập lợn"
//  - attendance: ghi 1 dòng vào tab "Chấm công"
// ============================================================

var SHEET_SALES = 'Bán hàng ngày';
var SHEET_DAILY = 'Doanh thu';
var SHEET_PIGS = 'Nhập lợn';
var SHEET_ATT = 'Chấm công';

var HEAD_SALES = ['Mã đơn', 'Ngày', 'Giờ vào', 'Giờ ra', 'Phút ở quầy', 'Điểm bán', 'Sản phẩm', 'Số kg', 'Đơn giá', 'Thành tiền', 'Hình thức thanh toán', 'Người bán'];
var HEAD_DAILY = ['Ngày', 'Số đơn', 'Số kg', 'Doanh thu', 'Tiền mặt', 'Chuyển khoản', 'Tại nhà', 'Tại chợ'];
var HEAD_PIGS = ['Ngày', 'Số con', 'Kg hơi', 'Giá/kg', 'Tiền nhập', 'Thịt dự kiến (70%)'];
var HEAD_ATT = ['Ngày', 'Nhân viên', 'Giờ vào', 'Giờ ra', 'Phút muộn', 'Phạt'];

function doGet() {
  return jsonOut({ ok: true, service: 'thitlon-sync', time: new Date().toISOString() });
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
  } catch (err) {
    return jsonOut({ ok: false, error: 'Sheet đang bận, thử lại sau' });
  }
  try {
    var body = JSON.parse((e.postData && e.postData.contents) || '{}');
    if (body.action === 'ping') {
      return jsonOut({ ok: true, time: new Date().toISOString() });
    }
    var items = [];
    if (body.action === 'batch' && body.items) items = body.items;
    else if (body.type && body.payload) items = [{ type: body.type, payload: body.payload }];
    else return jsonOut({ ok: false, error: 'Thiếu action/items' });

    var counts = { sale: 0, saleSkipped: 0, pig: 0, attendance: 0, daily: 0 };
    items.forEach(function (it) {
      var p = it.payload || {};
      if (it.type === 'sale') { if (appendSale(p)) counts.sale++; else counts.saleSkipped++; }
      else if (it.type === 'pig') { appendPig(p); counts.pig++; }
      else if (it.type === 'attendance') { appendAttendance(p); counts.attendance++; }
      else if (it.type === 'daily') { upsertDaily(p); counts.daily++; }
    });
    return jsonOut({ ok: true, counts: counts, time: new Date().toISOString() });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err && err.message || err) });
  } finally {
    lock.releaseLock();
  }
}

function jsonOut(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function getSheet(name, headers) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, headers.length).setValues([headers]);
    sh.setFrozenRows(1);
  }
  return sh;
}

function minutesBetween(a, b) {
  if (!a || !b) return 0;
  function m(t) { var p = String(t).split(':'); return (+p[0]) * 60 + (+p[1] || 0); }
  return Math.max(0, m(b) - m(a));
}

// Trả false nếu Mã đơn đã có trong Sheet (gửi lại do mất mạng cũng không trùng).
function appendSale(s) {
  var sh = getSheet(SHEET_SALES, HEAD_SALES);
  var last = sh.getLastRow();
  if (last > 1 && s.id) {
    var ids = sh.getRange(2, 1, last - 1, 1).getValues().flat();
    if (ids.indexOf(String(s.id)) !== -1) return false;
  }
  var row = [
    s.id || '', s.date || '', s.inTime || '', s.outTime || '',
    minutesBetween(s.inTime, s.outTime), s.channel || '', s.product || '',
    Number(s.kg || 0), Number(s.price || 0), Number(s.total || 0),
    s.payment || 'Tiền mặt', s.seller || ''
  ];
  sh.appendRow(row);
  return true;
}

// Tổng ngày: có dòng của ngày đó rồi thì ghi đè, chưa có thì thêm mới.
// Nhờ vậy mỗi đơn bán mới trong ngày đều làm tab Doanh thu cập nhật theo.
function upsertDaily(d) {
  var sh = getSheet(SHEET_DAILY, HEAD_DAILY);
  var row = [
    d.date || '', Number(d.orders || 0), Number(d.kg || 0), Number(d.revenue || 0),
    Number(d.cash || 0), Number(d.transfer || 0),
    Number(d.atHome || 0), Number(d.atMarket || 0)
  ];
  var last = sh.getLastRow();
  if (last > 1) {
    var dates = sh.getRange(2, 1, last - 1, 1).getValues().flat().map(String);
    var i = dates.indexOf(String(d.date));
    if (i !== -1) {
      sh.getRange(i + 2, 1, 1, row.length).setValues([row]);
      return;
    }
  }
  sh.appendRow(row);
}

function appendPig(p) {
  var sh = getSheet(SHEET_PIGS, HEAD_PIGS);
  var liveKg = Number(p.liveKg || 0), price = Number(p.price || 0);
  sh.appendRow([p.date || '', Number(p.count || 0), liveKg, price, liveKg * price, Math.round(liveKg * 0.7)]);
}

function appendAttendance(a) {
  var sh = getSheet(SHEET_ATT, HEAD_ATT);
  var late = minutesBetween('02:00', a.inTime);
  var name = a.staffName || a.staffId || '';
  sh.appendRow([a.date || '', name, a.inTime || '', a.outTime || '', late, late * 5000]);
}
