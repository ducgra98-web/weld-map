/* ===== v2.29 =====
   1) Vật liệu A/B lấy theo cột MATERIAL của BOM (theo 2 phía của ô Item), bỏ mặc định Q355D cũ.
   2) Item dạng "18/1", "18/2" (mảnh 1, 2 của Item 18) tra BOM theo Item 18.
   3) Kích thước còn theo quy tắc của loại hàn khác (vd Groove mà cơ sở ghi "Fillet: ...") -> cho tính lại + cảnh báo QC.
   4) Giao diện tối, menu gọn, thanh nav thu nhỏ, ẩn panel phải, ẩn gợi ý -> vùng bản vẽ rộng hơn.
   5) Màu nét khi vẽ thêm trong CAD (S.cadCfg.drawColor). */
function matNorm(m){m=String(m||'').trim();if(!m)return '';return m.replace(/^GR\.?\s*/i,'').replace(/\s+/g,' ')}
function matSides(w){const sides=weldSides(w);if(!sides.length)return null;
  const M=sides.map(items=>[...new Set(items.map(i=>{const r=bomRowX(i,w.sheet);return r?matNorm(r.material):''}).filter(Boolean))].join(', '));
  if(!M.some(Boolean))return null;return {a:M[0]||'',b:(M.length>1?M[1]:M[0])||''}}
function matFill(w,force){if(!w)return false;const can=force||w.matAuto||(!String(w.matA||'').trim()&&!String(w.matB||'').trim());if(!can)return false;
  const m=matSides(w);if(!m){if(w.matAuto){w.matA='';w.matB='';w.matAuto=false}return false}w.matA=m.a;w.matB=m.b;w.matAuto=true;return true}
function bomDimFill(w,force){const r=bomDimFill0(w,force);if(w.lenExpr)lenEval(w,w.lenExpr);else pipeLenFill(w);sizeFill(w);matFill(w);return r}
/* kích thước máy điền nhưng của loại hàn khác */
const SZ_PRE={'Fillet':/^Fillet:/,'Groove':/^Hàn ngấu/,'Butt':/^Hàn ngấu/,'Fillet + Groove':/^Ngấu t/,'Plug / Slot':/^Plug\/Slot/};
function szStale(w){const b=String(w.sizeBasis||'');const any=Object.values(SZ_PRE).some(re=>re.test(b));if(!any)return false;const re=SZ_PRE[w.jointType];return !re||!re.test(b)}
function szCan(w){const s=String(w.size||'').trim();if(!s||w.sizeAuto||szStale(w))return true;return /^Drawing note/.test(w.sizeBasis||'')&&s===String(S.settings.defaultSize||'').trim()}
async function matFromBomBulk(){const rows=S.welds.map(w=>({w,m:matSides(w)})).filter(x=>x.m&&(x.m.a!==x.w.matA||x.m.b!==x.w.matB));
  if(!rows.length)return toast('Vật liệu của các mối hàn đã khớp BOM (hoặc BOM không có cột Material)','ok');
  const html=`<p class="small">Cột <b>MATERIAL</b> của BOM theo 2 phía của ô Item. Bỏ tích dòng nào không muốn đổi.</p><div style="max-height:55vh;overflow:auto"><table class="mini"><thead><tr><th></th><th>W</th><th>Item</th><th>Vật liệu A hiện tại</th><th>→ BOM</th><th>Vật liệu B hiện tại</th><th>→ BOM</th></tr></thead><tbody>${rows.map((x,i)=>`<tr><td><input type="checkbox" data-mf="${i}" checked></td><td><b>${esc(x.w.id)}</b></td><td>${esc(x.w.items)}</td><td>${esc(x.w.matA)}</td><td><b>${esc(x.m.a)}</b></td><td>${esc(x.w.matB)}</td><td><b>${esc(x.m.b)}</b></td></tr>`).join('')}</tbody></table></div>`;
  const v=await ask('Lấy vật liệu theo BOM',html,[{label:'Hủy',value:null},{label:'Áp dụng',cls:'pri',value:B=>[...B.querySelectorAll('[data-mf]')].filter(c=>c.checked).map(c=>+c.dataset.mf)}],true);
  if(!v||!v.length)return;pushUndo();v.forEach(i=>{const x=rows[i];x.w.matA=x.m.a;x.w.matB=x.m.b;x.w.matAuto=true});refreshAll();toast('Đã lấy vật liệu theo BOM cho '+v.length+' mối hàn (ô cam = chưa xác nhận)','ok',5000)}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('#bMatBom,[data-matok]');if(!b)return;if(b.id==='bMatBom')return matFromBomBulk();const w=getW(selUid);if(w){pushUndo();w.matAuto=false;refreshAll();toast(w.id+': đã xác nhận vật liệu','ok')}});
/* ---------- giao diện ---------- */
function uiPref(k,v){try{if(v===undefined)return localStorage.getItem('wm_ui_'+k);localStorage.setItem('wm_ui_'+k,v)}catch(e){return null}}
function uiRelayout(){setTimeout(()=>window.dispatchEvent(new Event('resize')),30)}
function uiDD(label,title,items,cls){const d=document.createElement('div');d.className='dd'+(cls?' '+cls:'');const b=document.createElement('button');b.className='sm';b.textContent=label;b.title=title||'';const m=document.createElement('div');m.className='ddm';
  items.filter(Boolean).forEach(x=>m.appendChild(x));d.appendChild(b);d.appendChild(m);b.addEventListener('click',e=>{e.stopPropagation();const o=d.classList.contains('open');document.querySelectorAll('.dd.open').forEach(z=>z.classList.remove('open'));if(!o)d.classList.add('open')});
  m.addEventListener('click',e=>{if(e.target.closest('button'))setTimeout(()=>d.classList.remove('open'),0)});return d}
document.addEventListener('click',e=>{if(!e.target.closest('.dd'))document.querySelectorAll('.dd.open').forEach(z=>z.classList.remove('open'))});
function uiBtn(id,txt,title,fn){const b=document.createElement('button');b.id=id;b.className='sm';b.textContent=txt;if(title)b.title=title;if(fn)b.onclick=fn;return b}
function uiTheme(dark){document.body.classList.toggle('dark',dark);uiPref('dark',dark?'1':'0');const b=$('uiTheme');if(b)b.textContent=dark?'☀ Nền sáng':'☾ Nền tối'}
function uiInit(){if(window.__uiInit)return;window.__uiInit=1;const $$=id=>document.getElementById(id);
  uiTheme(uiPref('dark')!=='0');
  /* header: giữ Hoàn tác / Làm lại / Lưu dự án; còn lại vào menu */
  const act=document.querySelector('header .act');if(act){const mv=['hSaveAs','hOpen','hHelp','hClear','hClearIn'].map($$).filter(Boolean);
    const th=uiBtn('uiTheme','☾ Nền tối','Đổi nền tối / sáng',()=>uiTheme(!document.body.classList.contains('dark')));
    const hi=uiBtn('uiHint','Hiện gợi ý các bước','Hiện / ẩn dòng gợi ý ở đầu mỗi bước',()=>{const on=document.body.classList.toggle('nohint');uiPref('nohint',on?'1':'0');hi.textContent=on?'Hiện gợi ý các bước':'Ẩn gợi ý các bước';uiRelayout()});
    act.appendChild(uiDD('☰ Menu','Lưu thành, mở dự án, hướng dẫn, xóa, giao diện',[...mv,th,hi]))}
  if(uiPref('nohint')!=='0'){document.body.classList.add('nohint');const hi=$$('uiHint');if(hi)hi.textContent='Hiện gợi ý các bước'}else{const hi=$$('uiHint');if(hi)hi.textContent='Ẩn gợi ý các bước'}
  /* nav thu nhỏ */
  const nav=$$('nav');if(nav){nav.querySelectorAll('a[data-s]').forEach(a=>a.setAttribute('data-l',a.dataset.s.slice(1)));const tg=uiBtn('navTg','«','Thu nhỏ / mở rộng thanh bước',()=>{const m=nav.classList.toggle('mini');tg.textContent=m?'»':'«';uiPref('navmini',m?'1':'0');uiRelayout()});nav.insertBefore(tg,nav.firstChild);
    if(uiPref('navmini')!=='0'){nav.classList.add('mini');tg.textContent='»'}}
  /* thanh công cụ bước C: nút ít dùng vào "⋯" */
  const vt=document.querySelector('#sC .vtools');if(vt){const items=['zFitW','mPlace','mAuto'].map($$).filter(Boolean);const lbls=['showTB','showTbl'].map(id=>$$(id)&&$$(id).closest('label')).filter(Boolean);
    const side=uiBtn('uiSide','⇥ Ẩn panel phải','Ẩn / hiện panel thông tin mối hàn bên phải để bản vẽ rộng hơn',()=>{const h=document.body.classList.toggle('sidehide');side.textContent=h?'⇤ Hiện panel phải':'⇥ Ẩn panel phải';uiPref('sidehide',h?'1':'0');uiRelayout()});
    const dd=uiDD('⋯ Thêm','Vừa chiều rộng, đặt mối hàn, đánh tự động, bảng WM',[...items,...lbls,side]);const cad=$$('cadBtn');vt.insertBefore(dd,cad?cad.nextSibling:null);
    /* nút nhanh ẩn panel */
    const q=uiBtn('uiSideQ','⇥','Ẩn / hiện panel phải',()=>side.click());vt.insertBefore(q,dd);
    vt.querySelectorAll('.sep').forEach((s,i)=>{if(i>0)s.style.display='none'});
    if(uiPref('sidehide')==='1'){document.body.classList.add('sidehide');side.textContent='⇤ Hiện panel phải'}}
  /* CAD: màu nét vẽ thêm */
  const cb=$$('cadBar');if(cb){const wrap=document.createElement('span');wrap.style.cssText='display:inline-flex;gap:3px;align-items:center';wrap.title='Màu nét cho Line / Polyline / Chữ nhật / Tròn / Chữ vẽ thêm';
    wrap.innerHTML='<span class="small">Màu vẽ</span><input type="color" id="cadDrawC" style="width:30px;height:24px;padding:0;min-height:0">'+['#000000','#d32f2f','#1565c0','#2e7d32','#ef6c00','#8e24aa'].map(c=>`<button class="swatch" data-dc="${c}" style="background:${c}" title="${c}"></button>`).join('');
    const ref=cb.querySelector('#cadUndoBtn');cb.insertBefore(wrap,ref?ref.previousSibling:null);
    const inp=wrap.querySelector('#cadDrawC');const cur=()=>(S.cadCfg&&S.cadCfg.drawColor)||'#000000';inp.value=cur();
    const setC=c=>{S.cadCfg=S.cadCfg||{};S.cadCfg.drawColor=c;inp.value=c;if(typeof markDirty==='function')markDirty();
      const sel=typeof cadSelected==='function'?cadSelected():[];if(sel.length&&typeof cadCommit==='function'){/* có nét đang chọn: hỏi đổi màu luôn */}
      toast('Màu nét vẽ thêm: '+c,'ok',1500)};
    inp.onchange=()=>setC(inp.value);wrap.querySelectorAll('[data-dc]').forEach(b=>b.onclick=()=>setC(b.dataset.dc));
    window.__cadDrawCSync=()=>{inp.value=cur()}}
  uiRelayout()}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(uiInit,0));else setTimeout(uiInit,0);
window.addEventListener('load',()=>setTimeout(uiInit,0));
