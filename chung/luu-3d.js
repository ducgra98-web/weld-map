/* Lưu file STEP (.stp, .step) vào mục 3D của Kho Job. Dùng chung cho trang chủ và Bóc 3D.

   KHO3D.luu(file, {al, jen, job, im})   tự lưu một file STEP; trả về Promise, không bao giờ ném lỗi:
       file  File hoặc Blob có tên
       al    'AL-5638' hoặc '5638' nếu trang đã biết (không có thì đọc từ tên file, rồi phần đầu file STEP)
       jen   'JEN2108' nếu trang đã biết
       job   id Job trong Kho Job nếu người dùng đã chọn thẳng
       im    true: không hiện thông báo góc dưới, trang tự báo bằng kq.msg
     → { ok, kieu, id, job, jobName, jen, msg }
       kieu: 'moi' lưu mới · 'thay' thay bản cùng tên · 'co-san' nội dung y hệt đã có, không lưu lại
             'may-nay' chỉ lưu trên máy này (chưa nối hoặc chưa đẩy lên được Kho Job chung) · 'bo-qua' người dùng bỏ qua · 'loi' không lưu được
   KHO3D.luuAfc(file, {al, jen, job, im, thu})   tự lưu một bản vẽ AFC (PDF) vào mục AFC, cùng cách tìm Job và cùng kết quả trả về;
       thu   true: chưa chắc Job nào thì không hỏi, trả kieu 'cho' để trang gọi lại khi đã biết Job
   KHO3D.doc(id)   → File STEP nguyên bản, lấy từ máy này hoặc Kho Job chung.
   Trang boc-3d/?stp=<id>: file này tự lấy STEP từ Kho Job rồi đưa vào trang bằng tin nhắn {boc3d:1, files:[file]} như khi thả file.

   File STEP là chữ nên được nén gzip trước khi lưu (13 MB còn khoảng 2,3 MB). Kiểu file trong Kho Job: tool 'stp', ext 'stp.gz'. */
(function () {
  'use strict';
  if (window.KHO3D) return;
  var DBN = 'fabtools-jobs', GHK = 'fabtools-gh', IDX = 'index.json', MRJ = '__mr', MAX = 25 * 1048576;
  var RX = /\.(step|stp)$/i;

  /* ---------- kho trên máy ---------- */
  function db() {
    return new Promise(function (res, rej) {
      var r = indexedDB.open(DBN, 1);
      r.onupgradeneeded = function () {
        var d = r.result;
        if (!d.objectStoreNames.contains('jobs')) d.createObjectStore('jobs', { keyPath: 'id' });
        if (!d.objectStoreNames.contains('files')) d.createObjectStore('files', { keyPath: 'id' }).createIndex('job', 'job');
      };
      r.onsuccess = function () { res(r.result); }; r.onerror = function () { rej(r.error); };
    });
  }
  async function tx(st, mode, fn) {
    var d = await db();
    try {
      return await new Promise(function (res, rej) {
        var t = d.transaction(st, mode), out, r = fn(t.objectStore(st)); if (r) r.onsuccess = function () { out = r.result; };
        t.oncomplete = function () { res(out); }; t.onerror = t.onabort = function () { rej(t.error || new Error('bộ nhớ trình duyệt có thể đã đầy')); };
      });
    } finally { d.close(); }
  }
  var get = function (st, id) { return tx(st, 'readonly', function (s) { return s.get(id); }); };
  var all = function (st) { return tx(st, 'readonly', function (s) { return s.getAll(); }); };
  var put = function (st, v) { return tx(st, 'readwrite', function (s) { return s.put(v); }); };
  var uid = function () { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); };

  /* ---------- Kho Job chung (GitHub) ---------- */
  function cfg() { var c = null; try { c = JSON.parse(localStorage.getItem(GHK) || 'null'); } catch (e) { } c = c || {}; if (c.off) return null; return { repo: c.repo || window.__JOBS_REPO || 'ducgra98-web/weld-map-jobs', token: c.token || '', user: c.user || '', api: c.api || 'https://api.github.com', raw: c.raw || 'https://raw.githubusercontent.com' }; }
  function gh(c, method, path, body, raw) {
    return fetch(c.api + '/repos/' + c.repo + '/contents/' + path.split('/').map(encodeURIComponent).join('/'), { method: method, cache: 'no-store', headers: { Authorization: 'Bearer ' + c.token, Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' }, body: body ? JSON.stringify(body) : undefined });
  }
  async function ghErr(r) {
    var m = ''; try { m = (await r.json()).message; } catch (e) { }
    return new Error('GitHub ' + r.status + (r.status === 401 ? ', mã truy cập sai hoặc hết hạn' : r.status === 403 ? ', mã không có quyền ghi' : r.status === 404 ? ', không thấy kho hoặc mã không có quyền' : r.status === 413 ? ', file quá lớn' : m ? ', ' + m : ''));
  }
  function b64(b) { return new Promise(function (res, rej) { var fr = new FileReader(); fr.onload = function () { res(String(fr.result).split(',')[1] || ''); }; fr.onerror = function () { rej(fr.error); }; fr.readAsDataURL(b); }); }
  function b64Text(s) { var bin = atob(String(s).replace(/\s/g, '')), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new TextDecoder().decode(u); }
  async function index(c) {
    var r = await gh(c, 'GET', IDX), o, sha = null;
    if (r.status === 404) o = { format: 'FABTOOLS-JOBS-CLOUD', version: 1 };
    else { if (!r.ok) throw await ghErr(r); var j = await r.json(); sha = j.sha; o = JSON.parse(j.content ? b64Text(j.content) : await (await gh(c, 'GET', IDX, null, true)).text()); }
    o.jobs = o.jobs || {}; o.files = o.files || {}; o.deleted = o.deleted || {}; return { o: o, sha: sha };
  }
  async function mut(c, fn, msg) {
    for (var k = 0; k < 6; k++) {
      var g = await index(c); fn(g.o);
      var body = { message: msg, content: await b64(new Blob([JSON.stringify(g.o)])) }; if (g.sha) body.sha = g.sha;
      var r = await gh(c, 'PUT', IDX, body); if (r.ok) return;
      if (r.status !== 409 && r.status !== 422) throw await ghErr(r);
      await new Promise(function (z) { setTimeout(z, 300 + Math.random() * 900); });
    }
    throw new Error('danh mục Job đang được người khác sửa cùng lúc');
  }
  /* Đường dẫn này phải giống hàm fpath của Kho Job trong từng tool */
  function path(r) { return r.tool === 'pdf' ? 'jobs/' + r.job + '/pdf/' + r.id + '.pdf' : 'jobs/' + r.job + '/stp/' + r.id + '.' + (r.ext || 'stp.gz'); }
  function meta(r) { return { id: r.id, job: r.job, tool: r.tool, name: r.name, folder: r.folder || '', mod: r.mod || 0, size: r.size, saved: r.saved, sha: r.sha, path: path(r), ext: r.ext, hash: r.hash, by: r.by || '' }; }
  async function push(c, rec, job) {
    var sha = rec.sha || null, p = path(rec), content = await b64(rec.data), ok = false;
    for (var k = 0; k < 3 && !ok; k++) {
      var body = { message: 'Lưu ' + rec.name + (c.user ? ' (' + c.user + ')' : ''), content: content }; if (sha) body.sha = sha;
      var r = await gh(c, 'PUT', p, body);
      if (r.ok) { rec.sha = ((await r.json()).content || {}).sha; ok = true; }
      else if (r.status === 409 || r.status === 422) { var l = await gh(c, 'GET', p.replace(/\/[^/]+$/, '')), a = l.ok ? await l.json() : [], f = Array.isArray(a) && a.filter(function (x) { return x.path === p; })[0]; if (!f && k) throw await ghErr(r); sha = f ? f.sha : null; }
      else throw await ghErr(r);
    }
    if (!ok) throw new Error('không ghi được ' + rec.name);
    await mut(c, function (o) {
      if (!o.jobs[job.id] || (o.jobs[job.id].updated || 0) < (job.updated || 0)) o.jobs[job.id] = { id: job.id, name: job.name, created: job.created, updated: job.updated, folders: job.folders || [], by: job.by || c.user };
      o.files[rec.id] = meta(rec); delete o.deleted[rec.id]; delete o.deleted[rec.job];
    }, 'Lưu ' + rec.name);
    rec.dirty = false; await put('files', rec);
  }

  /* ---------- nén, dấu vân tay, nhận AL / JEN ---------- */
  async function pipe(blob, S) { return new Response(blob.stream().pipeThrough(S)).blob(); }
  async function hashOf(blob) { if (!(window.crypto && crypto.subtle)) return ''; var h = new Uint8Array(await crypto.subtle.digest('SHA-256', await blob.arrayBuffer())), s = ''; for (var i = 0; i < 16; i++) s += ('0' + h[i].toString(16)).slice(-2); return s; }
  function num(s) { return (/(\d{4})(?!\d)/.exec(String(s || '')) || [])[1] || ''; }
  function alIn(s) { return (/(?:^|[^A-Z])AL[\s_-]*(\d{4})(?!\d)/i.exec(String(s || '')) || [])[1] || ''; }
  function jens(s) { var o = [], m, re = /JEN[\s_-]*(\d{4})(?!\d)/gi; while ((m = re.exec(String(s || '')))) if (o.indexOf('JEN' + m[1]) < 0) o.push('JEN' + m[1]); return o; }
  async function headOf(file) { var t = await file.slice(0, 60000).text(); return ((/FILE_NAME\s*\(\s*'([^']*)'/i.exec(t) || [])[1] || '') + ' ' + ((/=\s*PRODUCT\s*\(\s*'([^']*)'/i.exec(t) || [])[1] || ''); }

  /* ---------- thông báo ---------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function bar(bad) { var d = document.createElement('div'); d.className = 'kho3d-bar'; d.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:90px;z-index:2147483004;display:flex;gap:8px;align-items:center;flex-wrap:wrap;max-width:92vw;background:' + (bad ? '#3b1f1d' : '#2b2615') + ';border:1px solid ' + (bad ? '#8a3f39' : '#8a7326') + ';color:' + (bad ? '#f3c4bf' : '#f6e3a1') + ';padding:8px 14px;border-radius:7px;font:13px "Segoe UI",Arial,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.45)'; document.body.appendChild(d); return d; }
  function toast(m, bad) { var d = bar(bad); d.textContent = m; setTimeout(function () { d.remove(); }, bad ? 9000 : 5000); }
  function ask(name, js, why, muc) {
    return new Promise(function (ok) {
      var cur = localStorage.getItem('fabtools-curjob'), d = bar(), css = 'font:inherit;border-radius:5px;padding:4px 10px;cursor:pointer;border:1px solid #8a7326;background:#1d1a10;color:#f6e3a1';
      d.innerHTML = '<span>' + (muc === 'AFC' ? '📐 ' : '🧊 ') + esc(why) + ' Lưu <b>' + esc(name) + '</b> vào mục ' + muc + ' của Job:</span><select style="' + css + '"><option value="">Chọn Job…</option>' + js.map(function (j) { return '<option value="' + esc(j.id) + '"' + (j.id === cur ? ' selected' : '') + '>' + esc(j.name) + '</option>'; }).join('') + '</select><button type="button" data-y style="' + css + ';background:#8a6d12;color:#fff">Lưu</button><button type="button" data-n style="' + css + '">Bỏ qua</button>';
      d.querySelector('[data-y]').onclick = function () { var v = d.querySelector('select').value; if (!v) return d.querySelector('select').focus(); d.remove(); ok(v); };
      d.querySelector('[data-n]').onclick = function () { d.remove(); ok(''); };
    });
  }
  function done(kq, im) { if (!im) toast((kq.ok ? kq.muc === 'AFC' ? '📐 ' : '🧊 ' : '⚠ ') + kq.msg, !kq.ok || kq.kieu === 'may-nay' && kq.err); try { window.dispatchEvent(new CustomEvent('kho3d', { detail: kq })); } catch (e) { } return kq; }

  /* ---------- lưu ---------- */
  var queue = Promise.resolve();
  function luuAfc(file, o) { var n = String((file && file.name) || ''); if (/(^|[^a-z])ec[rn]/i.test(n)) return Promise.resolve(done({ ok: false, kieu: 'ecr', muc: 'AFC', msg: 'ECR không lưu vào Kho Job: ' + n }, o && o.im)); return luu(file, Object.assign({}, o, { muc: 'AFC' })); }
  function luu(file, o) { o = o || {}; var p = queue.then(function () { return luu1(file, o); }).catch(function (e) { return { ok: false, kieu: 'loi', msg: 'Không lưu được ' + ((file && file.name) || (o.muc === 'AFC' ? 'bản AFC' : 'file STEP')) + ' vào mục ' + (o.muc || '3D') + ': ' + ((e && e.message) || e) }; }).then(function (k) { k.muc = o.muc || '3D'; return done(k, o.im); }); queue = p; return p; }
  async function luu1(file, o) {
    var name = String(file.name || 'mo-hinh.stp').trim().replace(/[\\/:*?"<>|]+/g, '_');
    var AFC = o.muc === 'AFC', muc = AFC ? 'AFC' : '3D';
    if (AFC) { if (!/\.pdf$/i.test(name) || !/%PDF-/.test(await file.slice(0, 1024).text())) throw new Error('mục AFC chỉ nhận file PDF'); }
    else {
      if (!RX.test(name)) throw new Error('mục 3D chỉ nhận file .stp hoặc .step');
      if (!/ISO-10303-21/.test(await file.slice(0, 1000).text())) throw new Error('nội dung không phải file STEP');
    }
    var c = cfg(), cloud = c && c.token ? c : null, ix = null, ixErr = '', hash = await hashOf(file);
    if (cloud) try { ix = (await index(cloud)).o; } catch (e) { ixErr = e.message || String(e); }

    /* gộp danh mục trên máy với Kho Job chung */
    var J = new Map(), F = new Map();
    (await all('jobs')).forEach(function (j) { J.set(j.id, j); }); (await all('files')).forEach(function (f) { F.set(f.id, f); });
    if (ix) {
      Object.keys(ix.deleted).forEach(function (id) { var j = J.get(id), f = F.get(id); if (j && (j.updated || 0) <= ix.deleted[id]) J.delete(id); if (f && !f.dirty && (f.saved || 0) <= ix.deleted[id]) F.delete(id); });
      Object.keys(ix.jobs).forEach(function (id) { var a = ix.jobs[id], b = J.get(id); if (!b || (a.updated || 0) > (b.updated || 0)) J.set(id, a); });
      Object.keys(ix.files).forEach(function (id) { var a = ix.files[id], b = F.get(id); if (!b || !b.dirty && (a.saved || 0) > (b.saved || 0)) F.set(id, Object.assign({}, a, { remote: true, data: null })); });
    }
    J.delete(MRJ);
    var js = Array.from(J.values()).sort(function (a, b) { return a.name.localeCompare(b.name, 'vi', { numeric: true }); }), fs = Array.from(F.values());
    var stp = fs.filter(function (f) { return (AFC ? f.tool === 'pdf' && /(^|[^A-Z])AFC([^A-Z]|$)/i.test(String(f.folder || '').split('/')[0]) : f.tool === 'stp') && J.has(f.job); });

    /* đã có đúng nội dung này rồi thì thôi */
    var same = hash && stp.filter(function (f) { return (f.hash ? f.hash === hash : AFC && f.name.toLowerCase() === name.toLowerCase() && f.size === file.size) && (!o.job || f.job === o.job); })[0];
    if (same && !same.dirty) return { ok: true, kieu: 'co-san', id: same.id, job: same.job, jobName: J.get(same.job).name, jen: jens(same.folder)[0] || jens(same.name)[0] || '', msg: (AFC ? 'Bản AFC' : 'File 3D') + ' này đã có trong ' + J.get(same.job).name + ' (' + same.name + '), không lưu lại' };

    /* tìm Job */
    var head = '', al = num(o.al) || alIn(name), je = jens(o.jen).concat(jens(name)); if (!AFC && (!al || !je.length)) { head = await headOf(file); al = al || alIn(head); if (!je.length) je = jens(head); }
    var hasJen = function (id) { return je.length && fs.some(function (f) { return f.job === id && jens(f.name + ' ' + (f.folder || '')).indexOf(je[0]) >= 0; }); };
    var job = o.job ? J.get(o.job) : same ? J.get(same.job) : null, moiJob = false, why = '';
    if (!job && al) { var m = js.filter(function (j) { return num(j.name) === al; }); job = m.filter(function (j) { return hasJen(j.id); })[0] || m[0] || null; }
    if (!job && !al && je.length) { var own = js.filter(function (j) { return hasJen(j.id); }); if (own.length === 1) job = own[0]; }
    if (!job && al && !(cloud && !ix)) { job = { id: uid(), name: 'AL-' + al, created: Date.now(), updated: Date.now() }; moiJob = true; }
    if (!job) {
      why = al ? 'Chưa xem được Kho Job chung (' + ixErr + ').' : 'Tên file không ghi số AL.';
      if (o.thu) return { ok: false, kieu: 'cho', msg: 'Chưa biết ' + name + ' thuộc Job nào' };
      if (!js.length) throw new Error((al ? 'chưa xem được Kho Job chung (' + ixErr + ')' : 'tên file không ghi số AL') + ' và máy này chưa có Job nào để chọn');
      var pick = await ask(name, js, why, muc); if (!pick) return { ok: false, kieu: 'bo-qua', msg: 'Đã bỏ qua, chưa lưu ' + name + ' vào mục ' + muc }; job = J.get(pick);
    }

    /* nén rồi ghi */
    var ext = AFC ? '' : RX.exec(name)[1].toLowerCase(), data = file;
    if (!AFC && window.CompressionStream) { data = await pipe(file, new CompressionStream('gzip')); ext += '.gz'; }
    if (data.size > MAX) throw new Error((AFC ? 'file ' : 'file nén xong vẫn còn ') + Math.round(data.size / 1048576) + ' MB, Kho Job chung chỉ nhận tới 25 MB');
    var ex = stp.filter(function (f) { return f.job === job.id && f.name.toLowerCase() === name.toLowerCase(); })[0] || (same && same.job === job.id ? same : null), ghi = '', jen = je[0] || (ex && jens(ex.folder)[0]) || '';
    /* AFC cùng tên mà khác nội dung: không đè bản đang có trong Kho Job, lưu thêm bản (2), (3)… */
    if (AFC && ex && ex !== same) { var cu = ex.name, n = 2, coTen = function (x) { return stp.some(function (f) { return f.job === job.id && f.name.toLowerCase() === x.toLowerCase(); }); }; while (coTen(cu.replace(/\.pdf$/i, '') + ' (' + n + ').pdf')) n++; name = cu.replace(/\.pdf$/i, '') + ' (' + n + ').pdf'; ex = null; ghi = 'Kho Job đang có ' + cu + ' khác nội dung: giữ nguyên bản đó, bản vừa thêm lưu tên ' + name; }
    var rec = ex ? Object.assign({}, ex) : { id: uid(), job: job.id, tool: AFC ? 'pdf' : 'stp', name: name, folder: AFC ? 'AFC' : '3D' + (jen ? '/' + jen : '') };
    if (rec.ext && rec.ext !== ext) delete rec.sha;
    delete rec.path; if (AFC) { delete rec.ext; rec.mod = Date.now(); } else rec.ext = ext; rec.data = new Blob([data], { type: AFC ? 'application/pdf' : 'application/octet-stream' }); rec.size = file.size; rec.hash = hash; rec.saved = Date.now(); rec.remote = false; rec.dirty = !!cloud; rec.by = c && c.user || rec.by || '';
    job = Object.assign({}, job, { updated: Date.now() }); await put('jobs', job); await put('files', rec);
    var kq = { ok: true, kieu: ex ? 'thay' : 'moi', id: rec.id, job: job.id, jobName: job.name, jen: jen, msg: 'Đã lưu vào Kho Job, mục ' + muc + ' / ' + job.name + (jen ? ' / ' + jen : '') + ': ' + name + (moiJob ? ' (Job này vừa được tạo)' : ex ? ' (thay bản cũ cùng tên)' : '') + (ghi ? '. ' + ghi : ''), ghi: ghi };
    if (!cloud) { kq.kieu = 'may-nay'; kq.msg += '. File chỉ nằm trên máy này vì máy chưa nối Kho Job chung'; return kq; }
    try { await push(cloud, rec, job); } catch (e) { kq.kieu = 'may-nay'; kq.err = e.message || String(e); kq.msg = name + ' mới lưu trên máy này (' + job.name + '), chưa đẩy lên Kho Job chung được: ' + kq.err + '. Kho Job sẽ tự thử lại khi mở trang chủ'; }
    return kq;
  }

  /* ---------- đọc lại ---------- */
  async function doc(id) {
    var r = await get('files', id), c = cfg();
    if (!r && c && c.token) { var ix = (await index(c)).o; r = ix.files[id]; if (r && ix.jobs[r.job] && !(await get('jobs', r.job))) await put('jobs', ix.jobs[r.job]); if (r) r = Object.assign({}, r, { remote: true }); }
    if (!r || r.tool !== 'stp' && r.tool !== 'pdf') throw new Error('không thấy file này trong Kho Job'); var pdf = r.tool === 'pdf';
    if (!r.data || r.remote) {
      if (!c) throw new Error('Kho Job chung đang tắt trên máy này');
      var x = c.token ? await gh(c, 'GET', path(r), null, true) : await fetch(c.raw + '/' + c.repo + '/HEAD/' + path(r) + '?t=' + Date.now(), { cache: 'no-store' });
      if (!x.ok) throw await ghErr(x);
      r.data = new Blob([await x.arrayBuffer()], { type: pdf ? 'application/pdf' : 'application/octet-stream' }); r.remote = false; await put('files', r);
    }
    var b = /\.gz$/.test(r.ext || '') ? await pipe(r.data, new DecompressionStream('gzip')) : r.data;
    return new File([b], r.name, { type: pdf ? 'application/pdf' : 'application/step', lastModified: r.saved });
  }

  /* danh sách AFC và file 3D theo Job, gộp máy này với Kho Job chung; chỉ đọc */
  async function ds() {
    var J = {}, F = {}, c = cfg(), err = ''; (await all('jobs')).forEach(function (j) { J[j.id] = j; }); (await all('files')).forEach(function (f) { F[f.id] = f; });
    if (c && c.token) try { var ix = (await index(c)).o; Object.keys(ix.deleted).forEach(function (id) { if (F[id] && !F[id].dirty && (F[id].saved || 0) <= ix.deleted[id]) delete F[id]; }); Object.keys(ix.jobs).forEach(function (id) { if (!J[id] || (ix.jobs[id].updated || 0) > (J[id].updated || 0)) J[id] = ix.jobs[id]; }); Object.keys(ix.files).forEach(function (id) { if (!F[id] || !F[id].dirty && (ix.files[id].saved || 0) > (F[id].saved || 0)) F[id] = ix.files[id]; }); } catch (e) { err = 'Chưa xem được Kho Job chung (' + (e.message || e) + '), chỉ hiện file trên máy này.'; }
    else err = 'Máy này chưa nối Kho Job chung, chỉ hiện file trên máy này.';
    var O = {}; Object.keys(F).forEach(function (id) { var f = F[id]; if (!J[f.job] || f.job === MRJ || !(f.tool === 'stp' || f.tool === 'pdf' && /(^|[^A-Z])AFC([^A-Z]|$)/i.test(String(f.folder || '').split('/')[0]))) return; (O[f.job] = O[f.job] || { id: f.job, name: J[f.job].name, at: 0, files: [] }).files.push({ id: f.id, tool: f.tool, name: f.name, folder: f.folder || '', size: f.size || 0, saved: f.saved || 0 }); O[f.job].at = Math.max(O[f.job].at, f.saved || 0); });
    var L = Object.keys(O).map(function (k) { return O[k]; }).sort(function (a, b) { return b.at - a.at; }); L.forEach(function (j) { j.files.sort(function (a, b) { return a.name.localeCompare(b.name, 'vi', { numeric: true }); }); }); return { jobs: L, err: err };
  }

  window.KHO3D = { ds: ds, luu: luu, luuAfc: luuAfc, doc: doc, la: function (n) { return RX.test(n || ''); } };

  /* boc-3d/?stp=<id>: mở thẳng file trong mục 3D */
  var id = /\/boc-3d\//.test(location.pathname) && new URLSearchParams(location.search).get('stp');
  if (id) window.addEventListener('load', function () {
    history.replaceState(null, '', location.pathname);
    doc(id).then(function (f) { window.dispatchEvent(new MessageEvent('message', { origin: location.origin, source: window, data: { boc3d: 1, tuKho: id, files: [f] } })); }).catch(function (e) { toast('Không mở được file 3D: ' + (e.message || e), true); });
  });
})();
