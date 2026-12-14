/* ================= v2.3: merge W boxes / move arrows between W boxes / merge suggestions ================= */
/* A weld mark (W box) can carry several arrows. Merging moves arrows + points of other boxes into one box.
   Nothing is merged silently: every merge/move shows a dialog with the differences and needs a click.  */
const MERGE_FIELDS=[['items','Item'],['jointType','Loại mối hàn'],['wps','WPS'],['wps2','WPS thứ 2'],['wps3','WPS thứ 3'],['wps4','WPS thứ 4'],['wps5','WPS thứ 5'],['size','Kích thước'],['process','Quy trình hàn'],['vt','VT'],['mt','MT'],['pt','PT'],['rt','RT'],['ut','UT'],['matA','Vật liệu A'],['matB','Vật liệu B'],['thk','Chiều dày'],['groupType','Nhóm']];
const MERGE_ENG=new Set(['jointType','wps','wps2','wps3','wps4','wps5','size','process','vt','mt','pt','rt','ut','matA','matB','thk']);
function sval(v){return String(v==null?'':v).trim()}
function weldDiffs(a,b){return MERGE_FIELDS.filter(([k])=>sval(a[k])!==sval(b[k])).map(([k,l])=>({k,l,a:sval(a[k]),b:sval(b[k])}))}
/* "8-1" + "8-9" -> "8-1; 9" ; "1-3" + "2-4" -> "1-3, 2-4" */
function joinItems(a,b){a=sval(a);b=sval(b);if(!a)return b;if(!b||a===b)return a;
  const ma=a.match(/^([^-,]+)-(.+)$/),mb=b.match(/^([^-,]+)-(.+)$/);
  if(ma&&mb&&ma[1].trim()===mb[1].trim()&&!/,/.test(ma[2])&&!/,/.test(mb[2])){const set=ma[2].split(/\s*;\s*/);mb[2].split(/\s*;\s*/).forEach(x=>{if(!set.includes(x))set.push(x)});return ma[1].trim()+'-'+set.join('; ')}
  return a.split(/\s*,\s*/).includes(b)?a:a+', '+b}
function diffTable(dst,srcs){
  const rows=[];srcs.forEach(s=>weldDiffs(dst,s).filter(d=>MERGE_ENG.has(d.k)).forEach(d=>rows.push(`<tr><td>${esc(s.id)}</td><td>${esc(d.l)}</td><td>${esc(d.b||'(trống)')}</td><td><b>${esc(d.a||'(trống)')}</b></td></tr>`)));
  return rows.length?`<div class="box erb" style="margin:8px 0"><b>Thông tin kỹ thuật khác nhau.</b> Sau khi gộp sẽ giữ theo <b>${esc(dst.id)}</b>, không tự sửa gì khác. Chỉ gộp khi chắc chắn đây là cùng một loại mối hàn.
    <table class="mini" style="width:100%;margin-top:4px"><thead><tr><th>Ô</th><th>Mục</th><th>Đang là</th><th>Sau gộp (${esc(dst.id)})</th></tr></thead><tbody>${rows.join('')}</tbody></table>
    <label class="chk" style="margin-top:6px;color:var(--ink)"><input type="checkbox" id="mgOk"> Tôi đã kiểm tra, vẫn gộp</label></div>`:'';
}
function mergeChecked(b){const c=b.querySelector('#mgOk');if(c&&!c.checked){toast('Tích "Tôi đã kiểm tra, vẫn gộp" trước (thông tin kỹ thuật khác nhau)','warn',5000);return false}return true}
async function mergeDialog(dst,srcs){
  srcs=(srcs||[]).filter(s=>s&&s!==dst);if(!dst||!srcs.length)return false;
  const other=srcs.filter(s=>s.sheet!==dst.sheet);
  if(other.length){toast(`Chỉ gộp được các ô W trên cùng một tờ. ${other.map(s=>s.id+' (tờ '+s.sheet+')').join(', ')} khác tờ với ${dst.id} (tờ ${dst.sheet}). Đổi tờ ở ô "Tờ" trước.`,'warn',7000);return false}
  const items=srcs.reduce((a,s)=>joinItems(a,s.items),dst.items),q=srcs.reduce((a,s)=>a+(+s.qty||0),+dst.qty||0);
  const nT=srcs.reduce((a,s)=>a+(s.targets||[]).length,(dst.targets||[]).length),sameItems=items===sval(dst.items);
  const ids=srcs.map(s=>s.id).join(', ');
  const v=await ask('Gộp ô mối hàn',`<p>Gộp <b>${esc(ids)}</b> vào <b>${esc(dst.id)}</b>. Sau khi gộp còn <b>1 ô ${esc(dst.id)}</b> với <b>${nT} mũi tên</b> và <b>${q} point</b> (${esc(dst.id)} ${+dst.qty||0}${srcs.map(s=>' + '+s.id+' '+(+s.qty||0)).join('')}). Ô ${esc(ids)} bị bỏ, các số W khác giữ nguyên (muốn liền số thì bấm <b>Đánh số lại</b> ở tab Danh sách).</p>
    ${sameItems?`<p>Item: <b>${esc(items||'-')}</b></p>`:`<div class="frm" style="padding:0"><label>Item sau gộp</label><div><label class="chk"><input type="radio" name="mgIt" value="join" checked> Ghép: <b>${esc(items)}</b></label><br><label class="chk"><input type="radio" name="mgIt" value="keep"> Giữ của ${esc(dst.id)}: <b>${esc(dst.items||'-')}</b></label></div></div>`}
    ${diffTable(dst,srcs)}<p class="small muted">Có thể hoàn tác (Ctrl+Z).</p>`,
    [{label:'Gộp',cls:'pri',value:b=>{if(!mergeChecked(b))return false;const r=b.querySelector('input[name=mgIt]:checked');return {items:r&&r.value==='keep'?sval(dst.items):items}}},{label:'Huỷ',value:null}],true);
  if(!v)return false;
  pushUndo();
  srcs.forEach(s=>{(s.targets||[]).forEach(t=>dst.targets.push({...t}));if(!dst.bubble&&s.bubble)dst.bubble={...s.bubble}});
  dst.qty=q;dst.qtyVerified=!!dst.qtyVerified&&srcs.every(s=>s.qtyVerified);dst.items=v.items;
  dst.remarks=(sval(dst.remarks)?sval(dst.remarks)+'; ':'')+'Gộp từ '+ids;
  dst.dots=(Array.isArray(dst.dots)?dst.dots:[]).concat(...srcs.map(x=>Array.isArray(x.dots)?x.dots:[]));S.welds=S.welds.filter(w=>!srcs.includes(w));selUid=dst.uid;refreshAll();
  log(`Gộp ${ids} vào ${dst.id}: ${nT} mũi tên, ${q} point, Item ${dst.items||'-'}`,'OK');toast(`Đã gộp ${ids} vào ${dst.id}`,'ok');return true;
}
async function moveArrowDialog(src,i,dst){
  if(!src||!dst||src===dst||!src.targets||!src.targets[i])return false;
  if(src.sheet!==dst.sheet){toast(`${src.id} và ${dst.id} khác tờ, không chuyển mũi tên được.`,'warn',5000);return false}
  if(src.targets.length===1)return mergeDialog(dst,[src]);
  const n=src.targets.length,sq=+src.qty||1,def=Math.max(1,Math.min(sq-1,Math.round(sq/n)));
  const items=joinItems(dst.items,src.items),diffIt=items!==sval(dst.items);
  const v=await ask('Chuyển mũi tên sang ô khác',`<p>Chuyển <b>mũi tên ${i+1}/${n}</b> của <b>${esc(src.id)}</b> sang ô <b>${esc(dst.id)}</b>.</p>
    <div class="frm" style="padding:0"><label>Số point chuyển theo</label><div class="row2"><input id="mgPts" type="number" min="0" max="${sq-1}" step="1" value="${sq>1?def:0}" style="width:70px"><span class="small muted">${esc(src.id)} đang có ${sq} point / ${n} mũi tên, ${esc(dst.id)} có ${+dst.qty||0} point</span></div>
    ${diffIt?`<label>Item</label><label class="chk"><input type="checkbox" id="mgIt" checked> Ghép Item thành <b>${esc(items)}</b></label>`:''}</div>
    ${diffTable(dst,[src])}<p class="small muted">Có thể hoàn tác (Ctrl+Z).</p>`,
    [{label:'Chuyển',cls:'pri',value:b=>{if(!mergeChecked(b))return false;const p=Math.round(+b.querySelector('#mgPts').value||0);if(p<0||p>sq-1){toast(`Số point phải từ 0 đến ${sq-1} (${src.id} phải còn ít nhất 1 point)`,'warn',5000);return false}
      const it=b.querySelector('#mgIt');return {p,join:!!(it&&it.checked)}}},{label:'Huỷ',value:null}],true);
  if(!v)return false;
  pushUndo();const t=src.targets.splice(i,1)[0];dst.targets.push(t);src.qty=sq-v.p;dst.qty=(+dst.qty||0)+v.p;
  if(v.p){src.qtyVerified=false;dst.qtyVerified=false}if(v.join)dst.items=items;selUid=dst.uid;refreshAll();
  log(`Chuyển 1 mũi tên + ${v.p} point từ ${src.id} sang ${dst.id}`,'OK');toast(`Đã chuyển mũi tên ${src.id} → ${dst.id}`,'ok');return true;
}
/* groups of boxes on the same sheet that could be one box: same type, WPS, size, NDT (A = same Item too) */
function mergeGroups(){
  const key=(w,it)=>JSON.stringify([w.sheet,...['jointType','wps','wps2','wps3','wps4','wps5','size','process','vt','mt','pt','rt','ut'].map(k=>sval(w[k])),it?sval(w.items):'']);
  const out=[];
  [true,false].forEach(it=>{const m=new Map();S.welds.filter(w=>w.bubble&&w.jointType&&w.jointType!=='TBC').forEach(w=>{const k=key(w,it);if(!m.has(k))m.set(k,[]);m.get(k).push(w)});
    m.forEach(L=>{if(L.length<2)return;L=sortWelds(L);const sig=L.map(w=>w.uid).join();if(!it&&out.some(g=>g.sig===sig))return;out.push({same:it,sig,welds:L})})});
  return out.sort((a,b)=>a.welds[0].sheet-b.welds[0].sheet||idNum(a.welds[0].id)-idNum(b.welds[0].id));
}
async function mergeSuggest(){
  const G=mergeGroups();
  if(!G.length)return ask('Đề xuất gộp ô W','<p>Không có nhóm ô W nào trên cùng một tờ có cùng loại mối hàn, WPS, kích thước và NDT. (Ô có loại mối hàn TBC không được đề xuất.)</p>');
  let pick=null;
  const p=ask('Đề xuất gộp ô W',`<p class="small">Các nhóm dưới đây <b>cùng tờ, cùng loại mối hàn, WPS, kích thước, quy trình và NDT</b>. Chương trình <b>không tự gộp</b>: bấm <b>Gộp nhóm</b> để xem chi tiết và xác nhận. Kỹ sư hàn quyết định có gộp hay không.</p>
    <table class="mini" style="width:100%"><thead><tr><th>Tờ</th><th>Ô W</th><th>Item</th><th>Loại / KT</th><th>Point</th><th></th></tr></thead><tbody>${G.map((g,i)=>`<tr><td class="c">${g.welds[0].sheet}</td><td><b>${g.welds.map(w=>esc(w.id)).join(', ')}</b></td><td>${g.welds.map(w=>esc(w.items||'-')).join(' | ')}${g.same?' <span class="chip" style="background:#1b7a3d">cùng Item</span>':''}</td><td>${esc(weldTypeCode(g.welds[0].jointType))} ${esc(g.welds[0].size||'')}</td><td class="r">${totPts(g.welds)}</td><td><button class="sm pri" data-mg="${i}">Gộp nhóm</button></td></tr>`).join('')}</tbody></table>`,null,true);
  $('askB').querySelectorAll('[data-mg]').forEach(b=>b.onclick=()=>{pick=G[+b.dataset.mg];$('askX').click()});
  await p;if(!pick)return;
  if(pick.welds[0].sheet!==curSheet&&pdfDoc)await gotoSheet(pick.welds[0].sheet);
  await mergeDialog(pick.welds[0],pick.welds.slice(1));
}
/* W box hit test in PDF coords (box + "(nPoint)" label under it) */
function weldBoxAt(p,exceptUid){
  const L=S.welds.filter(w=>w.sheet===curSheet&&w.bubble&&w.uid!==exceptUid);
  for(let i=L.length-1;i>=0;i--){const w=L[i],{bw,bh,k}=boxSize(w),b=w.bubble;if(Math.abs(p.x-b.x)<=bw/2+1&&p.y<=b.y+bh/2+1&&p.y>=b.y-bh/2-9*k)return w}
  return null;
}
