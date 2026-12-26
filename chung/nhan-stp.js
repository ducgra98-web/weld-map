/* Thả hoặc chọn file STEP (.step, .stp) ngay trong Weld Map / Steel Plate Cutting: chuyển sang trang Bóc 3D.
   Trang Bóc 3D đọc file trên máy, rồi mở lại Weld Map và Cutting với dữ liệu đã điền sẵn. Không đụng tới các loại file khác. */
(function () {
  'use strict';
  var RX = /\.(step|stp)$/i, OK = /\.(step|stp|pdf|txt)$/i;
  function send(files) {
    files = Array.prototype.filter.call(files, function (f) { return OK.test(f.name); });
    var w = window.open('../boc-3d/?nhan=1', '_blank');
    if (!w) { alert('Trình duyệt chặn mở thẻ mới. Cho phép cửa sổ bật lên của trang này, hoặc mở công cụ Bóc 3D ở trang chủ rồi thả file STEP vào đó.'); return; }
    window.addEventListener('message', function h(e) { if (e.origin !== location.origin || e.source !== w || !e.data || !e.data.boc3dReady) return; window.removeEventListener('message', h); w.postMessage({ boc3d: 1, files: files }, location.origin); });
  }
  var has = function (L) { return L && Array.prototype.some.call(L, function (f) { return RX.test(f.name); }); };
  window.addEventListener('drop', function (e) { var L = e.dataTransfer && e.dataTransfer.files; if (!has(L)) return; e.preventDefault(); e.stopImmediatePropagation(); send(L); }, true);
  window.addEventListener('change', function (e) { var t = e.target; if (!t || t.type !== 'file' || !has(t.files)) return; e.stopImmediatePropagation(); var L = Array.prototype.slice.call(t.files); t.value = ''; send(L); }, true);
  var widen = function (r) { Array.prototype.forEach.call((r.querySelectorAll ? r : document).querySelectorAll('input[type=file][accept*=".pdf"]'), function (i) { if (!/\.stp/.test(i.accept)) i.accept += ',.step,.stp'; }); };
  document.addEventListener('click', function () { widen(document); }, true);
  if (document.readyState !== 'loading') widen(document); else document.addEventListener('DOMContentLoaded', function () { widen(document); });
})();
