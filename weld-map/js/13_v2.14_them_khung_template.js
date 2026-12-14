/* ================= v2.14: "+ Thêm khung (template)" =================
   A new drawing frame (sheet) that has no page in the PDF. Its CAD content is copied from a template sheet,
   by default only the layers that hold the drawing border and title block (DWG_FRAME, TITLE_BLOCK in DFS-0001).
   Extra sheets are numbered after the PDF pages (pageCount+1 …) and kept in S.extraSheets
   [{s,tpl,layers:[…],text:bool,name}]. They behave like the other frames: weld boxes, WM table, title block,
   CAD edit, move between frames, delete / restore, PDF export (vector page drawn from CAD), DXF export. */
function extraList(){return (S.extraSheets||[]).slice().sort((a,b)=>a.s-b.s)}
function extraGet(s){return (S.extraSheets||[]).find(x=>+x.s===+s)||null}
function isExtra(s){return !!extraGet(s)}
/* real PDF page that gives the paper size of sheet s (follows template chains) */
function extraTplPage(s){let x=extraGet(s),k=0;while(x&&k++<50){s=+x.tpl;x=extraGet(s)}return s}
function extraVp(s){const b=pageBox(s),W=b.x1-b.x0,H=b.y1-b.y0;
  return {width:W,height:H,scale:1,rotation:0,transform:[1,0,0,-1,-b.x0,b.y1],convertToViewportPoint:(x,y)=>[x-b.x0,b.y1-y],convertToPdfPoint:(vx,vy)=>[vx+b.x0,b.y1-vy]}}
const FRAME_LAYER_RX=/FRAME|TITLE|BORDER|KHUNG|TB$|^TB_|BLOCK/i;
async function frameTplCad(tpl){
  if(cadModel&&cadMode)cadModelFlush();
  if(S.cad&&S.cad[tpl]&&S.cad[tpl].ents)return S.cad[tpl];
  return await cadConvert(+tpl);
}
/* build the CAD data of an extra sheet from its template (copy, never linked) */
async function extraBuild(s){
  const x=extraGet(s);if(!x)throw new Error('Không có khung thêm '+s);
  const src=await frameTplCad(x.tpl),want=new Set(x.layers||[]);
  const ents=src.ents.filter(e=>want.has(e.ly)&&(x.text!==false||(e.t!=='T'&&e.t!=='I'))).map(e=>JSON.parse(JSON.stringify(e)));
  let id=1;ents.forEach(e=>{e.id=id++;cadBBox(e)});
  const layers={};[...want].forEach(n=>{const a=src.layers&&src.layers[n];layers[n]={on:a?a.on!==false:true,lock:false}});if(!Object.keys(layers).length)layers['0']={on:true,lock:false};
  if(!layers['0'])layers['0']={on:true,lock:false};
  return {ents,layers,next:id,cur:'0',edited:true,show:true,src:{file:S.drawing.fileName,sheet:+s,template:+x.tpl,extra:true,converted:new Date().toISOString(),shxText:0}};
}
async function extraEnsure(s){S.cad=S.cad||{};if(!S.cad[s]||!S.cad[s].ents)S.cad[s]=await extraBuild(s);return S.cad[s]}
/* keep extra sheets right after the PDF pages when a PDF with another page count is opened */
function extraRebase(base){
  const L=extraList();if(!L.length)return;const map={};L.forEach((x,i)=>{const n=base+i+1;if(+x.s!==n)map[x.s]=n});
  if(!Object.keys(map).length)return;
  const mv=o=>{if(!o)return o;const r={};Object.keys(o).forEach(k=>{r[map[k]!=null&&isExtra(+k)?map[k]:k]=o[k]});return r};
  /* sheets that are not extras and collide with new numbers would be overwritten: keep the extra data only */
  S.cad=mv(S.cad);S.titleBlocks=mv(S.titleBlocks);S.tables=mv(S.tables);
  S.welds.forEach(w=>{if(map[w.sheet]!=null)w.sheet=map[w.sheet]});
  S.delSheets=(S.delSheets||[]).map(d=>map[d]!=null?map[d]:d);
  L.forEach(x=>{if(map[x.s]!=null)x.s=map[x.s];if(map[x.tpl]!=null)x.tpl=map[x.tpl]});
  log('Khung thêm được đánh lại số sau '+base+' tờ PDF: '+Object.entries(map).map(([a,b])=>a+'→'+b).join(', '),'OK');
}
/* add n frames from a template */
async function frameAdd(o){
  if(!pdfDoc)return toast('Mở bản vẽ PDF ở bước A trước','warn');
  o=Object.assign({count:1,text:true,name:''},o||{});
  const tpl=+o.tpl;if(!tpl||tpl>nPages())return toast('Chọn tờ mẫu','warn');
  const layers=(o.layers||[]).filter(Boolean);if(!layers.length)return toast('Chưa chọn lớp nào để lấy làm khung','warn');
  const n=Math.max(1,Math.min(10,Math.round(+o.count||1)));
  const inModel=!!(cadModel&&cadMode);if(inModel)cadModelFlush();
  pushUndo();S.extraSheets=S.extraSheets||[];S.cad=S.cad||{};const made=[];
  for(let i=0;i<n;i++){const s=nPages()+1,nm=String(o.name||'').trim();
    S.extraSheets.push({s,tpl,layers:layers.slice(),text:o.text!==false,name:nm?(n>1?nm+' '+(i+1):nm):''});
    try{S.cad[s]=await extraBuild(s)}catch(err){S.extraSheets=S.extraSheets.filter(x=>x.s!==s);console.error(err);toast('Không tạo được khung: '+(err.message||err),'err');break}
    made.push(s)}
  if(!made.length)return;
  if(inModel){await cadModelBuild();vp1=cadModel.vp;layoutPage();cadFitAll();curSheet=made[0];cadModelScrollTo(made[0])}
  else await gotoSheet(made[0],true);
  refreshAll();if(typeof cadRefresh==='function')cadRefresh();
  const ne=S.cad[made[0]].ents.length;
  log(`Đã thêm ${made.length} khung từ mẫu tờ ${tpl} (lớp ${layers.join(', ')}): tờ ${made.join(', ')} – ${ne} nét mỗi khung. Tổng ${liveSheets().length} khung.`,'OK');
  toast(`Đã thêm ${made.length} khung (tờ ${made.join(', ')})`,'ok',5000);
  return made;
}
/* dialog */
async function frameAddDialog(){
  if(!pdfDoc)return ask('Thêm khung','Mở bản vẽ PDF ở bước A trước. Khung mới lấy khổ giấy, viền và khung tên từ một tờ có sẵn.');
  const L=liveSheets();if(!L.length)return;
  const def=L.includes(curSheet)?curSheet:L[0];
  const html=`<p class="small">Tạo một <b>khung (tờ) mới</b> cùng khổ giấy, lấy viền và khung tên của tờ mẫu. Khung mới không có nét bản vẽ nào khác; dùng để đặt ô W, bảng Weld Map, hoặc vẽ / dán chi tiết trong CAD.</p>
  <div class="frm" style="padding:0">
   <label>Lấy mẫu từ tờ</label><select id="faTpl">${L.map(s=>`<option value="${s}" ${s===def?'selected':''}>Tờ ${s} (${shOf(s)})${sheetName(s)?' – '+esc(sheetName(s)):''}</option>`).join('')}</select>
   <label>Tên khung</label><input id="faName" placeholder="vd: WELD MAP TABLE (không bắt buộc)">
   <label>Số khung</label><input id="faN" type="number" min="1" max="10" step="1" value="1" style="width:70px">
   <label>Chữ, logo</label><label class="chk" style="color:var(--ink)"><input type="checkbox" id="faTxt" checked> Lấy cả chữ và logo trong khung tên (bỏ tích = chỉ lấy nét)</label>
  </div>
  <div style="margin-top:8px"><b>Lớp lấy làm khung</b> <span class="small muted">(mặc định là lớp viền / khung tên; tích thêm lớp nếu muốn nhân bản cả nội dung)</span>
   <span class="grow"></span><button class="sm" id="faAll" type="button">Tích tất cả</button> <button class="sm" id="faFr" type="button">Chỉ khung</button></div>
  <div id="faLy" class="small" style="max-height:220px;overflow:auto;border:1px solid var(--line,#ccd);padding:6px;margin-top:4px">Đang đọc các lớp…</div>
  <div id="faMsg" class="small muted" style="margin-top:6px"></div>`;
  let lyData=null;
  const fill=async b=>{const tpl=+b.querySelector('#faTpl').value,host=b.querySelector('#faLy');host.textContent='Đang đọc các lớp của tờ '+tpl+'…';
    let c;try{c=await frameTplCad(tpl)}catch(err){host.textContent='Không đọc được tờ '+tpl+': '+(err.message||err);lyData=null;return}
    const cnt={};c.ents.forEach(e=>{cnt[e.ly]=(cnt[e.ly]||0)+1});const names=Object.keys(cnt).sort();lyData={tpl,names};
    const fr=names.filter(n=>FRAME_LAYER_RX.test(n));
    host.innerHTML=names.map(n=>`<label class="chk" style="display:block;color:var(--ink)"><input type="checkbox" data-faly="${esc(n)}" ${fr.includes(n)?'checked':''}> ${esc(n)} <span class="muted">(${cnt[n]} đối tượng)</span></label>`).join('')||'Tờ này không có nét nào.';
    b.querySelector('#faMsg').innerHTML=fr.length?`Tự nhận lớp khung: <b>${esc(fr.join(', '))}</b>. Kiểm tra lại trước khi thêm.`:'<span style="color:#b0122b">Không tìm thấy lớp tên FRAME / TITLE / BORDER. Tích lớp chứa viền và khung tên bằng tay.</span>'};
  const p=ask('Thêm khung (template)',html,[{label:'Thêm khung',cls:'pri',value:b=>{
      const ly=[...b.querySelectorAll('[data-faly]')].filter(c=>c.checked).map(c=>c.dataset.faly);
      if(!lyData){toast('Chưa đọc xong các lớp','warn');return false}
      if(!ly.length){toast('Tích ít nhất 1 lớp','warn');return false}
      return {tpl:+b.querySelector('#faTpl').value,layers:ly,text:b.querySelector('#faTxt').checked,name:b.querySelector('#faName').value,count:+b.querySelector('#faN').value||1}}},{label:'Huỷ',value:null}],true);
  const b=$('askB');b.querySelector('#faTpl').onchange=()=>fill(b);
  b.querySelector('#faAll').onclick=()=>b.querySelectorAll('[data-faly]').forEach(c=>c.checked=true);
  b.querySelector('#faFr').onclick=()=>b.querySelectorAll('[data-faly]').forEach(c=>c.checked=FRAME_LAYER_RX.test(c.dataset.faly));
  fill(b);
  const v=await p;if(!v)return;return frameAdd(v);
}
document.addEventListener('click',e=>{const t=e.target&&e.target.closest&&e.target.closest('#aFrAdd');if(t)frameAddDialog()});
