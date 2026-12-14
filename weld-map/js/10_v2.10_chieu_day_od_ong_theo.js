/* ================= v2.10: chiều dày / OD ống theo ITEM (BOM) =================
   Đọc cột Size của BOM cho item A và item B của mối hàn:
   tấm "...x10 THK" -> 10; thép H/I/W "HW150x150x7x10" -> tw7 tf10; L/RHS/SHS/FB -> số cuối;
   ống "3\" NB SCH.80" -> OD 88.9, t 7.62 theo ASME B36.10M; "Ø88.9x5.49" -> OD 88.9, t 5.49.
   Tiết diện C/U chỉ có cao x rộng (C100x48) -> không đoán chiều dày, báo "tra bảng".
   Giá trị tự điền đánh dấu chưa xác nhận (w.thkAuto).                       */
const NPS_OD={'1/2':21.3,'3/4':26.7,'1':33.4,'1-1/4':42.2,'1 1/4':42.2,'1.25':42.2,'1-1/2':48.3,'1 1/2':48.3,'1.5':48.3,'2':60.3,'2-1/2':73.0,'2 1/2':73.0,'2.5':73.0,'3':88.9,'4':114.3,'5':141.3,'6':168.3,'8':219.1,'10':273.0,'12':323.8,'14':355.6,'16':406.4,'18':457.0,'20':508.0,'24':610.0};
/* ASME B36.10M wall thickness (mm): [SCH40/STD, SCH80/XS] */
const NPS_WT={'1/2':[2.77,3.73],'3/4':[2.87,3.91],'1':[3.38,4.55],'1-1/4':[3.56,4.85],'1-1/2':[3.68,5.08],'2':[3.91,5.54],'2-1/2':[5.16,7.01],'3':[5.49,7.62],'4':[6.02,8.56],'5':[6.55,9.53],'6':[7.11,10.97],'8':[8.18,12.70],'10':[9.27,15.09],'12':[9.53,12.70]};
function npsKey(s){s=String(s).trim().replace(/\s+/,' ');if(NPS_WT[s])return s;const a={'1 1/4':'1-1/4','1.25':'1-1/4','1 1/2':'1-1/2','1.5':'1-1/2','2 1/2':'2-1/2','2.5':'2-1/2'};return a[s]||s}
function bomRowX(item,sheet){item=String(item||'').trim();const B=S.bom||[];const r=bomRow(item,sheet)||(item.length>2?B.find(b=>norm(b.desc)===norm(item)):null);if(r)return r;const m=item.match(/^(.+?)\/\d+$/);return m?bomRowX(m[1],sheet):null}
/* parse one BOM size string -> {kind, t, tw, tf, od, txt, basis, note} */
function bomGeomOld(size){const s=String(size||'').toUpperCase().replace(/×/g,'X').replace(/\s+/g,' ').trim();if(!s)return null;let m;
  if((m=s.match(/(\d+(?:[-\s]\d\/\d|\/\d|\.\d+)?)\s*(?:"|''|IN\b|INCH)?\s*NB\b(?:.*?SCH\.?\s*(\d+S?|STD|XS|XXS))?/))||(m=s.match(/\bNPS\s*(\d+(?:[-\s]\d\/\d|\/\d|\.\d+)?)(?:.*?SCH\.?\s*(\d+S?|STD|XS|XXS))?/))){
    const k=npsKey(m[1].replace(/"/g,'')),od=NPS_OD[k]||NPS_OD[m[1]],sch=m[2]||'';const wt=NPS_WT[k];let t=null;
    if(wt){if(/^(40S?|STD)$/.test(sch))t=wt[0];else if(/^(80S?|XS)$/.test(sch))t=wt[1]}
    return {kind:'pipe',od:od||null,t,txt:`${k}" NB${sch?' SCH '+sch:''}`,basis:'ASME B36.10M (NPS '+k+(sch?', SCH '+sch:'')+')',note:od?(t?'':'chiều dày SCH '+(sch||'?')+' chưa có trong bảng'):'NPS '+k+' chưa có trong bảng OD'}}
  if((m=s.match(/(?:Ø|O\.?D\.?\s*)(\d+(?:\.\d+)?)\s*X\s*(\d+(?:\.\d+)?)\s*(?:WT|THK|T)?\b/))&&/PIPE|TUBE|WT|CHS/.test(s+' ')&&!/THK PL/.test(s))return {kind:'pipe',od:+m[1],t:+m[2],txt:'Ø'+m[1]+'x'+m[2],basis:'BOM'};
  if((m=s.match(/\b(HW|HN|HM|HP|H|W|I|UB|UC|IPE|HEA|HEB)\s*(\d+(?:\.\d+)?)\s*X\s*(\d+(?:\.\d+)?)\s*X\s*(\d+(?:\.\d+)?)\s*X\s*(\d+(?:\.\d+)?)/)))return {kind:'H',tw:+m[4],tf:+m[5],txt:m[1]+m[2]+'x'+m[3]+'x'+m[4]+'x'+m[5],basis:'BOM'};
  if((m=s.match(/\b(L|EA|UA|SHS|RHS|CHS|FB|FL|PFC|C|U)\s*(\d+(?:\.\d+)?)\s*X\s*(\d+(?:\.\d+)?)(?:\s*X\s*(\d+(?:\.\d+)?))?(?:\s*X\s*(\d+(?:\.\d+)?))?/))){
    const pre=m[1],n=[m[2],m[3],m[4],m[5]].filter(Boolean).map(Number);
    if(/^(C|U|PFC)$/.test(pre)){const th=n.length>=4?n[2]:null;return {kind:'C',t:th,txt:pre+n.slice(0,2).join('x'),basis:'BOM',note:th?'':pre+n.slice(0,2).join('x')+': BOM không ghi chiều dày – tra bảng thép'}}
    if(pre==='FB'||pre==='FL')return {kind:'PL',t:n[1],txt:pre+n.join('x'),basis:'BOM'};
    if(n.length>=3)return {kind:pre,t:n[2],txt:pre+n.slice(0,3).join('x'),basis:'BOM'}}
  if((m=s.match(/(\d+(?:\.\d+)?)\s*(?:MM)?\s*(?:THK|THK\.|T\b)/))||(m=s.match(/\bPL\s*(\d+(?:\.\d+)?)\b/)))return {kind:'PL',t:+m[1],txt:'PL'+m[1],basis:'BOM'};
  return null}

function itemPair(items){return String(items||'').split(/\s*[-;,()]+\s*/).map(x=>x.trim()).filter(Boolean).slice(0,2)}
/* compute thk / OD text for a weld from its Items + BOM */
/* v2.26: chiều dày theo 2 phía (cụm) của ô Item, vd (2-3-1)-(4-6-10-7-5-12-11): A = cụm 1 (HW250), B = cụm 2 (CH14B).
   Mỗi phía: các tiết diện khác nhau của các item trong phía đó (không lặp lại). */
function secShort(g,r,i){if(g)return g.txt;return r?String(r.desc||r.size||'').trim()||('Item '+i):'Item '+i+'?'}
function weldSides(w){let sides=itemSides(w).map(sd=>sd.items);if(sides.length<2)sides=itemPair(itemsX(w.items)).map(i=>[i]);return sides.filter(a=>a.length)}
function bomDims(w){const sides=weldSides(w);if(!sides.length)return null;
  const S2=sides.map(items=>{const parts=items.map(i=>{const r=bomRowX(i,w.sheet);return {i,r,g:r?(bomGeom(r.size)||bomGeom(r.desc)):null}});
    const u=(f)=>[...new Set(parts.map(f))];return {parts,thk:u(p=>geomThkTxt(p.g)).join(', '),sec:u(p=>secShort(p.g,p.r,p.i)).join(', ')}});
  const all=S2.flatMap(x=>x.parts);
  if(!all.some(p=>p.g))return {missing:all.map(p=>p.i+(p.r?' (BOM: "'+(p.r.size||p.r.desc)+'" không đọc được)':' (không có trong BOM)')),sec:S2.map(x=>x.sec).join(' / ')};
  const sec=S2.map(x=>x.sec).join(' / ');
  const thk=S2.map(x=>x.thk).join(' / ')+' ('+sec+')';
  const pipes=all.filter(p=>p.g&&p.g.kind==='pipe'&&p.g.od);
  const od=[...new Set(pipes.map(p=>String(p.g.od)))].join(' / ');
  const grp=new Map();all.filter(p=>!p.g||p.g.note).forEach(p=>{const m=p.g?p.g.note:(p.r?'"'+(p.r.desc||p.r.size)+'" chưa có chiều dày trong BOM – tra bảng':'không có trong BOM');if(!grp.has(m))grp.set(m,[]);grp.get(m).push(p.i)});
  const notes=[...grp].map(([m,is])=>'Item '+is.join(', ')+': '+m);
  const basis=[...new Set(all.filter(p=>p.g).map(p=>p.g.basis))].join('; ');
  return {thk,od,notes,basis,sec}}
/* fill thk / OD when empty or still machine-filled; never overwrite values the user typed */
function bomDimFill0(w,force){if(!w)return false;const can=force||w.thkAuto||(!String(w.thk||'').trim()&&!String(w.pipeOD||'').trim());if(!can)return false;const canT=true,canO=true;
  const d=bomDims(w);if(!d||d.missing){if(w.thkAuto){w.thk='';w.pipeOD='';w.thkAuto=false;w.thkNote=''}return false}
  if(canT)w.thk=d.thk;if(canO)w.pipeOD=d.od;w.thkAuto=true;w.thkNote=(d.basis?'Theo '+d.basis:'')+(d.notes.length?' – '+d.notes.join('; '):'');return true}
function thkSugFill(){const host=$('pThkSug'),w=getW(selUid);if(!host||!w)return;const d=bomDims(w);
  host.innerHTML=(w.thkAuto?`<div class="box wrb" style="margin:0 0 4px">Chiều dày / OD do máy lấy theo BOM của Item <b>${esc(w.items)}</b> – <b>chưa xác nhận</b>${w.thkNote?'<br><span class="small">'+esc(w.thkNote)+'</span>':''} <button class="sm pri" data-thok="1">Xác nhận</button></div>`:'')+
    (!d?'<span class="muted">Nhập Item để lấy chiều dày / OD theo BOM.</span>':d.missing?`<span class="muted">Không lấy được từ BOM: ${esc(d.missing.join(', '))}</span>`:
      `<span class="muted">Theo BOM:</span> <b>${esc(d.thk)}</b>${d.od?' · OD <b>'+esc(d.od)+'</b>':''} <button class="sm" data-thfill="1">Điền theo BOM</button>`)}
document.addEventListener('click',e=>{const t=e.target.closest&&e.target.closest('[data-thok],[data-thfill]');if(!t)return;const w=getW(selUid);if(!w)return;pushUndo();
  if(t.dataset.thok){w.thkAuto=false;refreshAll();return toast(`${w.id}: đã xác nhận chiều dày / OD`,'ok')}
  if(bomDimFill(w,true)){refreshAll();toast(`${w.id}: chiều dày ${w.thk}${w.pipeOD?', OD '+w.pipeOD:''} (chưa xác nhận)`,'ok',4000)}});
async function thkFillBulk(){const L=S.welds.filter(w=>String(w.items||'').trim()&&(!String(w.thk||'').trim()||w.thkAuto));
  if(!L.length)return toast('Không có ô W nào có Item mà còn trống chiều dày','warn');
  const rows=L.map(w=>({w,d:bomDims(w)})),ok=rows.filter(r=>r.d&&!r.d.missing);
  const pr=ask('Điền chiều dày / OD theo BOM',`<p>${L.length} ô W có Item nhưng trống chiều dày. Lấy được theo BOM cho <b>${ok.length}</b> ô.</p>
    <div style="max-height:46vh;overflow:auto"><table class="mini"><thead><tr><th class="c"><input type="checkbox" id="thAll" checked></th><th>W</th><th>Item</th><th>Chiều dày</th><th>OD ống</th><th>Ghi chú</th></tr></thead><tbody>
    ${rows.map((r,i)=>{const d=r.d,can=d&&!d.missing;return `<tr><td class="c"><input type="checkbox" data-th="${i}" ${can?'checked':'disabled'}></td><td><b>${esc(r.w.id)}</b></td><td>${esc(r.w.items)}</td><td>${can?esc(d.thk):'-'}</td><td>${can?esc(d.od||'-'):'-'}</td><td class="small" style="white-space:normal;max-width:260px">${esc(can?d.notes.join('; '):(d&&d.missing||[]).join(', '))}</td></tr>`}).join('')}</tbody></table></div>
    <p class="small muted">Ô được điền đánh dấu <b>chưa xác nhận</b>. Kích thước ống chuẩn theo ASME B36.10M.</p>`,
    [{label:'Điền đã tích',cls:'pri',value:b=>[...b.querySelectorAll('[data-th]:checked')].map(c=>+c.dataset.th)},{label:'Huỷ',value:null}],true);
  const B=$('askB'),al=B.querySelector('#thAll');if(al)al.onchange=()=>B.querySelectorAll('[data-th]:not(:disabled)').forEach(c=>c.checked=al.checked);
  const v=await pr;if(!v||!v.length)return;pushUndo();let n=0;v.forEach(i=>{if(bomDimFill(rows[i].w,false))n++});refreshAll();toast(`Đã điền chiều dày / OD cho ${n} ô W (chưa xác nhận)`,'ok',5000)}
