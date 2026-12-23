/* ===== v2.27: Bảng thép hình & ống (chiều dày) =====
   - S.profiles: thép hình chuẩn (GB/T 706-2016 C & I, GB/T 11263 HW/HM/HN) + dòng người dùng thêm, sửa được.
   - S.pipes: ống ASME B36.10M (NPS, DN, OD, STD / SCH40 / XS / SCH80), sửa được.
   - bomGeom(): ống (NB/NPS/DN/"150 DIA-SCH.XS") theo bảng ống -> H có đủ tw/tf trong BOM -> tra bảng thép hình -> cách đọc cũ.
   - Chiều dày điền vào mối hàn = chiều dày LỚN NHẤT của profile (max tw, tf).
   Số liệu bảng nhập từ tiêu chuẩn, người dùng nên kiểm tra lại 1 lần; sửa trực tiếp trong bước B. */
const PROF_STD_C='GB/T 706-2016',PROF_STD_I='GB/T 706-2016',PROF_STD_H='GB/T 11263-2017';
function profDefault(){const R=[];
  const C=[['5',50,37,4.5,7],['6.3',63,40,4.8,7.5],['6.5',65,40,4.3,7.5],['8',80,43,5,8],['10',100,48,5.3,8.5],['12',120,53,5.5,9],['12.6',126,53,5.5,9],
    ['14a',140,58,6,9.5],['14b',140,60,8,9.5],['16a',160,63,6.5,10],['16b',160,65,8.5,10],['18a',180,68,7,10.5],['18b',180,70,9,10.5],['20a',200,73,7,11],['20b',200,75,9,11],
    ['22a',220,77,7,11.5],['22b',220,79,9,11.5],['24a',240,78,7,12],['24b',240,80,9,12],['24c',240,82,11,12],['25a',250,78,7,12],['25b',250,80,9,12],['25c',250,82,11,12],
    ['27a',270,82,7.5,12.5],['27b',270,84,9.5,12.5],['27c',270,86,11.5,12.5],['28a',280,82,7.5,12.5],['28b',280,84,9.5,12.5],['28c',280,86,11.5,12.5],
    ['30a',300,85,7.5,13.5],['30b',300,87,9.5,13.5],['30c',300,89,11.5,13.5],['32a',320,88,8,14],['32b',320,90,10,14],['32c',320,92,12,14],
    ['36a',360,96,9,16],['36b',360,98,11,16],['36c',360,100,13,16],['40a',400,100,10.5,18],['40b',400,102,12.5,18],['40c',400,104,14.5,18]];
  C.forEach(([n,h,b,tw,tf])=>R.push({name:'CH'+n,kind:'C',std:PROF_STD_C,h,b,tw,tf,alias:''}));
  const I=[['10',100,68,4.5,7.6],['12',120,74,5,8.4],['12.6',126,74,5,8.4],['14',140,80,5.5,9.1],['16',160,88,6,9.9],['18',180,94,6.5,10.7],['20a',200,100,7,11.4],['20b',200,102,9,11.4],
    ['22a',220,110,7.5,12.3],['22b',220,112,9.5,12.3],['24a',240,116,8,13],['24b',240,118,10,13],['25a',250,116,8,13],['25b',250,118,10,13],['27a',270,122,8.5,13.7],['27b',270,124,10.5,13.7],
    ['28a',280,122,8.5,13.7],['28b',280,124,10.5,13.7],['30a',300,126,9,14.4],['30b',300,128,11,14.4],['30c',300,130,13,14.4],['32a',320,130,9.5,15],['32b',320,132,11.5,15],['32c',320,134,13.5,15],
    ['36a',360,136,10,15.8],['36b',360,138,12,15.8],['36c',360,140,14,15.8],['40a',400,142,10.5,16.5],['40b',400,144,12.5,16.5],['40c',400,146,14.5,16.5],
    ['45a',450,150,11.5,18],['45b',450,152,13.5,18],['45c',450,154,15.5,18],['50a',500,158,12,20],['50b',500,160,14,20],['50c',500,162,16,20],
    ['55a',550,166,12.5,21],['55b',550,168,14.5,21],['55c',550,170,16.5,21],['56a',560,166,12.5,21],['56b',560,168,14.5,21],['56c',560,170,16.5,21],['63a',630,176,13,22],['63b',630,178,15,22],['63c',630,180,17,22]];
  I.forEach(([n,h,b,tw,tf])=>R.push({name:'I'+n,kind:'I',std:PROF_STD_I,h,b,tw,tf,alias:''}));
  const H=[['HW',100,100,6,8],['HW',125,125,6.5,9],['HW',150,150,7,10],['HW',175,175,7.5,11],['HW',200,200,8,12],['HW',250,250,9,14],['HW',300,300,10,15],['HW',350,350,12,19],['HW',400,400,13,21],
    ['HM',150,100,6,9],['HM',200,150,6,9],['HM',250,175,7,11],['HM',300,200,8,12],['HM',350,250,9,14],['HM',400,300,10,16],['HM',450,300,11,18],['HM',500,300,11,15],['HM',600,300,12,17],
    ['HN',100,50,5,7],['HN',125,60,6,8],['HN',150,75,5,7],['HN',175,90,5,8],['HN',200,100,5.5,8],['HN',250,125,6,9],['HN',300,150,6.5,9],['HN',350,175,7,11],['HN',400,200,8,13],['HN',450,200,9,14],['HN',500,200,10,16],['HN',600,200,11,17]];
  H.forEach(([s,h,b,tw,tf])=>R.push({name:s+h+'x'+b,kind:'H',std:PROF_STD_H,h,b,tw,tf,alias:''}));
  return R}
function pipeDefault(){ /* ASME B36.10M: NPS, DN, OD, STD, SCH40, XS, SCH80 (mm) */
  const P=[['1/2',15,21.3,2.77,2.77,3.73,3.73],['3/4',20,26.7,2.87,2.87,3.91,3.91],['1',25,33.4,3.38,3.38,4.55,4.55],['1-1/4',32,42.2,3.56,3.56,4.85,4.85],['1-1/2',40,48.3,3.68,3.68,5.08,5.08],
    ['2',50,60.3,3.91,3.91,5.54,5.54],['2-1/2',65,73,5.16,5.16,7.01,7.01],['3',80,88.9,5.49,5.49,7.62,7.62],['4',100,114.3,6.02,6.02,8.56,8.56],['5',125,141.3,6.55,6.55,9.53,9.53],
    ['6',150,168.3,7.11,7.11,10.97,10.97],['8',200,219.1,8.18,8.18,12.7,12.7],['10',250,273,9.27,9.27,12.7,15.09],['12',300,323.8,9.53,10.31,12.7,17.48],['14',350,355.6,9.53,11.13,12.7,19.05],
    ['16',400,406.4,9.53,12.7,12.7,21.44],['18',450,457,9.53,14.27,12.7,23.83],['20',500,508,9.53,15.09,12.7,26.19],['24',600,610,9.53,17.48,12.7,30.96]];
  return P.map(([nps,dn,od,std,s40,xs,s80])=>({nps,dn,od,std,s40,xs,s80}))}
function profEnsure(){if(!Array.isArray(S.profiles))S.profiles=profDefault();if(!Array.isArray(S.pipes))S.pipes=pipeDefault()}
const profNum=v=>{const n=parseFloat(String(v==null?'':v).replace(',','.'));return isFinite(n)?n:null};
function profTmax(p){const a=[profNum(p.tw),profNum(p.tf),profNum(p.t)].filter(x=>x!=null);return a.length?Math.max(...a):null}
/* canonical key of one token: CH14B, I20A, HW250X250 */
function profKey(tok){let t=String(tok||'').toUpperCase().replace(/×/g,'X').replace(/[\s\-_.]+(?=[A-Z\d])/g,'').replace(/^\[/,'CH');let m;
  t=t.replace(/(\d)\.(\d)/g,'$1#$2');t=t.replace(/[\s\-_.]/g,'').replace(/#/g,'.');
  if((m=t.match(/^(?:CH|C|U|UPN)(\d+(?:\.\d+)?)([ABC])?$/)))return 'CH'+m[1]+(m[2]||'');
  if((m=t.match(/^(?:I|IBEAM|IB|IS)(\d+(?:\.\d+)?)([ABC])?$/)))return 'I'+m[1]+(m[2]||'');
  if((m=t.match(/^(HW|HM|HN|HP)(\d+(?:\.\d+)?)X(\d+(?:\.\d+)?)$/)))return m[1]+m[2]+'X'+m[3];
  if((m=t.match(/^HW(\d+(?:\.\d+)?)$/)))return 'HW'+m[1]+'X'+m[1]; /* v2.52: "HW150" (GB/T 11263, cánh rộng = cao) = HW150x150 */
  return t}
function profTokens(text){const s=String(text||'').replace(/×/g,'x');const T=s.split(/[\s(),\/;]+/).filter(Boolean);const out=[];
  T.forEach((t,i)=>{out.push(t);if(i+1<T.length)out.push(t+T[i+1])});return out}
/* tìm profile trong bảng theo chữ trong BOM; trả {row} hoặc {amb:[rows]} hoặc null */
function profFind(text){profEnsure();const s=String(text||'');if(!s.trim())return null;
  const rows=S.profiles.filter(p=>String(p.name||'').trim());const user=rows.filter(p=>p.user),std=rows.filter(p=>!p.user);
  const keyOf=p=>profKey(p.name),al=p=>String(p.alias||'').split(/[,;]+/).map(a=>profKey(a.trim())).filter(Boolean);
  const toks=profTokens(s),keys=toks.map(profKey);
  for(const L of [user,std]){for(let j=0;j<keys.length;j++){const k=keys[j];const r=L.find(p=>keyOf(p)===k||al(p).includes(k));if(r)return {row:r,by:'name',tok:toks[j]}}}
  /* CH14 / I20 không có chữ a/b/c: nhiều loại */
  for(const k of keys){const m=k.match(/^(CH|I)(\d+(?:\.\d+)?)$/);if(!m)continue;const c=rows.filter(p=>new RegExp('^'+m[1]+m[2].replace('.','\\.')+'[ABC]$').test(keyOf(p)));if(c.length)return {amb:c,key:k,tok:toks[keys.indexOf(k)]}}
  /* theo kích thước: C100x48, HW250x250x14x9 (h x b), I-BEAM (200x100x7) */
  const U=s.toUpperCase().replace(/×/g,'X');let m;
  const dimRe=/(?:^|[^A-Z])(CH|C|U|PFC|HW|HM|HN|HP|H|I)?[\s\-]*(\d+(?:\.\d+)?)\s*X\s*(\d+(?:\.\d+)?)/g;
  while((m=dimRe.exec(U))){let kind=m[1]||'';if(!kind){if(/CHANNEL|\bCH\d|\bC\d/.test(U))kind='C';else if(/I[\s\-]*BEAM|\bI\d/.test(U))kind='I';else continue}
    const K=/^(CH|C|U|PFC)$/.test(kind)?'C':kind==='I'?'I':'H';const h=+m[2],b=+m[3];
    const c=rows.filter(p=>p.kind===K&&profNum(p.h)===h&&profNum(p.b)===b&&(K!=='H'||kind==='H'||keyOf(p).startsWith(kind)));
    if(c.length===1)return {row:c[0],by:'dim',tok:m[0].replace(/^[^A-Z\d]/,'').replace(/\s+/g,'')};if(c.length>1)return {amb:c,key:kind+h+'x'+b}}
  return null}
/* ống theo bảng: NB / NPS / DN / "150 DIA-SCH.XS" */
function pipeFind(text){profEnsure();const s=String(text||'').toUpperCase().replace(/×/g,'X').replace(/\s+/g,' ').trim();if(!s)return null;let m,key=null,dn=null,dia=false;
  const schM=s.match(/SCH\.?\s*-?\s*(\d+S?|STD|XS|XXS)\b/);const sch=schM?schM[1]:(/\bSTD\b/.test(s)?'STD':/\bXXS\b/.test(s)?'XXS':/\bXS\b/.test(s)&&/PIPE|TRUNNION|NB|DN|NPS/.test(s)?'XS':'');
  if((m=s.match(/(\d+(?:[-\s]\d\/\d|\/\d|\.\d+)?)\s*(?:"|''|IN\b|INCH)?\s*NB\b/))||(m=s.match(/\bNPS\s*(\d+(?:[-\s]\d\/\d|\/\d|\.\d+)?)/)))key=npsKey(m[1].replace(/"/g,''));
  else if((m=s.match(/\bDN\s*(\d+)\b/)))dn=+m[1];
  else if(schM&&(m=s.match(/(?<![\d.])(\d+(?:\.\d+)?)\s*(?:MM\s*)?(?:DIA|Ø)/)||s.match(/Ø\s*(\d+(?:\.\d+)?)\b(?!\s*X)/))){dn=+m[1];dia=true;
    /* v2.52: "TRUNNION PIPE 114.3 DIA-SCH.40" ghi OD → đổi ra DN theo bảng ống */
    if(!S.pipes.some(p=>profNum(p.dn)===dn)){const o=S.pipes.find(p=>profNum(p.od)!=null&&Math.abs(profNum(p.od)-dn)<0.6);if(o){dia='od';dn=profNum(o.dn)}}}
  else return null;
  const r=S.pipes.find(p=>key!=null?npsKey(String(p.nps))===key:profNum(p.dn)===dn);
  const lab=key!=null?key+'" NB':'DN'+dn;
  if(!r)return {kind:'pipe',od:null,t:null,txt:lab+(sch?' SCH '+sch:''),basis:'bảng ống ASME B36.10M',note:lab+' chưa có trong bảng ống – thêm dòng ở bước B'};
  const f={STD:'std','40':'s40','40S':'s40',XS:'xs','80':'s80','80S':'s80'}[sch];const t=f?profNum(r[f]):null;
  const notes=[];if(dia==='od')notes.push('"'+r.od+' DIA" là OD → DN'+dn+' (NPS '+r.nps+') – kiểm tra');else if(dia)notes.push('"'+dn+' DIA" hiểu là DN'+dn+' (NPS '+r.nps+', OD '+r.od+') – kiểm tra');if(!sch)notes.push('BOM không ghi SCH – chưa có chiều dày');else if(t==null)notes.push('SCH '+sch+' chưa có trong bảng ống');
  return {kind:'pipe',od:profNum(r.od),t,txt:(key!=null?key+'" NB':'DN'+dn+' ('+r.nps+'")')+(sch?' SCH '+sch:''),basis:'ASME B36.10M (bảng ống, NPS '+r.nps+(sch?', SCH '+sch:'')+')',note:notes.join('; ')}}
function bomGeom(size){const s=String(size||'').replace(/\b(RHS|SHS|HSS|CHS|PIPE|FB|FL|CH|HW|HM|HN)\.\s*(?=\d)/gi,'$1 ');if(!s.trim())return null; /* v2.52: "RHS. 50x50x3" */
  const pg=pipeFind(s);if(pg)return pg;
  const g=bomGeomOld(s);
  const f=profFind(s);
  if(g&&g.kind==='H'&&g.tw!=null&&g.tf!=null)return {...g,t:Math.max(g.tw,g.tf),prof:f&&f.row?f.row.name:undefined,basis:'BOM (lớn nhất tw '+g.tw+' / tf '+g.tf+')'};
  if(f&&f.row){const p=f.row,tm=profTmax(p);return {kind:p.kind,tw:profNum(p.tw),tf:profNum(p.tf),t:tm,txt:g&&g.kind!=='PL'?g.txt:(f.tok||String(p.name)),prof:p.name,basis:(p.std||'bảng thép hình')+' – '+p.name+(p.tw!=null&&p.tf!=null?' (tw '+p.tw+' / tf '+p.tf+')':''),note:tm==null?p.name+': bảng chưa có chiều dày':''}}
  if(f&&f.amb){const mx=[...new Set(f.amb.map(profTmax))];const nm=f.amb.map(p=>p.name).join(' / ');
    if(mx.length===1&&mx[0]!=null)return {kind:f.amb[0].kind,t:mx[0],txt:g&&g.kind!=='PL'?g.txt:(f.tok||f.key),basis:(f.amb[0].std||'bảng thép hình')+' – '+nm,note:f.key+' có nhiều loại ('+nm+'), cùng chiều dày lớn nhất '+mx[0]+' – kiểm tra'};
    return {kind:f.amb[0].kind,t:null,txt:g&&g.kind!=='PL'?g.txt:(f.tok||f.key),basis:'bảng thép hình',note:f.key+' có nhiều loại ('+nm+') – ghi rõ a/b/c hoặc chọn trong bảng thép hình'}}
  if(!g){const m=s.toUpperCase().match(/\bV\s*(\d+(?:\.\d+)?)\s*X\s*(\d+(?:\.\d+)?)\s*X\s*(\d+(?:\.\d+)?)/);if(m)return {kind:'L',t:+m[3],txt:'V'+m[1]+'x'+m[2]+'x'+m[3],basis:'BOM'}}
  return g}
function geomThkTxt(g){if(!g)return '?';if(g.t!=null)return String(g.t);if(g.tw!=null||g.tf!=null)return String(Math.max(+g.tw||0,+g.tf||0));return '?'}
/* các dòng BOM -> tiết diện + chiều dày lớn nhất (cho bảng tra & Excel) */
function profBomRows(){return (S.bom||[]).filter(b=>String(b.item||'').trim()||String(b.desc||'').trim()).map(b=>{const g=bomGeom(b.size)||bomGeom(b.desc);
  return {item:b.item,sheets:b.sheets||'',desc:b.desc||'',size:b.size||'',nonWelded:!!b.nonWelded,kind:g?g.kind:'',sec:g?g.txt:'',tw:g&&g.tw!=null?g.tw:'',tf:g&&g.tf!=null?g.tf:'',t:g&&g.t!=null?g.t:'',od:g&&g.od?g.od:'',basis:g?g.basis||'':'',note:g?g.note||'':(b.nonWelded?'':'không nhận ra tiết diện')}})}
function profUsed(){const m=new Map();(S.bom||[]).forEach(b=>{const g=bomGeom(b.size)||bomGeom(b.desc);if(g&&g.prof){if(!m.has(g.prof))m.set(g.prof,[]);m.get(g.prof).push(b.item+(b.sheets?' (tờ '+b.sheets+')':''))}});return m}
let profFilt='',profKindF='',profOnlyUsed=false;
function renderProf(){const host=$('bProfCard');if(!host)return;profEnsure();const used=profUsed();
  const q=profFilt.trim().toUpperCase();
  const vis=S.profiles.map((p,i)=>({p,i})).filter(({p})=>(!profKindF||p.kind===profKindF)&&(!q||(p.name+' '+p.alias+' '+p.std).toUpperCase().includes(q))&&(!profOnlyUsed||used.has(p.name)));
  const n=v=>v==null?'':esc(v);
  host.querySelector('#bProfBom tbody').innerHTML=profBomRows().map(r=>`<tr${r.nonWelded?' class="muted"':''}><td><b>${esc(r.item)}</b></td><td>${esc(r.sheets)}</td><td>${esc(r.desc)}${r.size?'<br><span class="small muted">'+esc(r.size)+'</span>':''}</td><td>${esc(r.sec)}</td><td class="r">${n(r.tw)}</td><td class="r">${n(r.tf)}</td><td class="r"><b>${r.t!==''?esc(r.t):(r.od?'':'<span style="color:var(--err)">?</span>')}</b></td><td class="r">${n(r.od)}</td><td class="small">${esc(r.basis)}${r.note?'<br><span style="color:var(--warn)">'+esc(r.note)+'</span>':''}</td></tr>`).join('')||'<tr><td colspan="9" class="muted">Chưa có BOM.</td></tr>';
  host.querySelector('#bProf tbody').innerHTML=vis.map(({p,i})=>{const tm=profTmax(p),u=used.get(p.name);
    return `<tr${u?' style="background:#eaf6ee"':''}><td><input data-pf="${i}" data-f="name" value="${esc(p.name)}" style="width:96px"></td><td><select data-pf="${i}" data-f="kind">${['C','I','H','L','SHS','RHS','PL','KHÁC'].map(k=>`<option${k===p.kind?' selected':''}>${k}</option>`).join('')}</select></td>
      <td><input data-pf="${i}" data-f="std" value="${esc(p.std)}" style="width:110px"></td>${['h','b','tw','tf'].map(f=>`<td><input data-pf="${i}" data-f="${f}" value="${n(p[f])}" style="width:52px;text-align:right"></td>`).join('')}
      <td class="r"><b>${tm==null?'?':tm}</b></td><td><input data-pf="${i}" data-f="alias" value="${esc(p.alias)}" placeholder="vd C14B, [14b" style="width:110px"></td><td class="small">${u?esc(u.join(', ')):''}</td><td>${p.user?'<span class="chip">thêm</span>':''}</td><td><button class="sm" data-pfdel="${i}" title="Xóa dòng">✕</button></td></tr>`}).join('')||'<tr><td colspan="12" class="muted">Không có dòng phù hợp.</td></tr>';
  host.querySelector('#bProfCnt').textContent=vis.length+' / '+S.profiles.length+' dòng';
  host.querySelector('#bPipe tbody').innerHTML=S.pipes.map((p,i)=>`<tr>${['nps','dn','od','std','s40','xs','s80'].map(f=>`<td><input data-pp="${i}" data-f="${f}" value="${n(p[f])}" style="width:${f==='nps'?60:56}px;text-align:right"></td>`).join('')}<td><button class="sm" data-ppdel="${i}" title="Xóa dòng">✕</button></td></tr>`).join('')}
/* chiều dày tự điền của mối hàn (chưa xác nhận) cập nhật theo bảng */
function profRefill(){let n=0;S.welds.forEach(w=>{if(!String(w.items||'').trim())return;const a=w.thk+'|'+w.pipeOD+'|'+w.length;if(w.thkAuto)bomDimFill0(w);if(w.lenProf||w.lenOD||!String(w.length||'').trim())pipeLenFill(w);sizeFill(w);if(w.thk+'|'+w.pipeOD+'|'+w.length!==a)n++});return n}
function profAfterEdit(){const n=profRefill();refreshAll();if(n)toast('Đã cập nhật chiều dày / chiều dài tự điền của '+n+' mối hàn theo bảng','ok')}
function profSet(arr,i,f,v){const o=arr[i];if(!o)return;const numF=['h','b','tw','tf','dn','od','std','s40','xs','s80'];
  if(numF.includes(f)){v=String(v).trim();if(v!==''&&profNum(v)==null)return toast('Giá trị phải là số','err');v=v===''?null:profNum(v)}else v=String(v).trim();
  if(f==='name'&&v&&arr===S.profiles&&S.profiles.some((p,j)=>j!==i&&profKey(p.name)===profKey(v)))toast('Đã có profile tên '+v+' – dòng người dùng được ưu tiên','warn');
  if((o[f]==null?'':String(o[f]))===(v==null?'':String(v)))return;pushUndo();o[f]=v;if(arr===S.profiles)o.user=true;setTimeout(profAfterEdit,0)}
document.addEventListener('change',e=>{const t=e.target;if(!t.closest||!t.closest('#bProfCard'))return;
  if(t.dataset.pf!=null)return profSet(S.profiles,+t.dataset.pf,t.dataset.f,t.value);
  if(t.dataset.pp!=null)return profSet(S.pipes,+t.dataset.pp,t.dataset.f,t.value);
  if(t.id==='bProfKind'){profKindF=t.value;renderProf()}if(t.id==='bProfUsed'){profOnlyUsed=t.checked;renderProf()}});
document.addEventListener('input',e=>{const t=e.target;if(t.id==='bProfQ'){profFilt=t.value;renderProf()}});
document.addEventListener('click',async e=>{const t=e.target.closest&&e.target.closest('#bProfCard button');if(!t)return;profEnsure();
  if(t.dataset.pfdel!=null){const p=S.profiles[+t.dataset.pfdel];if(!p)return;pushUndo();S.profiles.splice(+t.dataset.pfdel,1);profAfterEdit();return toast('Đã xóa '+(p.name||'dòng')+' (Ctrl+Z để hoàn tác)')}
  if(t.dataset.ppdel!=null){pushUndo();S.pipes.splice(+t.dataset.ppdel,1);profAfterEdit();return}
  if(t.id==='bProfAdd'){pushUndo();S.profiles.unshift({name:'',kind:'C',std:'',h:null,b:null,tw:null,tf:null,alias:'',user:true});profFilt='';profKindF='';profOnlyUsed=false;['bProfQ'].forEach(id=>$(id)&&($(id).value=''));$('bProfKind')&&($('bProfKind').value='');$('bProfUsed')&&($('bProfUsed').checked=false);refreshAll();const f=document.querySelector('#bProf input[data-pf="0"][data-f="name"]');f&&f.focus();return}
  if(t.id==='bPipeAdd'){pushUndo();S.pipes.push({nps:'',dn:null,od:null,std:null,s40:null,xs:null,s80:null});refreshAll();return}
  if(t.id==='bProfReset'){const ok=await confirmBox('Nạp lại bảng chuẩn','Thay các dòng chuẩn (thép hình + ống) bằng số liệu gốc của app. Dòng bạn tự thêm/sửa (có nhãn "thêm") được giữ lại. Có thể Ctrl+Z.');if(!ok)return;
    pushUndo();const keep=S.profiles.filter(p=>p.user);const def=profDefault().filter(d=>!keep.some(k=>profKey(k.name)===profKey(d.name)));S.profiles=keep.concat(def);S.pipes=pipeDefault();profAfterEdit();toast('Đã nạp lại bảng chuẩn','ok')}
  if(t.id==='bProfFill'){const L=S.welds.filter(w=>String(w.items||'').trim()&&(w.thkAuto||(!String(w.thk||'').trim()&&!String(w.pipeOD||'').trim())));if(!L.length)return toast('Không có mối hàn nào cần điền (giá trị đã nhập tay được giữ nguyên)');
    pushUndo();let n=0;L.forEach(w=>{if(bomDimFill0(w))n++});refreshAll();toast('Đã điền chiều dày lớn nhất cho '+n+' / '+L.length+' mối hàn – chưa xác nhận (ô cam)','ok',5000)}});
/* Excel: tờ PROFILES */
function profXlsxSheet(H,XS){profEnsure();const T=v=>({v:v==null?'':v,s:XS.txt}),R=[];
  R.push([{v:'BẢNG CHIỀU DÀY THÉP HÌNH & ỐNG (dùng điền chiều dày lớn nhất)',s:XS.title}]);R.push([{v:(S.drawing.no||'')+'  -  JEN-AEC-TP Weld Map Generator '+APP_VERSION}]);R.push([]);
  R.push([{v:'A. CHIỀU DÀY THEO BOM',s:XS.sub}]);R.push(['Item','Tờ','Description','Size','Section','tw','tf','t max','OD','Basis / note'].map(h=>({v:h,s:H})));
  profBomRows().forEach(r=>R.push([r.item,r.sheets,r.desc,r.size,r.sec,r.tw,r.tf,r.t===''?(r.od?'':'?'):r.t,r.od,r.basis+(r.note?' – '+r.note:'')].map(T)));R.push([]);
  R.push([{v:'B. THÉP HÌNH',s:XS.sub}]);R.push(['Name','Type','Standard','h','b','tw','tf','t max','Alias','Used in BOM'].map(h=>({v:h,s:H})));const used=profUsed();
  S.profiles.forEach(p=>R.push([p.name,p.kind,p.std,p.h,p.b,p.tw,p.tf,profTmax(p),p.alias,(used.get(p.name)||[]).join(', ')].map(T)));R.push([]);
  R.push([{v:'C. ỐNG (ASME B36.10M)',s:XS.sub}]);R.push(['NPS','DN','OD','STD','SCH40','XS','SCH80'].map(h=>({v:h,s:H})));S.pipes.forEach(p=>R.push([p.nps,p.dn,p.od,p.std,p.s40,p.xs,p.s80].map(T)));
  return {name:'PROFILES',cols:[12,8,26,22,18,8,8,8,10,60],freeze:0,rows:R}}
/* ===== v2.27: Typical hàn profile – tự điền chiều dài hàn =====
   Quy tắc (sửa được ở bước B, lưu theo dự án S.weldTyp):
   I/H xung quanh = 4b + 2h − 2tw ; C xung quanh = 2h + 4b − 2tw ; L = 2(a + b) ; SHS/RHS = 2(h + b) ; ống = OD (quy tắc cũ) hoặc π×OD.
   Hai phía đều là thép hình (vd I hàn I): lấy tiết diện có chu vi NHỎ hơn (đầu thanh được hàn vào). Một phía là tấm: lấy thép hình.
   Chỉ điền khi ô chiều dài trống hoặc đang là giá trị typical (w.lenProf); số nhập tay / số DIM không bị ghi đè. */
const WT_KINDS=[['I','Dầm I (GB/T 706)'],['H','Dầm H (HW/HM/HN)'],['C','Thép chữ U / C'],['L','Thép góc L / V'],['BOX','Hộp SHS / RHS'],['pipe','Ống']];
const WT_RULES={I:[['all','Xung quanh tiết diện: 4b + 2h − 2tw'],['box','Bao ngoài: 2(h + b)'],['none','Không tự điền']],
  H:[['all','Xung quanh tiết diện: 4b + 2h − 2tw'],['box','Bao ngoài: 2(h + b)'],['none','Không tự điền']],
  C:[['all','Xung quanh tiết diện: 2h + 4b − 2tw'],['box','Bao ngoài: 2(h + b)'],['none','Không tự điền']],
  L:[['all','Xung quanh tiết diện: 2(a + b)'],['none','Không tự điền']],
  BOX:[['all','Xung quanh: 2(h + b)'],['none','Không tự điền']],
  pipe:[['od','= OD (quy tắc hiện tại)'],['pi','Chu vi π × OD'],['none','Không tự điền']]};
function wtDefault(){return {I:'all',H:'all',C:'all',L:'all',BOX:'all',pipe:'od'}}
function wtEnsure(){if(!S.weldTyp||typeof S.weldTyp!=='object')S.weldTyp=wtDefault();const d=wtDefault();for(const k in d)if(!S.weldTyp[k])S.weldTyp[k]=d[k]}
/* kích thước tiết diện của 1 dòng BOM: {kind,h,b,tw,tf,txt,src} */
function profDims(r){if(!r)return null;const txt=[r.size,r.desc].filter(Boolean);
  for(const s of txt){const g=bomGeom(s);if(!g||g.kind==='pipe'||g.kind==='PL')continue;
    if(/^(C|I|H)$/.test(g.kind)){const f=profFind(s);let p=f&&f.row;if(!p&&f&&f.amb){const hs=[...new Set(f.amb.map(x=>profNum(x.h)+'x'+profNum(x.b)+'x'+profNum(x.tw)))];if(hs.length===1)p=f.amb[0]}
      if(p&&profNum(p.h)&&profNum(p.b))return {kind:p.kind==='H'?'H':g.kind==='H'?'H':p.kind,h:profNum(p.h),b:profNum(p.b),tw:profNum(p.tw)||0,tf:profNum(p.tf)||0,txt:g.txt||p.name,src:(p.std||'bảng thép hình')+' '+p.name};
      if(g.kind==='H'){const m=String(s).toUpperCase().replace(/×/g,'X').match(/(\d+(?:\.\d+)?)\s*X\s*(\d+(?:\.\d+)?)\s*X\s*(\d+(?:\.\d+)?)\s*X\s*(\d+(?:\.\d+)?)/);if(m)return {kind:'H',h:+m[1],b:+m[2],tw:Math.min(+m[3],+m[4]),tf:Math.max(+m[3],+m[4]),txt:g.txt,src:'BOM'}}
      continue}
    const m=String(g.txt||'').toUpperCase().match(/^(L|EA|UA|V|SHS|RHS)(\d+(?:\.\d+)?)X(\d+(?:\.\d+)?)/);
    if(m)return {kind:/SHS|RHS/.test(m[1])?'BOX':'L',h:+m[2],b:+m[3],tw:g.t||0,tf:g.t||0,txt:g.txt,src:'BOM'}}
  return null}
function wtPerim(d,rule){if(!d||!rule||rule==='none')return null;const {h,b,tw}=d;
  if(d.kind==='I'||d.kind==='H')return rule==='box'?2*(h+b):4*b+2*h-2*tw;
  if(d.kind==='C')return rule==='box'?2*(h+b):2*h+4*b-2*tw;
  if(d.kind==='L'||d.kind==='BOX')return 2*(h+b);return null}
function wtFormula(d,rule){if(!d)return '';const {h,b,tw}=d;
  if(rule==='box'||d.kind==='L'||d.kind==='BOX')return `2×(${h}+${b})`;
  if(d.kind==='I'||d.kind==='H')return `4×${b}+2×${h}−2×${tw}`;if(d.kind==='C')return `2×${h}+4×${b}−2×${tw}`;return ''}
const r0=x=>Math.round(x*10)/10;
/* chiều dài typical cho 1 mối hàn */
function wtLen(w){wtEnsure();const sides=weldSides(w);if(!sides.length)return null;
  const S2=sides.map(items=>items.map(i=>{const r=bomRowX(i,w.sheet),d=profDims(r);const rule=d?S.weldTyp[d.kind]:null;const L=wtPerim(d,rule);return {i,d,L,rule}}).filter(p=>p.d));
  const all=S2.flat();if(!all.length)return null;const ok=all.filter(p=>p.L!=null);if(!ok.length)return {none:true};
  const best=ok.reduce((a,b)=>b.L<a.L?b:a);const both=S2.filter(s=>s.some(p=>p.L!=null)).length>=2;
  const secs=[...new Set(ok.map(p=>p.d.txt))];
  const basis='Typical '+best.d.txt+': '+wtFormula(best.d,best.rule)+' = '+r0(best.L)+' mm'+(both?' (2 phía đều thép hình → lấy tiết diện chu vi nhỏ hơn)':'')+(secs.length>1&&!both?' (nhiều tiết diện: '+secs.join(', ')+' → lấy nhỏ nhất)':'')+' – sửa được';
  return {len:r0(best.L),basis,sec:best.d.txt}}
function profLenFill(w){if(!w||w.lenOD)return;const can=!String(w.length||'').trim()||(w.lenProf&&!w.lengthAuto);if(!can)return;
  const t=String(w.items||'').trim()?wtLen(w):null;
  if(t&&t.len!=null){w.length=String(t.len);w.lengthBasis=t.basis;w.lenProf=true}
  else if(w.lenProf){w.length='';w.lengthBasis='';w.lenProf=false}}
function pipeLenFill(w){if(!w)return;pipeLenFillOld(w);wtEnsure();
  if(w.lenOD){const od=parseFloat(w.length);const rule=S.weldTyp.pipe;
    if(rule==='pi'&&od>0){w.length=String(r0(Math.PI*od));w.lengthBasis='Typical ống: π × OD '+od+' = '+w.length+' mm – sửa được';w.lenOD=true}
    else if(rule==='none'){w.length='';w.lengthBasis='';w.lenOD=false}
    if(w.lenProf)w.lenProf=false;return}
  profLenFill(w)}
/* bảng typical theo BOM (cho bước B và Excel) */
function wtBomRows(){wtEnsure();const seen=new Map();(S.bom||[]).forEach(b=>{if(b.nonWelded)return;const d=profDims(b);let L=null,rule=null,od=null;
  if(d){rule=S.weldTyp[d.kind];L=wtPerim(d,rule)}else{const g=bomGeom(b.size)||bomGeom(b.desc);if(g&&g.kind==='pipe'&&g.od){od=g.od;rule=S.weldTyp.pipe}}
  if(!d&&od==null)return;const k=d?d.txt:'pipe'+od;const it=b.item+(b.sheets?' (tờ '+b.sheets+')':'');
  if(seen.has(k)){seen.get(k).items.push(it);return}
  const pl=od!=null?(rule==='pi'?r0(Math.PI*od):rule==='od'?od:null):(L==null?null:r0(L));
  seen.set(k,{items:[it],sec:d?d.txt:(b.desc||b.size),kind:d?d.kind:'pipe',h:d?d.h:'',b:d?d.b:'',tw:d?d.tw:'',tf:d?d.tf:'',od:od==null?'':od,rule,formula:d?(L==null?'':wtFormula(d,rule)):(rule==='pi'?'π×'+od:rule==='od'?'= OD':''),len:pl,src:d?d.src:'bảng ống'})});
  return [...seen.values()]}
function renderWt(){const host=$('bWtCard');if(!host)return;wtEnsure();
  host.querySelector('#bWtRule tbody').innerHTML=WT_KINDS.map(([k,n])=>`<tr><td><b>${esc(n)}</b></td><td><select data-wt="${k}">${WT_RULES[k].map(([v,t])=>`<option value="${v}"${S.weldTyp[k]===v?' selected':''}>${esc(t)}</option>`).join('')}</select></td></tr>`).join('');
  const R=wtBomRows();const nW=S.welds.filter(w=>w.lenProf).length;
  host.querySelector('#bWtTab tbody').innerHTML=R.map(r=>`<tr><td>${esc(r.items.join(', '))}</td><td><b>${esc(r.sec)}</b></td><td class="r">${esc(r.h)}</td><td class="r">${esc(r.b)}</td><td class="r">${esc(r.tw)}</td><td class="r">${esc(r.tf)}</td><td class="r">${esc(r.od)}</td><td>${esc(r.formula)}</td><td class="r"><b>${r.len==null?'–':esc(r.len)}</b></td><td class="small muted">${esc(r.src)}</td></tr>`).join('')||'<tr><td colspan="10" class="muted">BOM chưa có thép hình / ống nhận ra được.</td></tr>';
  host.querySelector('#bWtCnt').textContent=nW?nW+' mối hàn đang dùng chiều dài typical':''}
document.addEventListener('change',e=>{const t=e.target;if(!t.dataset||t.dataset.wt==null)return;wtEnsure();pushUndo();S.weldTyp[t.dataset.wt]=t.value;const n=wtRefill();refreshAll();toast('Đã đổi quy tắc typical'+(n?' – cập nhật '+n+' mối hàn':''),'ok')});
function wtRefill(){let n=0;S.welds.forEach(w=>{if(!String(w.items||'').trim())return;const a=w.length;if(w.lenProf||w.lenOD||!String(w.length||'').trim())pipeLenFill(w);if(w.length!==a)n++});return n}
document.addEventListener('click',e=>{const t=e.target.closest&&e.target.closest('#bWtFill');if(!t)return;
  const L=S.welds.filter(w=>String(w.items||'').trim()&&(!String(w.length||'').trim()||w.lenProf||w.lenOD));if(!L.length)return toast('Không có mối hàn nào cần điền (chiều dài nhập tay / số DIM được giữ nguyên)');
  pushUndo();const n=wtRefill();refreshAll();toast('Đã điền chiều dài typical cho '+L.filter(w=>w.lenProf||w.lenOD).length+' mối hàn'+(n?' ('+n+' thay đổi)':''),'ok',5000)});
function wtXlsxSheet(H,XS){wtEnsure();const T=v=>({v:v==null?'':v,s:XS.txt}),R=[];
  R.push([{v:'TYPICAL WELD LENGTH BY PROFILE',s:XS.title}]);R.push([{v:(S.drawing.no||'')+'  -  JEN-AEC-TP Weld Map Generator '+APP_VERSION}]);R.push([]);
  R.push([{v:'Rules',s:XS.sub}]);WT_KINDS.forEach(([k,n])=>R.push([n,(WT_RULES[k].find(x=>x[0]===S.weldTyp[k])||[])[1]||''].map(T)));R.push([]);
  R.push(['Items','Section','h','b','tw','tf','OD','Formula','Weld length (mm)','Source'].map(h=>({v:h,s:H})));
  wtBomRows().forEach(r=>R.push([r.items.join(', '),r.sec,r.h,r.b,r.tw,r.tf,r.od,r.formula,r.len==null?'':r.len,r.src].map(T)));R.push([]);
  R.push([{v:'Welds using typical length',s:XS.sub}]);R.push(['Weld','Sheet','Item','Length','Basis'].map(h=>({v:h,s:H})));
  S.welds.filter(w=>w.lenProf||w.lenOD).forEach(w=>R.push([w.id,w.sheet,w.items,w.length,w.lengthBasis].map(T)));
  return {name:'TYPICAL WELD',cols:[26,22,8,8,8,8,8,22,14,40],freeze:0,rows:R}}
