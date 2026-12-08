// Đồng bộ tự động lên Google Sheet qua Google Apps Script (Web App).
// Nguyên tắc: app KHÔNG ghi thẳng được vào Sheet (file HTML tĩnh, không có
// tài khoản Google). Nó gửi từng đơn bán / nhập lợn / chấm công / tổng ngày
// tới một Apps Script Web App (miễn phí, chạy trong chính Sheet của bạn),
// Apps Script mới là bên ghi dòng vào Sheet. Xem apps-script/Code.gs và
// HUONG-DAN-DONG-BO-TU-DONG.md để dựng cầu nối này 1 lần duy nhất.
//
// Hàng đợi (queue) lưu ở localStorage nên mất mạng / đóng trình duyệt cũng
// không mất đơn: mở app lại là nó tự gửi nốt các đơn còn chờ.
(function () {
  var CFG_KEY = "thitlon_sync_v1";
  var QUEUE_KEY = "thitlon_sync_queue_v1";
  var SYNCED_KEY = "thitlon_synced_ids_v1";
  var flushing = false;
  var retryTimer = null;

  function loadJSON(key, fallback) {
    try { var v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
    catch (e) { return fallback; }
  }
  function saveJSON(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
  }

  function getConfig() {
    var c = loadJSON(CFG_KEY, {});
    return {
      url: (c.url || "").trim(),
      enabled: c.enabled !== false,
      auto: c.auto !== false,
      lastSync: c.lastSync || "",
      lastDaily: c.lastDaily || "",
      lastError: c.lastError || "",
      lastNote: c.lastNote || ""
    };
  }
  function saveConfig(patch) {
    var c = Object.assign(getConfig(), patch || {});
    saveJSON(CFG_KEY, c);
    updateSyncUI();
    return c;
  }
  function loadQueue() { return loadJSON(QUEUE_KEY, []); }
  function saveQueue(q) { saveJSON(QUEUE_KEY, q); updateSyncUI(); }
  function loadSynced() { return loadJSON(SYNCED_KEY, []); }
  function markSynced(keys) {
    var list = loadSynced();
    keys.forEach(function (k) { if (list.indexOf(k) === -1) list.push(k); });
    saveJSON(SYNCED_KEY, list.slice(-1000)); // chỉ giữ 1000 mã gần nhất
  }
  function isSynced(key) { return loadSynced().indexOf(key) !== -1; }

  // Thêm 1 việc vào hàng đợi. Trùng key thì thay bản mới (dùng cho tổng ngày:
  // tổng ngày 2026-12-08 chỉ có 1 bản mới nhất trong hàng đợi).
  function enqueue(type, payload, key) {
    var q = loadQueue();
    var i = q.findIndex(function (x) { return x.key === key; });
    var item = { key: key, type: type, payload: payload, attempts: 0, createdAt: new Date().toISOString() };
    if (i >= 0) q[i] = item; else q.push(item);
    saveQueue(q);
    return q.length;
  }

  function postJSON(url, body) {
    // Content-Type text/plain để tránh preflight CORS; Apps Script trả JSON.
    return fetch(url, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(body),
      redirect: "follow"
    }).then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    });
  }
  function postNoCors(url, body) {
    return fetch(url, {
      method: "POST", mode: "no-cors",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(body), redirect: "follow"
    });
  }

  function scheduleRetry(ms) {
    if (retryTimer) return;
    retryTimer = setTimeout(function () { retryTimer = null; flush(); }, ms || 60000);
  }

  // Gửi tối đa 50 việc đang chờ. Trả về {ok, sent, pending, error?}.
  function flush() {
    var cfg = getConfig();
    if (!cfg.enabled || !cfg.auto) return Promise.resolve({ ok: false, reason: "disabled" });
    if (!cfg.url) { updateSyncUI(); return Promise.resolve({ ok: false, reason: "not-configured" }); }
    var q = loadQueue();
    if (!q.length) { updateSyncUI(); return Promise.resolve({ ok: true, sent: 0, pending: 0 }); }
    if (flushing) return Promise.resolve({ ok: false, reason: "busy" });
    flushing = true;
    var batch = q.slice(0, 50);
    var body = { action: "batch", items: batch.map(function (x) { return { type: x.type, payload: x.payload }; }), sentAt: new Date().toISOString() };
    return postJSON(cfg.url, body).then(function (json) {
      flushing = false;
      if (!json || json.ok === false) throw new Error((json && json.error) || "Apps Script trả lỗi");
      var keys = batch.map(function (x) { return x.key; });
      saveQueue(loadQueue().filter(function (x) { return keys.indexOf(x.key) === -1; }));
      markSynced(keys);
      saveConfig({ lastSync: new Date().toISOString(), lastError: "", lastNote: "" });
      if (loadQueue().length) scheduleRetry(15000); // còn việc thì gửi tiếp
      updateSyncUI();
      return { ok: true, sent: batch.length, pending: loadQueue().length };
    }).catch(function (err) {
      // Fallback: nhiều trình duyệt chặn đọc phản hồi từ Apps Script (redirect
      // cross-origin) dù dữ liệu đã tới nơi. Thử gửi kiểu no-cors (không đọc
      // được phản hồi) và coi là "đã gửi, chưa xác nhận" thay vì kẹt mãi.
      return postNoCors(cfg.url, body).then(function () {
        flushing = false;
        var keys = batch.map(function (x) { return x.key; });
        saveQueue(loadQueue().filter(function (x) { return keys.indexOf(x.key) === -1; }));
        markSynced(keys);
        saveConfig({ lastSync: new Date().toISOString(), lastError: "", lastNote: "Đã gửi (chưa xác nhận phản hồi — kiểm tra Sheet). Nếu Sheet không có dòng mới, bấm Đồng bộ ngay để gửi lại." });
        updateSyncUI();
        return { ok: true, sent: batch.length, pending: loadQueue().length, unconfirmed: true };
      }).catch(function () {
        flushing = false;
        var q2 = loadQueue();
        batch.forEach(function (b) {
          var it = q2.find(function (x) { return x.key === b.key; });
          if (it) it.attempts = (it.attempts || 0) + 1;
        });
        saveQueue(q2);
        saveConfig({ lastError: (err && err.message) || "Không kết nối được Apps Script", lastNote: "" });
        scheduleRetry(60000);
        updateSyncUI();
        return { ok: false, error: (err && err.message) || "fetch failed", pending: q2.length };
      });
    });
  }

  function testConnection() {
    var cfg = getConfig();
    if (!cfg.url) return Promise.resolve({ ok: false, error: "Chưa nhập URL Web App" });
    return postJSON(cfg.url, { action: "ping", sentAt: new Date().toISOString() })
      .then(function (json) {
        if (json && json.ok) { saveConfig({ lastError: "", lastNote: "Kết nối OK — Apps Script đã trả lời." }); return { ok: true }; }
        throw new Error((json && json.error) || "Apps Script trả lỗi");
      })
      .catch(function (err) {
        saveConfig({ lastError: (err && err.message) || "Không kết nối được", lastNote: "" });
        return { ok: false, error: (err && err.message) || "fetch failed" };
      });
  }

  function fmtTime(iso) {
    if (!iso) return "—";
    try { return new Date(iso).toLocaleString("vi-VN"); } catch (e) { return iso; }
  }

  function updateSyncUI() {
    var cfg = getConfig();
    var q = loadQueue();
    var el = function (id) { return document.getElementById(id); };
    var dot = el("syncDot"), st = el("syncStatus"), pend = el("syncPending"),
        last = el("syncLast"), errEl = el("syncError"), urlInput = el("syncUrl"),
        autoBox = el("syncAuto");
    if (urlInput && document.activeElement !== urlInput) urlInput.value = cfg.url;
    if (autoBox) autoBox.checked = cfg.auto;
    if (!dot || !st) return; // trang chưa có thẻ đồng bộ thì thôi
    if (!cfg.url) {
      dot.className = "sync-dot warn"; st.textContent = "Chưa kết nối Sheet — nhập URL Web App ở dưới rồi bấm Lưu.";
    } else if (cfg.lastError) {
      dot.className = "sync-dot err"; st.textContent = "Lỗi đồng bộ: " + cfg.lastError + ". Các đơn đang chờ sẽ tự gửi lại.";
    } else if (q.length) {
      dot.className = "sync-dot warn"; st.textContent = "Đang chờ đồng bộ " + q.length + " mục…";
    } else {
      dot.className = "sync-dot ok"; st.textContent = "Đã đồng bộ lên Sheet." + (cfg.lastNote ? " " + cfg.lastNote : "");
    }
    if (pend) pend.textContent = String(q.length);
    if (last) last.textContent = fmtTime(cfg.lastSync);
    if (errEl) errEl.textContent = cfg.lastError || cfg.lastNote || "";
  }

  // API dùng trong app.js — mỗi lần ghi đơn là tự enqueue + tự gửi ngay.
  window.SheetSync = {
    getConfig: getConfig, saveConfig: saveConfig, flush: flush,
    testConnection: testConnection, updateSyncUI: updateSyncUI, isSynced: isSynced,
    pendingCount: function () { return loadQueue().length; },
    syncSale: function (sale) {
      if (!getConfig().enabled) return;
      enqueue("sale", sale, "sale:" + sale.id);
      enqueueDailyFor(sale.date);
      flush();
    },
    syncPig: function (pig) {
      if (!getConfig().enabled) return;
      enqueue("pig", pig, "pig:" + pig.date + "|" + pig.count + "|" + pig.liveKg + "|" + pig.price);
      flush();
    },
    syncAttendance: function (att) {
      if (!getConfig().enabled) return;
      enqueue("attendance", att, "att:" + att.date + "|" + att.staffId + "|" + att.inTime);
      flush();
    },
    // Tổng ngày: app.js tính sẵn summary rồi đưa vào đây (upsert theo ngày).
    syncDaily: function (dateStr, summary) {
      if (!getConfig().enabled || !dateStr || !summary) return;
      enqueue("daily", Object.assign({ date: dateStr }, summary), "daily:" + dateStr);
      saveConfig({ lastDaily: dateStr });
      flush();
    },
    // Gửi lại toàn bộ đơn chưa đồng bộ + tổng hôm nay (nút Đồng bộ ngay).
    syncAllPending: function () { return flush(); }
  };

  // Tổng ngày của 1 ngày: cần đọc db của app (window.__thitlonDB, app.js gán).
  // Nếu app chưa gán thì bỏ qua — app.js sẽ tự gọi syncDaily sau mỗi đơn.
  function enqueueDailyFor(dateStr) {
    try {
      var db = window.__thitlonDB;
      if (!db || !db.sales) return;
      var day = db.sales.filter(function (s) { return s.date === dateStr; });
      var sum = function (arr, fn) { return arr.reduce(function (a, x) { return a + fn(x); }, 0); };
      var cash = sum(day.filter(function (s) { return s.payment !== "Chuyển khoản"; }), function (s) { return s.total || 0; });
      var transfer = sum(day.filter(function (s) { return s.payment === "Chuyển khoản"; }), function (s) { return s.total || 0; });
      window.SheetSync.syncDaily(dateStr, {
        orders: day.length,
        kg: Math.round(sum(day, function (s) { return s.kg || 0; }) * 10) / 10,
        revenue: sum(day, function (s) { return s.total || 0; }),
        cash: cash, transfer: transfer,
        atHome: sum(day.filter(function (s) { return s.channel === "Tại nhà"; }), function (s) { return s.total || 0; }),
        atMarket: sum(day.filter(function (s) { return s.channel === "Tại chợ"; }), function (s) { return s.total || 0; })
      });
    } catch (e) {}
  }

  // Tự động: mở app là gửi nốt hàng đợi, mỗi 60 giây quét 1 lần,
  // trở lại tab / có mạng lại là gửi ngay.
  document.addEventListener("visibilitychange", function () { if (!document.hidden) flush(); });
  window.addEventListener("online", function () { flush(); });
  setInterval(function () { flush(); }, 60000);
  setTimeout(function () { updateSyncUI(); flush(); }, 1200);
})();
