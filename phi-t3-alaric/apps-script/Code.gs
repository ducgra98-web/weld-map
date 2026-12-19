/**
 * PHẦN MỀM PHÍ T3 ALARIC – MÁY CHỦ GOOGLE APPS SCRIPT (v3.1)
 * Dữ liệu nằm trong chính file Google Sheets chứa đoạn mã này.
 * Cài đặt: xem "Hướng dẫn cài đặt" trong phần mềm.
 *   1. Dán Client ID (OAuth, loại Web application) vào dòng CLIENT_ID bên dưới.
 *   2. Chạy hàm caiDat một lần (chọn caiDat → Run), cho phép quyền.
 *   3. Deploy → New deployment → Web app; Execute as: Me; Who has access: Anyone.
 */
const CLIENT_ID = 'DAN_CLIENT_ID_VAO_DAY.apps.googleusercontent.com';
const APP_VERSION = '3.1';
const SO_BAN_SAO_LUU_GIU_LAI = 30;          // giữ 30 bản sao lưu mới nhất
const GIO_SAO_LUU_HANG_NGAY = 1;            // 1 giờ sáng
const TEN_THU_MUC_SAO_LUU = 'Sao lưu phí T3 Alaric';
const TEN_THU_MUC_MAU_WORD = 'Mẫu Word phí T3 Alaric';

const SH = { CAN: 'CAN_HO', CD: 'CAI_DAT', ND: 'NGUOI_DUNG', NK: 'NHAT_KY', SL: 'SAO_LUU', MW: 'MAU_WORD', TB: 'THONG_BAO', CS: 'CHI_SO' };
const CS_HDR = ['Kỳ', 'Căn hộ', 'Chỉ số điện nước (JSON)', 'Nguồn file', 'Người nạp', 'Thời gian'];
const MW_HDR = ['Mã mẫu', 'Tên mẫu', 'Loại', 'Phiên bản', 'Tên file gốc', 'File ID (Drive)', 'Kích thước (byte)', 'Các trường trong mẫu', 'Người tải lên', 'Thời gian', 'Đang dùng (Có/Không)', 'Tiền tố tên file'];
const TB_HDR = ['Thời gian', 'Email', 'Họ tên', 'Căn hộ', 'Kỳ', 'Mã mẫu', 'Phiên bản mẫu', 'Tên file', 'Tổng tiền', 'Dữ liệu đã điền (JSON)', 'Mã thời gian', 'Mã lần tạo'];
const CAN_COLS = ['id', 'code', 'name', 'area', 'key', 'bg', 'ut', 'note', 'mienTu', 'mienDen', 'stt', 'inp', 'version', 'updatedAt', 'updatedBy', 'rev', 'deleted'];
const CAN_HDR = ['ID', 'Căn hộ', 'Họ tên chủ hộ', 'Diện tích (m²)', 'Ngày nhận chìa khóa', 'Ngày bàn giao', 'Ủy thác', 'Ghi chú', 'Miễn PQL từ', 'Miễn PQL đến', 'STT', 'Điện, nước, internet, rác theo kỳ (JSON)', 'Phiên bản', 'Sửa lúc', 'Người sửa', 'Rev', 'Đã xóa'];
const NK_HDR = ['Thời gian', 'Email', 'Họ tên', 'Căn hộ', 'Nội dung', 'Trước', 'Sau', 'Lý do', 'Nguồn', 'Mã thời gian'];
const ND_HDR = ['Email', 'Họ tên', 'Quyền (admin / editor / viewer)', 'Hoạt động (Có / Không)', 'Ghi chú'];
const SL_HDR = ['Thời gian', 'Tên file', 'File ID', 'Người tạo', 'Ghi chú'];
const CD_KEYS = [['price', 'Đơn giá PQL (đ/m²/tháng)'], ['exempt', 'Áp dụng miễn PQL (Có/Không)'], ['periods', 'Các kỳ tính (JSON)'], ['warn', 'Ngưỡng cảnh báo (JSON)'], ['version', 'Phiên bản thiết lập'], ['tb', 'Thông tin chung trên thông báo Word (JSON)']];
const DATE_FIELDS = { key: 1, bg: 1, mienTu: 1, mienDen: 1 };
const ROLES = { viewer: 1, editor: 2, admin: 3 };
const ROLE_LABEL = { viewer: 'Chỉ xem', editor: 'Nhập liệu', admin: 'Quản trị' };

/* ================= tiện ích ================= */
function ss_() {
  const id = PropertiesService.getScriptProperties().getProperty('SS_ID');
  return id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
}
function sh_(name) { const s = ss_().getSheetByName(name); if (!s) throw err_('SETUP', 'Chưa có sheet ' + name + '. Hãy chạy hàm caiDat trong Apps Script.'); return s; }
function err_(code, msg) { const e = new Error(msg); e.code = code; return e; }
function props_() { return PropertiesService.getScriptProperties(); }
function num_(k, d) { const v = props_().getProperty(k); return v == null ? d : +v; }
function nextRev_() { const r = num_('REV', 0) + 1; props_().setProperty('REV', String(r)); return r; }
function tz_() { return Session.getScriptTimeZone() || 'Asia/Ho_Chi_Minh'; }
function nowText_() { return Utilities.formatDate(new Date(), tz_(), 'dd/MM/yyyy HH:mm:ss'); }
function nowIso_() { return Utilities.formatDate(new Date(), tz_(), "yyyy-MM-dd'T'HH:mm:ss"); }
function pad_(n) { return (n < 10 ? '0' : '') + n; }
/* ngày: sheet giữ dạng chữ dd/mm/yyyy; gửi về phần mềm dạng yyyy-mm-dd */
function toIso_(v) {
  if (v == null || v === '') return null;
  if (Object.prototype.toString.call(v) === '[object Date]') return Utilities.formatDate(v, tz_(), 'yyyy-MM-dd');
  const s = String(v).trim(); let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s); if (m) return s;
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s); if (m) return m[3] + '-' + pad_(+m[2]) + '-' + pad_(+m[1]);
  return null;
}
function toVn_(iso) { if (!iso) return ''; const p = String(iso).split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : String(iso); }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function fmtVal_(f, v) {
  if (v == null || v === '') return '';
  if (DATE_FIELDS[f]) return toVn_(v);
  if (f === 'ut') return v ? 'Ủy thác' : 'Không';
  return String(v);
}

/* ================= cài đặt lần đầu ================= */
function caiDat() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  props_().setProperty('SS_ID', ss.getId());
  const mk = (name, hdr, textCols) => {
    let s = ss.getSheetByName(name);
    if (!s) s = ss.insertSheet(name);
    if (s.getLastRow() === 0) { s.getRange(1, 1, 1, hdr.length).setValues([hdr]); s.setFrozenRows(1); }
    if (textCols) textCols.forEach(c => s.getRange(1, c, Math.max(s.getMaxRows(), 1000), 1).setNumberFormat('@'));
    return s;
  };
  mk(SH.CAN, CAN_HDR, [1, 2, 3, 5, 6, 8, 9, 10, 11, 12, 15]);
  const cd = mk(SH.CD, ['Khóa', 'Giá trị', 'Ý nghĩa'], [2]);
  if (cd.getLastRow() < 2) {
    const def = defaultSettings_();
    cd.getRange(2, 1, CD_KEYS.length, 3).setValues(CD_KEYS.map(([k, l]) => [k, k === 'version' ? '1' : settingCell_(k, def[k]), l]));
  }
  const nd = mk(SH.ND, ND_HDR, [1]);
  const me = Session.getEffectiveUser().getEmail();
  if (nd.getLastRow() < 2 && me) nd.appendRow([me, 'Quản trị viên', 'admin', 'Có', 'Người cài đặt']);
  mk(SH.NK, NK_HDR, [1, 2, 4, 6, 7]);
  mk(SH.SL, SL_HDR, [1, 3]);
  mk(SH.MW, MW_HDR, [1, 2, 3, 5, 6, 8, 10, 12]);
  mk(SH.TB, TB_HDR, [1, 4, 5, 6, 8, 10, 11, 12]);
  mk(SH.CS, CS_HDR, [1, 2, 3, 4, 5, 6]);
  // xóa sheet trống mặc định nếu có
  ['Sheet1', 'Trang tính1'].forEach(n => { const s = ss.getSheetByName(n); if (s && s.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(s); });
  if (props_().getProperty('REV') == null) props_().setProperty('REV', '0');
  if (props_().getProperty('EPOCH') == null) props_().setProperty('EPOCH', '1');
  // sao lưu hằng ngày
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'saoLuuHangNgay').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('saoLuuHangNgay').timeBased().everyDays(1).atHour(GIO_SAO_LUU_HANG_NGAY).create();
  const msg = 'Đã cài đặt. Quản trị viên: ' + me + '. Sao lưu tự động mỗi ngày lúc ' + GIO_SAO_LUU_HANG_NGAY + ' giờ.' + (CLIENT_ID.indexOf('DAN_CLIENT_ID') === 0 ? ' CHÚ Ý: chưa dán CLIENT_ID ở dòng đầu mã.' : '');
  Logger.log(msg); return msg;
}
function defaultSettings_() {
  return { price: 22000, exempt: false, periods: [{ y: 2026, m: 8, util: false }, { y: 2026, m: 9, util: false }, { y: 2026, m: 10, util: true }, { y: 2026, m: 11, util: true }, { y: 2026, m: 12, util: true }], warn: { pct: 100, min: 100000 }, tb: {} };
}
function settingCell_(k, v) { if (k === 'exempt') return v ? 'Có' : 'Không'; if (k === 'price') return String(v); return JSON.stringify(v); }

/* ================= xác thực ================= */
function auth_(token, minRole) {
  if (!token) throw err_('AUTH', 'Chưa đăng nhập.');
  if (CLIENT_ID.indexOf('DAN_CLIENT_ID') === 0) throw err_('SETUP', 'Máy chủ chưa có CLIENT_ID. Quản trị viên cần dán Client ID vào dòng đầu mã Apps Script rồi triển khai lại.');
  const cache = CacheService.getScriptCache();
  const ck = 'tk_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, token)).slice(0, 40);
  let info = null; const c = cache.get(ck);
  if (c) info = JSON.parse(c);
  else {
    const res = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(token), { muteHttpExceptions: true });
    if (res.getResponseCode() !== 200) throw err_('AUTH', 'Phiên đăng nhập hết hạn, hãy đăng nhập lại.');
    info = JSON.parse(res.getContentText());
    if (info.aud !== CLIENT_ID) throw err_('AUTH', 'Mã đăng nhập không dành cho phần mềm này.');
    if (String(info.email_verified) !== 'true') throw err_('AUTH', 'Email Google chưa được xác minh.');
    const left = +info.exp - Math.floor(Date.now() / 1000);
    if (left <= 0) throw err_('AUTH', 'Phiên đăng nhập hết hạn, hãy đăng nhập lại.');
    cache.put(ck, JSON.stringify({ email: info.email, name: info.name || '', exp: +info.exp }), Math.min(600, left));
  }
  if (+info.exp <= Math.floor(Date.now() / 1000)) throw err_('AUTH', 'Phiên đăng nhập hết hạn, hãy đăng nhập lại.');
  const email = String(info.email).toLowerCase();
  const u = users_().find(x => x.email === email && x.active);
  if (!u) throw err_('NOUSER', 'Tài khoản ' + email + ' chưa được cấp quyền dùng phần mềm. Hãy nhờ quản trị viên thêm vào danh sách người dùng.');
  if (minRole && ROLES[u.role] < ROLES[minRole]) throw err_('ROLE', 'Tài khoản ' + email + ' (' + ROLE_LABEL[u.role] + ') không được làm thao tác này.');
  return { email, name: u.name || info.name || email, role: u.role };
}
function users_() {
  const s = sh_(SH.ND); const n = s.getLastRow(); if (n < 2) return [];
  return s.getRange(2, 1, n - 1, 5).getValues().filter(r => r[0]).map(r => ({
    email: String(r[0]).trim().toLowerCase(), name: String(r[1] || '').trim(),
    role: ROLES[String(r[2]).trim().toLowerCase()] ? String(r[2]).trim().toLowerCase() : 'viewer',
    active: !/^(khong|không|no|0|false)$/i.test(String(r[3]).trim()), note: String(r[4] || '')
  }));
}

/* ================= đọc / ghi căn hộ ================= */
function readUnits_() {
  const s = sh_(SH.CAN); const n = s.getLastRow(); if (n < 2) return [];
  return s.getRange(2, 1, n - 1, CAN_COLS.length).getValues().map((r, i) => rowToUnit_(r, i + 2)).filter(u => u.id);
}
function rowToUnit_(r, row) {
  const u = { _row: row };
  CAN_COLS.forEach((c, i) => u[c] = r[i]);
  u.id = String(u.id || ''); u.code = String(u.code || ''); u.name = String(u.name || '');
  u.area = +u.area || 0; u.ut = u.ut === true || /^(1|có|co|true|ủy thác|uy thac|x)$/i.test(String(u.ut).trim());
  u.note = String(u.note || ''); u.stt = String(u.stt || '');
  for (const f in DATE_FIELDS) u[f] = toIso_(u[f]);
  try { u.inp = u.inp ? JSON.parse(u.inp) : {}; } catch (e) { u.inp = {}; }
  u.version = +u.version || 1; u.rev = +u.rev || 0; u.deleted = u.deleted === true || String(u.deleted) === '1';
  u.updatedAt = String(u.updatedAt || ''); u.updatedBy = String(u.updatedBy || '');
  return u;
}
function unitToRow_(u) {
  return CAN_COLS.map(c => {
    const v = u[c];
    if (DATE_FIELDS[c]) return toVn_(v);
    if (c === 'inp') return JSON.stringify(v || {});
    if (c === 'ut') return v ? 'Ủy thác' : '';
    if (c === 'deleted') return v ? '1' : '';
    if (c === 'area' || c === 'version' || c === 'rev') return +v || 0;
    return v == null ? '' : String(v);
  });
}
function unitSummary_(u) {
  return [u.code, u.name || '(không tên)', (u.area || 0) + ' m²', 'Nhận CK: ' + (toVn_(u.key) || 'chưa'), 'BG: ' + (toVn_(u.bg) || 'chưa'), u.ut ? 'Ủy thác' : 'Không ủy thác', u.note ? 'Ghi chú: ' + u.note : ''].filter(Boolean).join(' | ') + ' | Điện nước: ' + JSON.stringify(u.inp || {});
}
function publicUnit_(u) { const o = {}; CAN_COLS.forEach(c => o[c] = u[c]); return o; }
function readSettings_() {
  const s = sh_(SH.CD); const n = s.getLastRow(); const def = defaultSettings_(); const out = Object.assign({}, def); let version = 1;
  if (n >= 2) s.getRange(2, 1, n - 1, 2).getValues().forEach(([k, v]) => {
    k = String(k);
    if (k === 'version') version = +v || 1;
    else if (k === 'price') out.price = +String(v).replace(/[^\d.]/g, '') || def.price;
    else if (k === 'exempt') out.exempt = /^(có|co|true|1)$/i.test(String(v).trim());
    else if (k === 'periods' || k === 'warn' || k === 'tb') { try { out[k] = JSON.parse(v); } catch (e) { } }
  });
  return { settings: out, version };
}
function writeSettings_(st, version) {
  const s = sh_(SH.CD);
  s.getRange(2, 1, CD_KEYS.length, 3).setValues(CD_KEYS.map(([k, l]) => [k, k === 'version' ? String(version) : settingCell_(k, st[k]), l]));
  props_().setProperty('SETTINGS_REV', String(nextRev_()));
}
function log_(rows) { if (!rows.length) return; const s = sh_(SH.NK); s.getRange(s.getLastRow() + 1, 1, rows.length, NK_HDR.length).setValues(rows); }
function logRow_(user, code, field, before, after, reason, source) { return [nowText_(), user.email, user.name, code || '', field || '', before == null ? '' : String(before), after == null ? '' : String(after), reason || '', source || '', nowIso_()]; }

/* ================= cổng web ================= */
function doGet() { return json_({ ok: true, app: 'alaric-t3-phi', version: APP_VERSION, note: 'Máy chủ phần mềm phí T3 Alaric đang chạy.' }); }
function doPost(e) {
  let req = {};
  try { req = JSON.parse(e.postData.contents || '{}'); } catch (x) { return json_({ ok: false, code: 'BAD', error: 'Yêu cầu không hợp lệ.' }); }
  try {
    const fn = ACTIONS[req.action];
    if (!fn) throw err_('BAD', 'Không có thao tác ' + req.action);
    const out = fn(req) || {}; out.ok = true; return json_(out);
  } catch (x) { return json_({ ok: false, code: x.code || 'ERR', error: x.message || String(x) }); }
}
function withLock_(f) { const l = LockService.getScriptLock(); l.waitLock(30000); try { return f(); } finally { l.releaseLock(); } }

const ACTIONS = {
  ping: () => ({ app: 'alaric-t3-phi', version: APP_VERSION, clientId: CLIENT_ID.indexOf('DAN_CLIENT_ID') === 0 ? '' : CLIENT_ID }),
  me: req => ({ user: auth_(req.token) }),
  load: req => {
    const user = auth_(req.token); const st = readSettings_();
    return { user, settings: st.settings, settingsVersion: st.version, units: readUnits_().filter(u => !u.deleted).map(publicUnit_), rev: num_('REV', 0), epoch: num_('EPOCH', 1), serverTime: nowIso_() };
  },
  sync: req => {
    const user = auth_(req.token); const epoch = num_('EPOCH', 1);
    if (+req.epoch !== epoch) return { reload: true, epoch };
    const since = +req.rev || 0; const rev = num_('REV', 0);
    const out = { user, rev, epoch, units: rev > since ? readUnits_().filter(u => u.rev > since).map(publicUnit_) : [], presence: presence_() };
    if (num_('SETTINGS_REV', 0) > since) { const st = readSettings_(); out.settings = st.settings; out.settingsVersion = st.version; }
    return out;
  },
  touch: req => {
    const user = auth_(req.token);
    return withLock_(() => {
      const p = presence_(); const now = Date.now();
      if (req.on) p[req.id] = Object.assign({}, p[req.id] || {}, { [user.email]: { name: user.name, t: now } });
      else if (p[req.id]) { delete p[req.id][user.email]; if (!Object.keys(p[req.id]).length) delete p[req.id]; }
      CacheService.getScriptCache().put('presence', JSON.stringify(p), 600);
      const others = Object.entries(p[req.id] || {}).filter(([em]) => em !== user.email).map(([em, x]) => ({ email: em, name: x.name, t: x.t }));
      return { others };
    });
  },
  saveUnits: req => {
    const user = auth_(req.token, 'editor');
    const reason = String(req.reason || '').trim(); if (!reason) throw err_('BAD', 'Cần nhập lý do thay đổi.');
    return withLock_(() => {
      const s = sh_(SH.CAN); const units = readUnits_(); const byId = {}, byCode = {};
      units.forEach(u => { byId[u.id] = u; if (!u.deleted) byCode[u.code] = u; });
      const saved = [], conflicts = [], logs = [], dirty = [];
      for (const ed of (req.edits || [])) {
        const ch = ed.changes || [];
        const create = ch.find(c => c.f === '_create'), del = ch.find(c => c.f === '_delete');
        if (create) {
          const nu = create.v || {}; const code = String(nu.code || '').trim();
          if (!code) { conflicts.push({ id: ed.id, code: '', msg: 'Thiếu mã căn.' }); continue; }
          if (byCode[code]) { conflicts.push({ id: ed.id, code, msg: 'Mã căn ' + code + ' đã có.', unit: publicUnit_(byCode[code]) }); continue; }
          const u = { id: ed.id || code, code, name: nu.name || '', area: +nu.area || 0, key: toIso_(nu.key), bg: toIso_(nu.bg), ut: !!nu.ut, note: nu.note || '', mienTu: toIso_(nu.mienTu), mienDen: toIso_(nu.mienDen), stt: '', inp: nu.inp || {}, version: 1, updatedAt: nowText_(), updatedBy: user.email, rev: nextRev_(), deleted: false };
          if (byId[u.id]) u.id = u.id + '#' + Date.now();
          u._row = null; units.push(u); byId[u.id] = u; byCode[code] = u; dirty.push(u); saved.push(publicUnit_(u));
          logs.push(logRow_(user, code, 'Thêm căn', '', code + (u.area ? ', ' + u.area + ' m²' : ''), reason, req.source));
          continue;
        }
        const u = byId[ed.id];
        if (!u || u.deleted) { conflicts.push({ id: ed.id, code: ed.code || '', msg: 'Căn không còn trong dữ liệu (có thể đã bị xóa).' }); continue; }
        if (+ed.baseVersion !== u.version) { conflicts.push({ id: u.id, code: u.code, msg: 'Căn ' + u.code + ' vừa được ' + (u.updatedBy || 'người khác') + ' sửa lúc ' + u.updatedAt + '. Thay đổi của bạn chưa được lưu để không ghi đè.', by: u.updatedBy, at: u.updatedAt, unit: publicUnit_(u) }); continue; }
        if (del) {
          if (ROLES[user.role] < ROLES.admin) { conflicts.push({ id: u.id, code: u.code, msg: 'Chỉ quản trị viên được xóa căn.' }); continue; }
          u.deleted = true; logs.push(logRow_(user, u.code, 'Xóa căn', unitSummary_(u), '(đã xóa)', reason, req.source));
        } else {
          for (const c of ch) {
            if (c.f === 'inp') {
              u.inp = u.inp || {}; u.inp[c.pk] = u.inp[c.pk] || { nuoc: 0, dien: 0, internet: 0, rac: 0 };
              const b = +u.inp[c.pk][c.k] || 0; const a = +c.v || 0; if (b === a) continue;
              u.inp[c.pk][c.k] = a; logs.push(logRow_(user, u.code, c.label || (c.k + ' ' + c.pk), b, a, reason, req.source));
            } else if (['name', 'area', 'key', 'bg', 'ut', 'note', 'mienTu', 'mienDen'].indexOf(c.f) >= 0) {
              let a = c.v; if (DATE_FIELDS[c.f]) a = toIso_(a); else if (c.f === 'area') a = +a || 0; else if (c.f === 'ut') a = !!a; else a = a == null ? '' : String(a);
              const b = u[c.f]; if ((b == null ? '' : b) === (a == null ? '' : a)) continue;
              u[c.f] = a; logs.push(logRow_(user, u.code, c.label || c.f, fmtVal_(c.f, b), fmtVal_(c.f, a), reason, req.source));
            }
          }
        }
        u.version += 1; u.updatedAt = nowText_(); u.updatedBy = user.email; u.rev = nextRev_();
        dirty.push(u); saved.push(publicUnit_(u));
      }
      for (const u of dirty) {
        if (u._row) s.getRange(u._row, 1, 1, CAN_COLS.length).setValues([unitToRow_(u)]);
        else { const r = s.getLastRow() + 1; s.getRange(r, 1, 1, CAN_COLS.length).setValues([unitToRow_(u)]); u._row = r; }
      }
      log_(logs);
      return { saved, conflicts, rev: num_('REV', 0) };
    });
  },
  saveSettings: req => {
    const user = auth_(req.token, 'admin');
    const reason = String(req.reason || '').trim(); if (!reason) throw err_('BAD', 'Cần nhập lý do thay đổi.');
    return withLock_(() => {
      const cur = readSettings_();
      if (+req.baseVersion !== cur.version) throw err_('CONFLICT', 'Thiết lập vừa được người khác đổi. Hãy tải lại rồi làm lại.');
      const st = req.settings || {}; const ver = cur.version + 1;
      writeSettings_({ price: +st.price || cur.settings.price, exempt: !!st.exempt, periods: st.periods || cur.settings.periods, warn: st.warn || cur.settings.warn, tb: st.tb || cur.settings.tb || {} }, ver);
      log_([logRow_(user, '', req.label || 'Thiết lập', req.before, req.after, reason, 'Thiết lập')]);
      const n = readSettings_(); return { settings: n.settings, settingsVersion: n.version, rev: num_('REV', 0) };
    });
  },
  importAll: req => {
    const user = auth_(req.token, 'admin');
    const reason = String(req.reason || '').trim(); if (!reason) throw err_('BAD', 'Cần nhập lý do.');
    const list = req.units || []; if (!list.length) throw err_('BAD', 'Không có căn nào để nạp.');
    return withLock_(() => {
      const had = readUnits_().filter(u => !u.deleted).length;
      let backup = null; if (had) backup = makeBackup_('Trước khi nạp file ' + (req.source || ''), user.email);
      const s = sh_(SH.CAN); const n = s.getLastRow(); if (n > 1) s.getRange(2, 1, n - 1, CAN_COLS.length).clearContent();
      const rev = nextRev_(); const t = nowText_();
      const rows = list.map(x => unitToRow_({ id: x.id || x.code, code: x.code, name: x.name || '', area: +x.area || 0, key: toIso_(x.key), bg: toIso_(x.bg), ut: !!x.ut, note: x.note || '', mienTu: toIso_(x.mienTu), mienDen: toIso_(x.mienDen), stt: x.stt || '', inp: x.inp || {}, version: 1, updatedAt: t, updatedBy: user.email, rev, deleted: false }));
      s.getRange(2, 1, rows.length, CAN_COLS.length).setValues(rows);
      if (req.settings) { const cur = readSettings_(); writeSettings_(Object.assign({}, cur.settings, req.settings), cur.version + 1); }
      props_().setProperty('EPOCH', String(num_('EPOCH', 1) + 1));
      log_([logRow_(user, '', 'Nạp toàn bộ dữ liệu', had ? had + ' căn' : '', list.length + ' căn', reason, req.source || '')]);
      return { count: rows.length, backup, epoch: num_('EPOCH', 1) };
    });
  },
  log: req => {
    auth_(req.token);
    const s = sh_(SH.NK); const n = s.getLastRow(); if (n < 2) return { log: [], total: 0 };
    const rows = s.getRange(2, 1, n - 1, NK_HDR.length).getValues();
    const from = req.from || '', to = req.to ? req.to + 'T99' : '', code = String(req.code || '').trim().toUpperCase(), em = String(req.email || '').trim().toLowerCase(), kind = String(req.kind || '');
    let out = rows.map(r => ({ t: String(r[9] || ''), time: String(r[0]), email: String(r[1]), name: String(r[2]), code: String(r[3]), field: String(r[4]), before: String(r[5]), after: String(r[6]), reason: String(r[7]), src: String(r[8]) }))
      .filter(x => (!from || x.t >= from) && (!to || x.t <= to) && (!code || x.code.toUpperCase().indexOf(code) >= 0) && (!em || x.email.indexOf(em) >= 0) && (!kind || (kind === 'delete' ? /^Xóa căn/.test(x.field) : kind === 'add' ? /^Thêm căn/.test(x.field) : kind === 'key' ? /chìa khóa/.test(x.field) : true)));
    const total = out.length; out.reverse(); const lim = +req.limit || 5000; if (out.length > lim) out = out.slice(0, lim);
    return { log: out, total };
  },
  users: req => { auth_(req.token, 'admin'); return { users: users_() }; },
  saveUsers: req => {
    const user = auth_(req.token, 'admin');
    const list = (req.users || []).map(u => ({ email: String(u.email || '').trim().toLowerCase(), name: String(u.name || '').trim(), role: ROLES[u.role] ? u.role : 'viewer', active: u.active !== false, note: String(u.note || '') })).filter(u => /@/.test(u.email));
    if (!list.some(u => u.email === user.email && u.role === 'admin' && u.active)) throw err_('BAD', 'Không thể bỏ quyền quản trị của chính bạn.');
    const seen = {}; for (const u of list) { if (seen[u.email]) throw err_('BAD', 'Email ' + u.email + ' bị trùng.'); seen[u.email] = 1; }
    return withLock_(() => {
      const old = users_(); const s = sh_(SH.ND); const n = s.getLastRow(); if (n > 1) s.getRange(2, 1, n - 1, 5).clearContent();
      if (list.length) s.getRange(2, 1, list.length, 5).setValues(list.map(u => [u.email, u.name, u.role, u.active ? 'Có' : 'Không', u.note]));
      const desc = x => x.email + ' (' + x.role + (x.active ? '' : ', khóa') + ')';
      const logs = [];
      list.forEach(u => { const o = old.find(x => x.email === u.email); if (!o) logs.push(logRow_(user, '', 'Thêm người dùng', '', desc(u), req.reason || 'Quản trị người dùng', 'Quản trị')); else if (o.role !== u.role || o.active !== u.active || o.name !== u.name) logs.push(logRow_(user, '', 'Sửa người dùng', desc(o), desc(u), req.reason || 'Quản trị người dùng', 'Quản trị')); });
      old.forEach(o => { if (!list.find(u => u.email === o.email)) logs.push(logRow_(user, '', 'Bỏ người dùng', desc(o), '', req.reason || 'Quản trị người dùng', 'Quản trị')); });
      log_(logs); return { users: users_() };
    });
  },
  backups: req => { auth_(req.token, 'admin'); return { backups: backups_() }; },
  backupNow: req => { const user = auth_(req.token, 'admin'); return withLock_(() => ({ backup: makeBackup_(req.note || 'Sao lưu thủ công', user.email), backups: backups_() })); },
  restore: req => {
    const user = auth_(req.token, 'admin');
    const reason = String(req.reason || '').trim(); if (!reason) throw err_('BAD', 'Cần nhập lý do phục hồi.');
    return withLock_(() => {
      const b = backups_().find(x => x.fileId === req.fileId); if (!b) throw err_('BAD', 'Không tìm thấy bản sao lưu.');
      const src = SpreadsheetApp.openById(b.fileId);
      const safety = makeBackup_('Trước khi phục hồi bản ' + b.time, user.email);
      [SH.CAN, SH.CD].forEach(name => {
        const from = src.getSheetByName(name); if (!from) throw err_('BAD', 'Bản sao lưu thiếu sheet ' + name);
        const to = sh_(name); const n = to.getLastRow(); if (n > 1) to.getRange(2, 1, n - 1, to.getLastColumn() || 1).clearContent();
        const fn = from.getLastRow(), fc = from.getLastColumn(); if (fn > 1) to.getRange(2, 1, fn - 1, fc).setValues(from.getRange(2, 1, fn - 1, fc).getValues());
      });
      const rev = nextRev_(); const s = sh_(SH.CAN); const n = s.getLastRow();
      if (n > 1) { const rc = CAN_COLS.indexOf('rev') + 1; s.getRange(2, rc, n - 1, 1).setValues(Array(n - 1).fill([rev])); }
      props_().setProperty('SETTINGS_REV', String(rev));
      props_().setProperty('EPOCH', String(num_('EPOCH', 1) + 1));
      log_([logRow_(user, '', 'Phục hồi từ bản sao lưu', '', b.name + ' (' + b.time + ')', reason, 'Quản trị')]);
      return { restored: b, safety, epoch: num_('EPOCH', 1) };
    });
  }
};

/* ================= đang sửa (cảnh báo sửa trùng) ================= */

/* ================= MẪU WORD VÀ THÔNG BÁO ĐÃ TẠO (v3.1) ================= */
function shEnsure_(name, hdr) {
  const ss = ss_(); let s = ss.getSheetByName(name);
  if (!s) { s = ss.insertSheet(name); s.getRange(1, 1, 1, hdr.length).setValues([hdr]); s.setFrozenRows(1); s.getRange(1, 1, 1000, hdr.length).setNumberFormat('@'); }
  return s;
}
function wordFolder_() {
  const it = DriveApp.getFoldersByName(TEN_THU_MUC_MAU_WORD);
  return it.hasNext() ? it.next() : DriveApp.createFolder(TEN_THU_MUC_MAU_WORD);
}
function templates_() {
  const s = shEnsure_(SH.MW, MW_HDR); const n = s.getLastRow(); if (n < 2) return [];
  return s.getRange(2, 1, n - 1, MW_HDR.length).getValues().filter(r => r[0]).map((r, i) => ({
    row: i + 2, id: String(r[0]), name: String(r[1]), type: String(r[2]), v: +r[3] || 1, fileName: String(r[4]), fileId: String(r[5]), size: +r[6] || 0,
    fields: String(r[7] || ''), by: String(r[8]), at: String(r[9]), active: !/^(khong|không|no|0|false)$/i.test(String(r[10]).trim()), prefix: String(r[11] || '')
  }));
}
function genRows_() {
  const s = shEnsure_(SH.TB, TB_HDR); const n = s.getLastRow(); if (n < 2) return [];
  return s.getRange(2, 1, n - 1, TB_HDR.length).getValues().filter(r => r[3]).map(r => ({
    t: String(r[0]), email: String(r[1]), name: String(r[2]), code: String(r[3]), ky: String(r[4]), tplId: String(r[5]), v: +r[6] || 1, fileName: String(r[7]),
    total: r[8] === '' ? null : +r[8], data: String(r[9] || ''), iso: String(r[10]), batch: String(r[11])
  }));
}
Object.assign(ACTIONS, {
  wtList: req => { auth_(req.token); return { templates: templates_().map(t => { const o = Object.assign({}, t); delete o.row; return o; }) }; },
  wtGet: req => {
    auth_(req.token);
    const t = templates_().find(x => x.id === String(req.id) && x.v === +req.v);
    if (!t) throw err_('BAD', 'Không tìm thấy mẫu ' + req.id + ' phiên bản ' + req.v + '.');
    return { b64: Utilities.base64Encode(DriveApp.getFileById(t.fileId).getBlob().getBytes()), fileName: t.fileName };
  },
  wtSave: req => {
    const user = auth_(req.token, 'admin');
    const reason = String(req.reason || '').trim(); if (!reason) throw err_('BAD', 'Cần nhập lý do.');
    const name = String(req.name || '').trim(); if (!name) throw err_('BAD', 'Cần đặt tên mẫu.');
    if (!req.b64) throw err_('BAD', 'Chưa có file mẫu.');
    return withLock_(() => {
      const list = templates_(); let id = String(req.id || ''); let v = 1;
      if (id) { const old = list.filter(x => x.id === id); if (!old.length) throw err_('BAD', 'Không có mẫu ' + id + '.'); v = Math.max.apply(null, old.map(x => x.v)) + 1; }
      else { id = 'M' + Utilities.formatDate(new Date(), tz_(), 'yyyyMMddHHmmss'); while (list.some(x => x.id === id)) id += 'x'; }
      const blob = Utilities.newBlob(Utilities.base64Decode(req.b64), 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', id + '_v' + v + '_' + String(req.fileName || 'mau.docx'));
      const f = wordFolder_().createFile(blob);
      const t = nowText_();
      shEnsure_(SH.MW, MW_HDR).appendRow([id, name, String(req.type || ''), String(v), String(req.fileName || ''), f.getId(), String(blob.getBytes().length), String(req.fields || ''), user.email, t, 'Có', String(req.prefix || '')]);
      log_([logRow_(user, '', v === 1 ? 'Tải mẫu Word mới' : 'Thay mẫu Word (phiên bản ' + v + ')', '', name + ' – ' + (req.fileName || ''), reason, 'Thông báo Word')]);
      return { id, v, templates: templates_().map(x => { const o = Object.assign({}, x); delete o.row; return o; }) };
    });
  },
  wtEdit: req => {
    const user = auth_(req.token, 'admin');
    return withLock_(() => {
      const s = shEnsure_(SH.MW, MW_HDR); const rows = templates_().filter(x => x.id === String(req.id)); if (!rows.length) throw err_('BAD', 'Không có mẫu.');
      rows.forEach(r => {
        if (req.active != null) s.getRange(r.row, 11).setValues([[req.active ? 'Có' : 'Không']]);
        if (req.name) s.getRange(r.row, 2).setValues([[String(req.name)]]);
        if (req.type != null) s.getRange(r.row, 3).setValues([[String(req.type)]]);
        if (req.prefix != null) s.getRange(r.row, 12).setValues([[String(req.prefix)]]);
      });
      log_([logRow_(user, '', 'Sửa mẫu Word', rows[0].name, req.active === false ? 'Ẩn mẫu' : req.active === true ? 'Dùng lại mẫu' : (req.name || rows[0].name), String(req.reason || ''), 'Thông báo Word')]);
      return { templates: templates_().map(x => { const o = Object.assign({}, x); delete o.row; return o; }) };
    });
  },
  tbAdd: req => {
    const user = auth_(req.token, 'editor');
    const recs = req.records || []; if (!recs.length) throw err_('BAD', 'Không có file nào.');
    return withLock_(() => {
      const t = nowText_(), iso = nowIso_(); const batch = 'L' + Utilities.formatDate(new Date(), tz_(), 'yyyyMMddHHmmss');
      const rows = recs.map(r => [t, user.email, user.name, String(r.code || ''), String(r.ky || ''), String(r.tplId || ''), String(r.v || 1), String(r.fileName || ''), r.total == null ? '' : +r.total, JSON.stringify(r.data || {}), iso, batch]);
      const s = shEnsure_(SH.TB, TB_HDR); s.getRange(s.getLastRow() + 1, 1, rows.length, TB_HDR.length).setValues(rows);
      log_([logRow_(user, recs.length === 1 ? recs[0].code : '', 'Tạo thông báo Word', '', recs.length + ' file, kỳ ' + (recs[0].ky || '') + ', mẫu ' + (req.tplName || recs[0].tplId), String(req.reason || ''), 'Thông báo Word')]);
      return { batch, t, count: rows.length };
    });
  },
  tbList: req => {
    auth_(req.token);
    let L = genRows_();
    if (req.code) { const c = String(req.code).toUpperCase(); L = L.filter(x => x.code.toUpperCase().indexOf(c) >= 0); }
    if (req.ky) L = L.filter(x => x.ky === String(req.ky));
    const total = L.length; L = L.reverse().slice(0, +req.limit || 2000);
    return { list: L, total };
  }
});


/* ================= CHỈ SỐ ĐIỆN NƯỚC (v3.1) ================= */
function csRead_() {
  const s = shEnsure_(SH.CS, CS_HDR); const n = s.getLastRow(); const cs = {}, meta = {};
  if (n >= 2) s.getRange(2, 1, n - 1, CS_HDR.length).getValues().forEach(r => {
    const pk = String(r[0]), code = String(r[1]); if (!pk || !code) return;
    try { (cs[pk] = cs[pk] || {})[code] = JSON.parse(r[2]); } catch (e) { return; }
    const m = meta[pk] || (meta[pk] = { n: 0, src: String(r[3]), by: String(r[4]), at: String(r[5]) }); m.n++;
  });
  return { cs, meta };
}
Object.assign(ACTIONS, {
  csGet: req => { auth_(req.token); return csRead_(); },
  csSave: req => {
    const user = auth_(req.token, 'editor');
    const reason = String(req.reason || '').trim(); if (!reason) throw err_('BAD', 'Cần nhập lý do.');
    const data = req.data || {}; const pks = Object.keys(data); if (!pks.length) throw err_('BAD', 'Không có chỉ số nào.');
    return withLock_(() => {
      const s = shEnsure_(SH.CS, CS_HDR); const n = s.getLastRow();
      const keep = n >= 2 ? s.getRange(2, 1, n - 1, CS_HDR.length).getValues().filter(r => r[0] && pks.indexOf(String(r[0])) < 0) : [];
      const t = nowText_(); const src = String(req.source || '');
      const rows = keep.concat([].concat.apply([], pks.map(pk => Object.keys(data[pk]).map(code => [pk, code, JSON.stringify(data[pk][code]), src, user.email, t]))));
      if (n >= 2) s.getRange(2, 1, n - 1, CS_HDR.length).clearContent();
      if (rows.length) s.getRange(2, 1, rows.length, CS_HDR.length).setValues(rows);
      log_([logRow_(user, '', 'Nạp chỉ số điện nước', '', pks.map(pk => pk + ': ' + Object.keys(data[pk]).length + ' căn').join('; '), reason, src)]);
      return csRead_();
    });
  }
});

function presence_() {
  const raw = CacheService.getScriptCache().get('presence'); let p = {};
  try { p = raw ? JSON.parse(raw) : {}; } catch (e) { p = {}; }
  const lim = Date.now() - 3 * 60 * 1000;
  for (const id in p) { for (const em in p[id]) if (p[id][em].t < lim) delete p[id][em]; if (!Object.keys(p[id]).length) delete p[id]; }
  return p;
}

/* ================= sao lưu ================= */
function backups_() {
  const s = sh_(SH.SL); const n = s.getLastRow(); if (n < 2) return [];
  return s.getRange(2, 1, n - 1, 5).getValues().filter(r => r[2]).map((r, i) => ({ row: i + 2, time: String(r[0]), name: String(r[1]), fileId: String(r[2]), by: String(r[3]), note: String(r[4]) })).reverse();
}
function folder_() {
  const it = DriveApp.getFoldersByName(TEN_THU_MUC_SAO_LUU);
  return it.hasNext() ? it.next() : DriveApp.createFolder(TEN_THU_MUC_SAO_LUU);
}
function makeBackup_(note, by) {
  const src = ss_(); const t = nowText_();
  const name = 'Sao lưu phí T3 Alaric ' + Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd HH.mm.ss');
  const dst = SpreadsheetApp.create(name);
  [SH.CAN, SH.CD, SH.ND, SH.NK, SH.MW, SH.TB, SH.CS].forEach(n => { const sh = src.getSheetByName(n); if (sh) sh.copyTo(dst).setName(n); });
  dst.getSheets().forEach(sh => { if ([SH.CAN, SH.CD, SH.ND, SH.NK, SH.MW, SH.TB, SH.CS].indexOf(sh.getName()) < 0 && dst.getSheets().length > 1) dst.deleteSheet(sh); });
  DriveApp.getFileById(dst.getId()).moveTo(folder_());
  sh_(SH.SL).appendRow([t, name, dst.getId(), by || 'Hệ thống', note || '']);
  pruneBackups_();
  return { time: t, name, fileId: dst.getId(), by: by || 'Hệ thống', note: note || '' };
}
function pruneBackups_() {
  const list = backups_(); if (list.length <= SO_BAN_SAO_LUU_GIU_LAI) return;
  const s = sh_(SH.SL);
  list.slice(SO_BAN_SAO_LUU_GIU_LAI).sort((a, b) => b.row - a.row).forEach(b => {
    try { DriveApp.getFileById(b.fileId).setTrashed(true); } catch (e) { }
    s.deleteRow(b.row);
  });
}
/** Chạy tự động mỗi ngày (đặt bởi caiDat). */
function saoLuuHangNgay() { withLock_(() => makeBackup_('Tự động hằng ngày', 'Hệ thống')); }
/** Chạy tay trong Apps Script để thử: tạo một bản sao lưu ngay. */
function saoLuuNgay() { return makeBackup_('Chạy tay trong Apps Script', Session.getEffectiveUser().getEmail()); }
