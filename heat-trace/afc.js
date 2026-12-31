/* ================= BẢN VẼ AFC → MATERIAL TRACE THEO DIỆN TÍCH (Heat Trace 1.6.0) =================
   Thả bản vẽ AFC (PDF) vào là đọc BOM, lấy MR của Job rồi chia heat no, không cần file Weld Map và không cần nesting.
   - Tấm: diện tích L x W x QTY trừ dần vào diện tích của từng lô MR cùng độ dày. Thép hình, ống: theo chiều dài. Phụ kiện ống: theo số cái.
   - Đúng mác mới tự lấy. Mác khác (vd S355NL cho S355J2) chỉ dùng khi người dùng tick, và ghi rõ ở từng dòng.
   - Lô có STATUS = REJ trong MR không dùng.
   - Một cái nằm trọn trong một lô; chỉ cái lớn hơn khổ tấm / dài hơn cây mới được ghép từ nhiều lô.
   Heat chia theo diện tích là phân bổ tính toán, không phải ghi nhận tấm nào đã cắt thật: có ghi trên trang và trong file xuất.
   Cách chia cũ (Weld Map, nesting) không đổi: phần này chỉ chạy khi đang mở bản vẽ AFC (HT.afc). */
const AFCT=(()=>{
'use strict';
const LUUY='Heat no chia theo diện tích là phân bổ tính toán từ MR, không phải ghi nhận tấm nào đã cắt thật. Đối chiếu heat đóng trên tấm trước khi ký.';
const UNP={80:45,100:50,120:55,140:60,160:65,180:70,200:75,220:80,240:85,260:90,280:95,300:100,320:100,350:100,380:102,400:110};
const n2=v=>String(Math.round(v*100)/100),up=s=>String(s==null?'':s).toUpperCase().replace(/[×*]/g,'X').replace(/\s+/g,' ').trim();

/* ---------- mác thép ---------- */
function gset(t){const U=up(t),st=new Set();U.replace(/(^|[^\d.])(304|316|321)(L?)(?:\/(?:(?:TP|F|SS)?(304|316|321))?(L?))?(?![\d.])/g,(m,a,n,l,n1,l1)=>{st.add(n+l);if(/\//.test(m)&&(n1||l1))st.add((n1||n)+l1);return m});
  if(st.size)return {st,txt:[...st].join('/')};const q=U.match(/\b(?:Q\d{3}[A-Z]{0,3}|S\d{3}(?:J\d|JR|K\d|M|N)L?(?:\+[A-Z]+)?)(?![A-Z0-9])/g)||[],L=q.length?[...new Set(q)]:[gradeFrom(U)];return {st:null,txt:L.join('/'),k:gradeKey(L[0]),ks:L.map(gradeKey)}}
function gExact(a,b){if(a.st||b.st)return !!(a.st&&b.st&&[...a.st].some(x=>b.st.has(x)));if(!a.k||!b.k)return false;if(a.ks.length>1||b.ks.length>1)return a.ks.some(x=>b.ks.some(y=>gExact({k:x,ks:[x]},{k:y,ks:[y]})));if(a.k===b.k)return true;const [s,l]=a.k.length<b.k.length?[a.k,b.k]:[b.k,a.k];return l.startsWith(s)&&/^(N|M|AR|Z\d+)$/.test(l.slice(s.length))&&/\d$/.test(s)&&/[JK]\d$|^S\d{3}J/.test(s)}
const fy=g=>{const m=/^(?:S|Q)(\d{3})/.exec(g.k||'');return m?+m[1]:/^SS400/.test(g.k||'')?245:/^A36$/.test(g.k||'')?250:0};
/* mác có thể đề nghị thay: cùng họ, bền không thấp hơn; không bao giờ tự dùng */
function gSub(i,l){if(i.st||l.st)return !!(i.st&&l.st&&[...i.st].some(x=>[...l.st].some(y=>x.slice(0,3)===y.slice(0,3))));const a=fy(i),b=fy(l);return !!(a&&b&&b>=a)}

/* ---------- phụ kiện ống: loại, DN, SCH, áp lực, góc ---------- */
const NPSDN={};Object.entries(TR_NPS_DN).forEach(([dn,n])=>NPSDN[n]=+dn);
function fit(t){const U=up(t).replace(/COPLING/g,'COUPLING').replace(/SCH\s*8OS/g,'SCH80S').replace(/''/g,'"'),o={};
  const T=[['THREADOLET',/THREADOLET/],['WELDOLET',/WELDOLET/],['REDUCER',/REDUCER/],['TEE',/\bTEE\b/],['ELBOW',/\bELBOW\b/],['COUPLING',/COUPLING/],['PLUG',/\bPLUG\b/],['FLANGE',/FLANGE|\bWNRF\b/],['CAP',/\bCAP\b/]].find(([,r])=>r.test(U));if(!T)return null;o.type=T[0];
  const dn=[];let m=U.match(/\bDN\s*(\d+)(?:\s*X\s*(?:DN\s*)?(\d+))?/);if(m){dn.push(+m[1]);if(m[2])dn.push(+m[2])}else U.replace(/(\d+(?:[-\s.]\d\/\d|\/\d|\.\d)?)\s*"/g,(x,a)=>{const d=NPSDN[trNpsKey(a.replace(/^(\d+)\.(\d\/\d)$/,'$1-$2'))];if(d)dn.push(d);return x});
  o.dn=dn.slice(0,2).join('x');if((m=U.match(/\b(45|90|180)\s*DEG/)))o.ang=m[1];if((m=U.match(/\b(LR|SR)\b/)))o.rad=m[1];if((m=U.match(/SCH\.?\s*-?\s*(\d+|STD|XXS|XS)/)))o.sch=m[1];
  if((m=U.match(/\bCL(?:ASS)?\s*(\d{3,4})/)||U.match(/\b(\d{3,4})\s*#/)))o.cl=m[1];
  if(o.type==='FLANGE')o.f=/BLIND/.test(U)?'BLIND':/WELD\s*NECK|\bWN(RF)?\b/.test(U)?'WN':/SORF|SLIP\s*ON|\bSO\b/.test(U)?'SO':/THREADED/.test(U)?'THR':'';if(o.type==='REDUCER')o.f=/ECC/.test(U)?'ECC':'CON';
  if((m=U.match(/\bS?A\s*(403|182|105|234)\b/)))o.sp=m[1];return o}
const fitEq=(a,b)=>!!(a&&b&&a.type===b.type&&a.dn&&a.dn===b.dn&&['ang','rad','sch','cl','f','sp'].every(k=>!a[k]||!b[k]||a[k]===b[k])&&(a.type!=='FLANGE'||a.f===b.f));

/* ---------- ống: SCH và độ dày thành ---------- */
function nsch(s,nps){s=String(s||'').toUpperCase().replace(/^(\d+)S$/,'$1');const d=NPSDN[nps]||0;if(s==='STD')return d&&d<=250?'40':'STD';if(s==='XS')return d&&d<=200?'80':'XS';return s}
function wall(p){if(p.t)return p.t;const s=nsch(p.sch,p.nps),w=NPS_WT[p.nps],d=NPSDN[p.nps]||0;if(s==='40'&&w&&d<=250)return w[0];if(s==='80'&&w&&d<=200)return w[1];if(s==='XS'&&d>=250)return 12.7;if(s==='STD'&&d>=300)return 9.53;return 0}

/* ---------- dòng BOM → loại + quy cách ---------- */
const SOFT=/VITON|SF\s?-?2400|TEFLON|PTFE|RUBBER|NEOPR|FLEX[IA]|GRAPHITE|EPDM|WOOL|KLINGER|NYLON|PLASTIC|FOAM|\bPEEK\b/,BOLT=/\bBOLTS?\b|\bNUTS?\b|WASHER|SCREW|\bSTUDS?\b|ANCHOR/;
function kind(r){const U=up(r.desc),M=up(r.mat);if(!U&&r.qty==null&&!r.a&&!r.len)return {cls:'none'};if(/DELETED/.test(U))return {cls:'del'};
  if(/GASKET|SEAL RING/.test(U)&&!(/\bPLATE\b/.test(U)&&!SOFT.test(M))||SOFT.test(M)&&!/\bPLATE\b|\bPIPE\b/.test(U))return {cls:'gk'};
  if(BOLT.test(U)&&!/\bPLATE\b/.test(U))return {cls:'bolt'};if(/GRATING/.test(U))return {cls:'grating'};
  const note=[],grade=gset(r.mat||r.desc),mk=(p,o)=>({cls:'ok',p:{type:'',key:'',tk:'',t:null,W:null,L:null,len:null,a:null,b:null,od:null,nps:'',sch:'',txt:r.desc,...p,grade:grade.txt},g:grade,note,...o});let m;
  if((m=U.match(/^(?:BL|FB|FL|FLAT BAR|PL)\s*(\d+(?:\.\d+)?)\s*X\s*(\d+(?:\.\d+)?)$/))&&r.len){const t=Math.min(+m[1],+m[2]),w=Math.max(+m[1],+m[2]);return mk({type:'PL',key:'PL'+n2(t),tk:r.desc,t,W:Math.min(w,r.len),L:Math.max(w,r.len)},{alt:'FB'+w+'x'+t,name:'FLAT BAR'})}
  if(r.thk&&(r.a&&r.b||r.dia)){const c=/CHECKER|CHEQ/.test(U);return mk({type:c?'CHK':'PL',key:(c?'CHK':'PL')+n2(r.thk),tk:(c?'CHECKER PLATE ':'PL')+n2(r.thk),t:r.thk,L:r.dia||r.a,W:r.dia||r.b},{dia:r.dia})}
  const f=/SEAMLESS|\bPIPE\b/.test(U)&&!/ELBOW|FLANGE|TEE|REDUCER|COUPLING|OLET|PLUG|\bCAP\b/.test(U)?null:fit(r.desc+' '+r.mat);if(f)return mk({type:'FITTING',key:'FIT '+JSON.stringify(f),tk:r.desc},{fit:f});
  let T=U;if((m=U.match(/^(?:RSA|RUA|EA|UA|V|L)\s*-?\s*(\d.*)$/)))T='L'+m[1];else if((m=U.match(/^(?:UNP|UPN)\s*-?\s*(\d+)$/))&&UNP[m[1]])T='U'+m[1]+'X'+UNP[m[1]];else if((m=U.match(/^(?:ROD|RD|ROUND BAR|RB|Ø)\s*-?\s*Ø?(\d+(?:\.\d+)?)$/)))T='RB'+m[1];
  else if((m=U.match(/^(?:CHS|PIP)\s*-?\s*(\d.*)$/)))T='CHS '+m[1];
  else if((m=U.match(/^SHS\s*-?\s*(\d+)\s*X\s*(\d+(?:\.\d+)?)(?![\dX.])/))&&+m[2]<=+m[1]/4)T='SHS '+m[1]+'X'+m[1]+'X'+m[2];else if(/PIPE/.test(U)&&(m=U.match(/(\d+\.\d+)\s*DIA/)))T=U.replace(m[0],'OD '+m[1]+' ');
  const q=matParse(T);if(!q.key||q.type==='OTHER'||q.type==='PL'||q.type==='PIPE'&&!r.len&&!r.a&&!/SEAMLESS|WELDED|\bPIPE\b|^CHS/.test(U))return mk({type:q.type==='PL'?'PL':'OTHER',key:'',tk:r.desc});
  q.len=r.len||(r.a&&/^PIPE$/.test(q.type)?r.a:null)||q.len;if(!r.len&&r.a&&q.type==='PIPE')note.push('BOM ghi '+r.size+', lấy dài '+n2(q.len)+' mm');return mk({...q,tk:r.desc,txt:r.desc},{name:TR_TYPE_NAME[q.type]})}

/* ---------- lô MR ---------- */
const LC=new WeakMap();function lot(l){let o=LC.get(l);if(!o||o.spec!==l.spec||o.key!==l.key){o={spec:l.spec,key:l.key,g:gset(l.spec),fit:/^(PL|CHK|L|H|I|C|BOX|FB|RB)$/.test(l.type)?null:fit(l.spec),rej:/^\s*REJ/i.test(l.st||'')};if(!o.g.txt&&l.grade)o.g=gset(l.grade);LC.set(l,o)}return o}
function sect(it,l){const p=it.p,K=it.k;if(K.fit)return fitEq(K.fit,lot(l).fit);if(!p.key||!l.key)return false;if(p.type==='PIPE'){if(l.type!=='PIPE'||lot(l).fit||!(p.nps&&p.nps===l.nps||p.od&&l.od&&Math.abs(p.od-l.od)<=1))return false;return !(p.sch&&l.sch)||nsch(p.sch,p.nps)===nsch(l.sch,l.nps)}return trKeyEq(p.key,l.key)||!!(K.alt&&K.alt===l.key)}
const perOf=(p,k)=>k.fit?1:/^(PL|CHK)$/.test(p.type)?(p.L&&p.W?p.L*p.W/1e6:0):p.len?p.len/1000:0;
const unitOf=p=>/^(PL|CHK)$/.test(p.type)?'m²':/^(FITTING|OTHER)$/.test(p.type)?'cái':'m',ldim=l=>lot(l).fit?'':trLotDim(l);
const subKey=(i,l)=>(mrKhoJobs().join()||'-')+'|'+i.txt+'>'+l.txt;
const subOn=k=>!!((trEnsure().afcSub||{})[k]);

/* ---------- chia heat ---------- */
function items(){return S.bom.map((b,i)=>{const k=b.af,p=k.p;return {b,i,key:trBKey(b),k,g:k.g,p,qty:b.tot?1:Math.max(0,+b.qty||0),per:perOf(p,k)}})}
function alloc(){
  const T=trEnsure(),lots=S.mr.map(l=>({l,cap:lot(l).fit?+l.qty||0:trLotCap(l),rem:0,n:0}));lots.forEach(o=>o.rem=o.cap);const byId=new Map(lots.map(o=>[o.l.id,o])),its=items(),res=new Map();
  let ord=lots.filter(o=>!o.l.gone&&!lot(o.l).rej);if(T.mode==='heat'){const f=new Map();ord.forEach((o,i)=>{const k=o.l.key+'|'+o.l.heat;if(!f.has(k))f.set(k,i)});ord=ord.map((o,i)=>({o,i,g:f.get(o.l.key+'|'+o.l.heat)})).sort((a,b)=>a.g-b.g||a.i-b.i).map(x=>x.o)}
  const E=1e-6,frac=o=>isFinite(o.cap)?(o.cap>0?o.rem/o.cap:-1):1/(1+o.n),first=(c,a)=>{const ok=c.filter(o=>o.rem>=a-E);return !ok.length?null:T.mode==='even'?ok.reduce((x,o)=>frac(o)>frac(x)+1e-12?o:x):ok[0]};
  its.forEach(it=>{const id=T.manual[it.key];if(!id||!byId.has(id))return;const o=byId.get(id),need=it.per*it.qty,notes=['Chọn tay'];o.rem-=need;o.n+=it.qty;if(o.l.gone)notes.push('Lô không còn trong MR mới, cần xem lại');if(lot(o.l).rej)notes.push('Lô này MR ghi REJ');if(it.g.txt&&!gExact(it.g,lot(o.l).g))notes.push('Mác khác: BOM '+it.g.txt+', MR '+(lot(o.l).g.txt||'?'));res.set(it.key,{it,parts:[{o,pcs:it.qty,amt:need}],notes,manual:true,miss:0})});
  its.forEach(it=>{if(res.has(it.key))return;const notes=[...it.k.note],out=(why,x)=>res.set(it.key,{it,parts:[],notes:[why,...notes],manual:false,miss:it.qty,why,...x});
    if(!it.qty)return out('Không đọc được số lượng trong BOM');if(!it.p.key)return out('Không nhận ra quy cách vật tư');if(!it.per)return out('Không đọc được kích thước trong BOM');
    const same=lots.filter(o=>!o.l.gone&&sect(it,o.l)),live=same.filter(o=>!lot(o.l).rej),ex=[],sb=[],pend=new Map();
    ord.forEach(o=>{if(!live.includes(o))return;const g=lot(o.l).g;if(!it.g.txt||gExact(it.g,g))return ex.push(o);if(gSub(it.g,g)){const k=subKey(it.g,g);if(subOn(k))sb.push(o);else{if(!pend.has(k))pend.set(k,{k,from:it.g.txt,to:g.txt,cap:0});pend.get(k).cap+=isFinite(o.cap)?o.cap:0}}});
    const c=ex.concat(sb),x={pend:[...pend.values()],same:live.length};
    if(!c.length){const rj=same.filter(o=>lot(o.l).rej&&gExact(it.g,lot(o.l).g)),near=live.filter(o=>gSub(it.g,lot(o.l).g));return out(rj.length?'MR chỉ có lô bị loại (REJ), heat '+[...new Set(rj.map(o=>o.l.heat))].join(', '):near.length?'MR chỉ có mác '+[...new Set(near.map(o=>lot(o.l).g.txt||'?'))].join(', ')+', BOM ghi '+it.g.txt:'MR của Job không có '+(it.k.fit?'phụ kiện này':(it.p.type==='PL'?it.p.key:it.p.tk)+(it.g.txt?' '+it.g.txt:'')),x)}
    const pl=/^(PL|CHK)$/.test(it.p.type),fits=o=>pl?!(o.l.L&&o.l.W)||Math.max(o.l.L,o.l.W)>=it.p.L-1&&Math.min(o.l.L,o.l.W)>=it.p.W-1:it.k.fit||!o.l.len||o.l.len>=it.p.len-1,cf=c.filter(fits),big=!cf.length||it.b.tot;
    const parts=[],put=(o,n,a,fr)=>{o.rem-=a;o.n+=n;const q=parts.find(z=>z.o===o&&!z.fr&&!fr);if(q){q.pcs+=n;q.amt+=a}else parts.push({o,pcs:n,amt:a,fr})};let miss=0,short=0;
    const tiers=[cf,c].filter((a,i)=>a.length&&(i===0||big));let o=null;for(const t of tiers)if((o=first(t,it.per*it.qty)))break;
    if(o)put(o,it.qty,it.per*it.qty);else for(let k=0;k<it.qty;k++){let q=null;for(const t of tiers)if((q=first(t,it.per)))break;if(q){put(q,1,it.per);continue}
      if(!big){miss++;short+=it.per;continue}
      let left=it.per;const fr=[];for(const z of c){if(left<=E)break;if(z.rem<=E)continue;const a=Math.min(z.rem,left);left-=a;fr.push([z,a])}if(!fr.length){miss++;short+=it.per;continue}fr.forEach(([z,a],i)=>put(z,i?0:1,a,(i+1)+'/'+fr.length));if(left>E)short+=left}
    if(big&&!it.b.tot&&parts.length){const d=[...new Set(c.map(o=>trLotDim(o.l)).filter(Boolean))].slice(0,3).join(', ');notes.push((pl?'Lớn hơn khổ tấm MR ':'Dài hơn cây MR ')+d+', phải nối')}
    if(parts.some(p=>p.fr))notes.push('Ghép từ nhiều lô: '+parts.filter(p=>p.fr).map(p=>p.fr+' = '+trR(p.amt,2)+' '+unitOf(it.p)).join('; '));
    if(short>E)notes.unshift('Thiếu '+trR(short,2)+' '+unitOf(it.p)+(miss?' ('+miss+' cái chưa có heat)':'')+': MR không đủ');
    if(it.p.type==='PIPE'&&it.p.t){const w=[...new Set(parts.map(p=>wall(p.o.l)).filter(w=>w&&Math.abs(w-it.p.t)>0.3))];if(w.length)notes.push('Dày thành khác: BOM '+it.p.t+', MR '+w.join(', '))}
    if(!it.g.txt)notes.push('BOM không ghi mác');
    res.set(it.key,{it,parts,notes,manual:false,miss,short,why:short>E?'Thiếu vật tư':'',...x})});
  return {items:its,res,lots,afc:true,nest:{on:false,groups:[],sheets:[],unmatched:[],rest:new Map(),nItems:0,nNoLot:0,other:[],bad:[]}}}
/* ghi chú của từng lô dùng: mác thay, trạng thái MR */
const lotNote=(it,l)=>{const o=[],g=lot(l).g;if(it.g.txt&&!gExact(it.g,g))o.push('Mác thay: BOM '+it.g.txt+', MR '+g.txt);if(l.st&&/K\s*MRIR|PENDING/i.test(l.st))o.push('MR ghi trạng thái '+l.st);return o};

/* ---------- dòng Material Trace ---------- */
const dimOf=(it)=>{const p=it.p;return it.k.fit?'':/^(PL|CHK)$/.test(p.type)?(it.k.dia?'Ø'+n2(it.k.dia)+'x'+n2(p.t):n2(p.L)+'x'+n2(p.W)+'x'+n2(p.t)):p.len?'L='+n2(p.len):''};
function rows(A){A=A||alloc();const T=S.trace,out=[];A.items.forEach(it=>{const a=A.res.get(it.key),p=it.p,pp=/^(PIPE|FITTING)$/.test(p.type)&&/^P\d/.test(it.b.item);
  const base={namePart:T.namePart||S.drawing.title||'',dwg:S.drawing.no||'',section:pp?'PIPING':T.section||'STRUCTURE',rev:S.drawing.rev||'',item:it.b.item,type:it.k.name||TR_TYPE_NAME[p.type]||it.b.desc,dim:dimOf(it),mat:it.b.material||it.g.txt,tk:p.tk||'',it},M=new Map();
  a.parts.forEach(x=>{const l=x.o.l,k=x.fr?x.fr+l.id:[l.heat,l.cert,l.mrir].join('|');const q=M.get(k);if(q){q.pcs+=x.pcs;q.amt+=x.amt}else M.set(k,{...x})});
  M.forEach(x=>out.push({...base,heat:x.o.l.heat,cert:x.o.l.cert,mrir:x.o.l.mrir,qty:it.b.tot?'-':x.fr?'1 (phần '+x.fr+')':x.pcs,amt:x.amt,lot:x.o.l,note:lotNote(it,x.o.l).concat(a.notes).join('; '),manual:a.manual}));
  if(!a.parts.length||a.miss)out.push({...base,heat:'',cert:'',mrir:'',qty:it.b.tot?'-':a.parts.length?a.miss:it.qty||'?',amt:it.per*(a.parts.length?a.miss:it.qty),note:a.notes.join('; '),miss:true})});return out}
/* gộp theo quy cách + mác: cần bao nhiêu, MR có bao nhiêu */
function groups(A){const m=new Map();A.items.forEach(it=>{const a=A.res.get(it.key),k=(it.k.fit?'Phụ kiện ống':it.k.alt?it.p.key:/^(PL|CHK)$/.test(it.p.type)?it.p.key||it.p.tk||(it.b.desc||'?').replace(/\|/g,'/'):it.p.tk||'?')+'|'+it.g.txt;let g=m.get(k);if(!g)m.set(k,g={sec:k.split('|')[0],grade:it.g.txt,u:unitOf(it.p),its:[],need:0,got:0,heats:new Set(),lots:new Map(),why:new Map(),pend:new Map(),miss:[],sub:0,t:+it.p.t||0,ty:it.k.fit?3:/^(PL|CHK)$/.test(it.p.type)?0:it.p.type==='PIPE'?2:1});
  g.its.push(it);g.need+=it.per*it.qty;a.parts.forEach(p=>{g.got+=p.amt;g.heats.add(p.o.l.heat);if(isFinite(p.o.cap))g.lots.set(p.o.l.id,p.o.cap);if(it.g.txt&&!gExact(it.g,lot(p.o.l).g))g.sub++});if(!a.parts.length||a.miss||a.short>1e-6){g.miss.push(it);if(a.why)g.why.set(a.why,(g.why.get(a.why)||0)+1)}(a.pend||[]).forEach(p=>g.pend.set(p.k,p))});
  return [...m.values()].map(g=>({...g,cap:[...g.lots.values()].reduce((a,b)=>a+b,0)})).sort((a,b)=>a.ty-b.ty||a.t-b.t||a.sec.localeCompare(b.sec,'vi',{numeric:true}))}
/* Job khác trong MR có đúng quy cách, đúng mác (chỉ báo, không tự lấy) */
function elsewhere(it){const R=MRK.cache;if(!R||!R.G)return '';const mine=new Set(mrKhoJobs()),o=[];R.G.forEach(g=>{if(!g.key||mine.has(g.key))return;const L=g.lots.filter(l=>!lot(l).rej&&sect(it,l)&&gExact(it.g,lot(l).g));if(L.length)o.push(g.key+' ('+L.slice(0,2).map(l=>trR(l.qty,1)+' '+(l.unit||'')+' '+ldim(l)).join(', ')+(L.length>2?'…':'')+')')});return o.slice(0,3).join('; ')}

/* ---------- đọc bản vẽ ---------- */
function gaps(all){const m=new Map();all.forEach(r=>{const x=/^([A-Z]*)-?(\d+)/.exec(r.item);if(x){if(!m.has(x[1]))m.set(x[1],new Set());m.get(x[1]).add(+x[2])}});const o={ok:[],miss:[]};m.forEach((s,p)=>{if(s.size<3)return;const a=[...s].sort((x,y)=>x-y),lo=a[0]<=3?1:a[0],hi=a[a.length-1];const g=[];for(let i=lo;i<=hi;i++)if(!s.has(i))g.push(i);if(g.length>s.size)return;o.ok.push(p+lo+'–'+p+hi);g.forEach(i=>o.miss.push(p+i))});return o}
async function open(buf,name,say){
  if(!window.BanVe||!window.BangAfc)throw new Error('chưa tải được phần đọc bản vẽ, mở tool từ trang chủ Weld Map');
  const u=buf instanceof Uint8Array?buf:new Uint8Array(buf);const P=(await BanVe.readPages(name,u,{say:(n,t)=>{prog(.05+.75*n/t,'Đang đọc trang '+n+'/'+t);if(say)say('Đang đọc trang '+n+'/'+t)},vec:BangAfc.maybe})).pages;
  if(P.every(p=>p.scanned))throw new Error('bản vẽ này là ảnh scan, không có chữ để đọc BOM. Dùng PDF xuất từ phần mềm vẽ');
  prog(.85,'Đang tách BOM…');await new Promise(r=>setTimeout(r,20));
  const T=BangAfc.read(P),eng=await BanVe.engine();let E=[];try{E=(await BanVe.bomOf(P,name)).rows}catch(e){console.warn(e)}
  const tb=P.map(p=>p.tb||eng.titleBlock(p)),top=f=>{const c={};tb.forEach(t=>{const v=t&&t[f];if(v)c[v]=(c[v]||0)+1});return Object.keys(c).sort((a,b)=>c[b]-c[a])[0]||''},sh=new Map(P.map((p,i)=>[p.page,(tb[i]&&tb[i].sheet)||p.page]));
  /* bảng đọc theo ô kẻ là chính; trang nào không có bảng kẻ ô thì lấy theo lõi đọc AFC cũ; cả hai cùng đọc được thì so với nhau */
  const mine=new Map();T.rows.forEach(r=>{const k=r.page+'|'+r.item;if(!mine.has(k))mine.set(k,[]);mine.get(k).push(r)});const pg=new Set(T.rows.map(r=>r.page)),R=T.rows.slice(),diff=[];
  E.forEach(e=>{const mk=String(e.item).replace(/^.*-(?=[A-Z]*\d+[A-Z]?$)/,''),m=mine.get(e.page+'|'+mk)||mine.get(e.page+'|'+e.item);if(m){if(m.length===1&&e.qty!=null&&(e.a||e.len)){const r=m[0],d=[];const ne=(x,y)=>Math.abs((x||0)-(y||0))>.01;if(r.qty!=null&&ne(r.qty,e.qty))d.push('QTY '+r.qty+' / '+e.qty);if((r.a||r.b)&&e.a&&(ne(r.a,e.a)||ne(r.b,e.b)))d.push('cỡ '+r.b+'x'+r.a+' / '+e.b+'x'+e.a);if(r.len&&e.len&&ne(r.len,e.len))d.push('dài '+r.len+' / '+e.len);if(r.thk&&e.thk&&ne(r.thk,e.thk))d.push('dày '+r.thk+' / '+e.thk);if(d.length)diff.push(r.item+' (tờ '+sh.get(r.page)+'): '+d.join(', '))}return}
    const del=/DELETED/i.test(e.desc);if(pg.has(e.page)&&!del&&!(e.qty!=null&&(e.a||e.len||e.dia)))return;R.push({item:mk,sub:0,desc:e.desc,qty:e.qty,size:e.a?e.b+'X'+e.a:e.len?String(e.len):'',unit:e.unit,mat:e.mat,page:e.page,thk:e.thk,a:e.a,b:e.b,dia:e.dia,len:e.len,old:1})});
  if(!R.length)throw new Error('không thấy bảng vật tư (MTO / BOM) trong bản vẽ này');
  const cnt={};R.forEach(r=>{const k=r.item;cnt[k]=cnt[k]||new Set();cnt[k].add(r.page)});
  const bom=[],skip=[];R.forEach(r=>{const k=kind(r);if(k.cls==='none')return;r.sheet=sh.get(r.page);if(k.cls!=='ok')return skip.push({...r,cls:k.cls});
    const tot=r.qty==null&&k.p.type==='PIPE'&&!!r.len;if(tot)k.note.push('BOM ghi tổng chiều dài');
    const b={item:r.item,desc:r.desc,qty:tot?'':r.qty==null?0:r.qty,tot,size:r.thk&&(r.a||r.dia)?'PL'+n2(r.thk)+(r.dia?' Ø'+n2(r.dia):'x'+n2(r.b)+'x'+n2(r.a)):r.size,spec:'',material:r.mat,sheets:cnt[r.item].size>1?String(r.sheet):'',nonWelded:false,src:'AFC tờ '+r.sheet,af:k};
    if(bom.some(x=>trBKey(x)===trBKey(b)))b.sheets=(b.sheets||r.sheet)+(r.sub?'.'+r.sub:'.'+(bom.filter(x=>x.item===b.item).length+1));bom.push(b)});
  const fr=BanVe.revOf(name),br=top('rev');
  return {bom,skip,diff,tables:T.tables,gap:gaps(R),name,pages:P.length,scan:P.filter(p=>p.scanned).length,bomPages:[...new Set(R.map(r=>sh.get(r.page)))].sort((a,b)=>a-b),old:R.filter(r=>r.old&&!/DELETED/i.test(r.desc)).length,no:BanVe.dwgOf(name)||top('drawingNo'),rev:fr||br,revBad:fr&&br&&fr!==br?br:'',title:top('title'),project:top('project')}}
async function load(buf,name,say){
  if(HT.afcBusy)return false;HT.afcBusy=true;box();try{const R=await open(buf,name,say);const T=trEnsure();
    HT.next={file:name,job:'',id:''};HT.afcLoading=R;loadWM({bom:R.bom,welds:[],drawing:{no:R.no,rev:R.rev,fileName:name,title:R.title,project:R.project,pages:R.pages}},name);
    MRN.q=(MRN.q||Promise.resolve()).then(job).catch(e=>console.error(e));toast(`AFC: ${R.bom.length} item cần heat, ${R.skip.length} dòng không chia heat`,'ok');return true}
  catch(e){console.error(e);HT.afcErr='Không đọc được '+name+': '+(e.message||e)+'.';toast(HT.afcErr,'err',9000);return false}finally{HT.afcBusy=false;prog(0,'');refreshAll()}}
/* danh sách Job trong MR mới nhất (để chọn Job và để chỉ ra Job khác có vật tư) */
async function job(){if(!HT.afc||!khoOn()||!MRN.best)return;try{const r=await mrnOpen(MRN.best);const old=mrKhoJobs().filter(j=>{const u=mrBy()[j];return u&&u.k===r.k&&S.mr.some(l=>l.src==='kho'&&(l.job||'')===j&&l.st===undefined)});if(old.length)mrSwap(old,r)/* lô nhớ từ bản cũ chưa có trạng thái REJ */}catch(e){console.warn(e)}refreshAll()}
const jenOfDw=()=>jenOf(S.drawing.no)||jenOf(HT.wmFile)||S.drawing.no;
const jobKnown=()=>((trEnsure().jenJob)||{})[jenOfDw()]||'';
async function setJob(k){const T=trEnsure();T.jenJob={...(T.jenJob||{}),[jenOfDw()]:k};save();if(!mrKhoJobs().includes(k)||mrKhoJobs().length>1)await mrTake(k);refreshAll()}

/* ---------- xuất Excel ---------- */
async function exportX(){try{const T=trEnsure();prog(.4,'Đang tạo Material Trace…');const A=alloc(),L=rows(A),F=HT.afc,H=XS.hdr,R=[],J=mrKhoJobs(),by=S.mr.some(l=>l.src==='kho')?mrBy():{},mr=J.map(j=>(by[j]||{}).file+' (Job '+j+')').join(', ')||'lô nhập tay';
  const subs=Object.keys(T.afcSub||{}).filter(k=>T.afcSub[k]&&k.split('|')[0]===(J.join()||'-')).map(k=>k.split('|')[1].replace('>',' ← ')),used=L.some(r=>/Mác thay/.test(r.note));
  R.push([{v:'MATERIAL TRACEABILITY LIST',s:XS.title},'','','','','','','','',{v:'Doc. No. :',s:XS.bold},{v:T.docNo||''}]);R.push([{v:'Chia heat theo diện tích từ MR. '+LUUY,s:XS.sub},'','','','','','','','',{v:'Rev.:',s:XS.bold},{v:T.docRev||''}]);
  R.push([{v:'Project :',s:XS.bold},'',{v:T.project||S.drawing.project||''},'','','','','','',{v:'Page : ',s:XS.bold},{v:''}]);R.push([{v:'Job No. :',s:XS.bold},'',{v:T.jobNo||''}]);R.push([{v:'Product Code',s:XS.bold},'',{v:T.productCode||''}]);R.push(TRACE_HEAD.map(h=>({v:h,s:H})));
  L.forEach(r=>R.push([r.namePart,r.dwg,r.section,r.rev,/^\d+$/.test(r.item)?+r.item:r.item,r.type,r.dim,r.mat,r.tk,r.heat,r.cert,r.mrir,r.qty,r.note].map((c,i)=>({v:c,s:i>=9&&i<=11&&!r.heat?XS.red:i===13?XS.wrap:i===4||i===3||i===12?XS.ctr:XS.txt}))));
  const no=A.items.filter(it=>{const a=A.res.get(it.key);return !a.parts.length||a.miss||a.short>1e-6}),nh=A.items.filter(it=>A.res.get(it.key).parts.length).length;
  R.push([]);R.push([{v:`TOTAL: ${A.items.length} ITEM / ${L.length} DÒNG – ${nh} item có heat, ${A.items.length-nh} item chưa có heat (xem sheet "Chưa có heat")`,s:XS.bold}]);
  R.push([{v:`MR: ${mr}. Bản vẽ: ${F.name}. Tấm tính theo diện tích L x W x QTY, thép hình và ống theo chiều dài, không tính hao hụt cắt; hệ số dùng tấm ${T.plUse}%, thép hình ${T.lenUse}%.`,s:XS.sub}]);
  R.push([{v:used?'Mác thay do người dùng chọn: '+subs.join('; ')+' (BOM ← MR). Cần có chấp thuận thay vật tư.':'Chỉ lấy lô đúng mác ghi trên BOM.',s:XS.sub}]);
  /* theo diện tích */
  const G=groups(A),D=[[{v:'CHIA HEAT THEO DIỆN TÍCH',s:XS.title}],[{v:LUUY,s:XS.sub}],['Quy cách','Mác BOM','Đơn vị','Số item','Cần','Đã chia','Các lô dùng có','Heat No.','Tình trạng'].map(h=>({v:h,s:H}))];
  G.forEach(g=>D.push([g.sec,g.grade,g.u,g.its.length,trR(g.need,3),trR(g.got,3),g.cap?trR(g.cap,3):'',[...g.heats].join(', '),state(g)].map((c,i)=>({v:c,s:i===7||i===8?XS.wrap:XS.txt}))));
  D.push([]);const h2=D.length;D.push(['Item','Tờ','Mô tả (AFC)','Mác BOM','Quy cách','Kích thước','QTY','Đơn vị','1 cái','Tổng','Heat No.','Mác MR','MRIR','Khổ MR','Lấy từ lô này'].map(h=>({v:h,s:H})));
  L.forEach(r=>{const it=r.it;D.push([it.b.item,it.b.src.replace(/^AFC tờ /,''),it.b.desc,it.b.material,it.p.tk,r.dim,it.b.tot?'-':it.qty,unitOf(it.p),trR(it.per,4),trR(it.per*it.qty,4),r.heat,r.lot?lot(r.lot).g.txt:'',r.mrir,r.lot?ldim(r.lot):'',r.heat?trR(r.amt,4):''].map((c,i)=>({v:c,s:i===10&&!r.heat?XS.red:XS.txt})))});
  const N=[[{v:'ITEM CHƯA CÓ HEAT',s:XS.title}],[{v:'Cột cuối chỉ để tham khảo: Job khác trong MR có đúng quy cách và đúng mác. Công cụ không tự lấy của Job khác.',s:XS.sub}],['Item','Tờ','Mô tả (AFC)','Mác BOM','Kích thước','QTY','Cần','Đơn vị','Lý do','Job khác có'].map(h=>({v:h,s:H}))];
  no.forEach(it=>{const a=A.res.get(it.key),q=a.parts.length?a.miss:it.qty;N.push([it.b.item,it.b.src.replace(/^AFC tờ /,''),it.b.desc,it.b.material,dimOf(it),it.b.tot?'-':q||'?',trR(a.parts.length?a.short:it.per*it.qty,3),unitOf(it.p),a.parts.length?a.notes[0]:a.why,elsewhere(it)].map((c,i)=>({v:c,s:i>=8?XS.wrap:XS.txt})))});
  const CL={gk:'Gasket, vật liệu phi kim loại',bolt:'Bu lông, đai ốc, vòng đệm',grating:'Grating',del:'Đã xóa trên AFC'},K=[[{v:'DÒNG BOM KHÔNG CHIA HEAT',s:XS.title}],[],['Item','Tờ','Mô tả (AFC)','QTY','Kích thước','Vật liệu','Nhóm'].map(h=>({v:h,s:H}))];F.skip.slice().sort((a,b)=>Object.keys(CL).indexOf(a.cls)-Object.keys(CL).indexOf(b.cls)).forEach(r=>K.push([r.item,r.sheet,r.desc.replace(/^-\s*/,''),r.qty==null?'':r.qty,r.size,r.mat,CL[r.cls]].map(c=>({v:c,s:XS.txt}))));
  const U=[[{v:'MR – SỬ DỤNG THEO LÔ',s:XS.title}],[],['MRIR No.','No.','Quy cách (MR)','Mác','Khổ / dài','Đơn vị','SL nhận','Heat No.','Cert No.','Tính theo','Có','Đã chia','% đã chia','Item dùng'].map(h=>({v:h,s:H}))],um=new Map();A.res.forEach(a=>a.parts.forEach(p=>{if(!um.has(p.o.l.id))um.set(p.o.l.id,[]);um.get(p.o.l.id).push(a.it.b.item+(p.fr?' (phần)':p.pcs!==a.it.qty?' ('+p.pcs+')':''))}));
  A.lots.filter(o=>um.has(o.l.id)).forEach(o=>{const l=o.l,f=isFinite(o.cap);U.push([l.mrir,l.no,l.spec,lot(l).g.txt,ldim(l),l.unit,l.qty,l.heat,l.cert,lot(l).fit?'cái':unitOf(l),f?trR(o.cap,3):'',f?trR(o.cap-o.rem,3):'',f&&o.cap?trR((o.cap-o.rem)/o.cap*100,1)+'%':'',um.get(l.id).join(', ')].map((c,i)=>({v:c,s:i===13||i===2?XS.wrap:XS.txt})))});
  const blob=await makeXlsx([{name:'Material Trace',sel:true,cols:[18,20,12,6,8,14,18,16,20,18,26,20,11,46],freeze:7,rows:R,heights:{0:22,5:30},printTitles:'6:$6'},{name:'Theo diện tích',cols:[18,16,30,14,18,18,14,24,34,12,18,12,18,14,14],freeze:4,rows:D,heights:{[h2]:18}},{name:'Chưa có heat',cols:[8,6,30,12,20,8,10,8,40,46],freeze:4,rows:N},{name:'Không chia heat',cols:[8,6,46,8,14,40,28],freeze:4,rows:K},{name:'MR usage',cols:[18,18,42,14,14,8,8,18,26,9,10,10,10,60],freeze:4,rows:U}]);
  const name=`${fileBase()}_MATERIAL_TRACE_theo-dien-tich.xlsx`;await download(blob,name);prog(0,'Đã xuất Material Trace');toast('Đã xuất '+name+(no.length?` (${no.length} item chưa đủ heat)`:''),no.length?'warn':'ok',7000);return blob}
  catch(e){console.error(e);prog(0,'Lỗi');toast('Xuất Material Trace lỗi: '+(e.message||e),'err',8000)}}

/* ---------- giao diện ---------- */
function state(g){if(!g.miss.length)return g.sub?'Đủ, dùng mác thay':'Đủ';const w=[...g.why].map(([k,n])=>k+(g.why.size>1?' ('+n+' item)':'')).join('; ');return g.miss.length<g.its.length?g.miss.length+' item chưa có: '+w:w}
function box(){const el=$('afcInfo');if(!el)return;const F=HT.afc;$('sA').className='step'+(F?' ok':'');$('afcDrop').classList.toggle('busy',!!HT.afcBusy);
  if(HT.afcBusy){el.innerHTML='<div class="muted">Đang đọc bản vẽ…</div>';return}const err=HT.afcErr?`<div class="err">${esc(HT.afcErr)}</div>`:'';
  $('bTraceA').style.display=$('afcX').style.display=F?'':'none';if(!F){el.innerHTML=err;return}
  const A=alloc(),G=groups(A),n={PL:0,TH:0,PIPE:0,FIT:0};A.items.forEach(it=>n[it.k.fit?'FIT':/^(PL|CHK)$/.test(it.p.type)?'PL':it.p.type==='PIPE'?'PIPE':'TH']++);const sk=c=>F.skip.filter(r=>r.cls===c).length,ok=A.items.filter(it=>{const a=A.res.get(it.key);return a.parts.length&&!a.miss&&!(a.short>1e-6)}).length;
  const J=mrKhoJobs(),kn=jobKnown(),R=MRK.cache,keys=R&&R.G?[...R.G.values()].filter(g=>g.key&&g.lots.length).map(g=>g.key).sort((a,b)=>a.localeCompare(b,'vi',{numeric:true})):J,sel=J.length===1?J[0]:'';
  const P=new Map();G.forEach(g=>g.pend.forEach(p=>{let q=P.get(p.k);if(!q)P.set(p.k,q={...p,n:0});q.n+=g.its.filter(it=>(A.res.get(it.key).pend||[]).some(z=>z.k===p.k)&&!A.res.get(it.key).parts.length).length}));const T=trEnsure(),pre=(J.join()||'-')+'|',on=Object.keys(T.afcSub||{}).filter(k=>T.afcSub[k]&&k.startsWith(pre));
  el.innerHTML=err+`<div>📐 <b>${esc(F.name)}</b> · BOM ở tờ ${esc(MRPDF._core.rangeTxt(F.bomPages))}</div>
   <div>Cần heat <b>${A.items.length}</b> item: ${[[n.PL,'tấm'],[n.TH,'thép hình'],[n.PIPE,'ống'],[n.FIT,'phụ kiện ống']].filter(x=>x[0]).map(x=>x[0]+' '+x[1]).join(', ')}. <span class="muted">Không chia: ${[[sk('gk'),'gasket'],[sk('bolt'),'dòng bu lông'],[sk('grating'),'grating'],[sk('del'),'đã xóa']].filter(x=>x[0]).map(x=>x[0]+' '+x[1]).join(', ')||'không có'}.</span></div>
   ${F.gap.miss.length?`<div class="warn">Số mục không thấy trong BOM: <b>${esc(F.gap.miss.slice(0,30).join(', '))}${F.gap.miss.length>30?'…':''}</b>. Xem lại bản vẽ.</div>`:F.gap.ok.length?`<div class="muted">Đọc đủ số mục ${esc(F.gap.ok.join(', '))}.</div>`:''}
   ${F.diff.length?`<div class="warn">Hai cách đọc BOM ra khác nhau, xem lại: ${esc(F.diff.slice(0,8).join('; '))}${F.diff.length>8?'…':''}</div>`:''}${F.revBad&&String(F.revBad).replace(/^0+(?=.)/,'')!==String(F.rev).replace(/^0+(?=.)/,'')?`<div class="warn">Tên file ghi Rev ${esc(F.rev)}, khung tên ghi Rev ${esc(F.revBad)}.</div>`:''}${F.scan?`<div class="warn">${F.scan} trang là ảnh scan, không đọc được chữ.</div>`:''}
   <div class="row"><label>Job trong MR<select id="afcJob"><option value="">${J.length>1?esc(J.join(', ')):'(chọn Job)'}</option>${keys.map(k=>`<option${k===sel?' selected':''}>${esc(k)}</option>`).join('')}</select></label>${sel&&!wmJob().key?`<button class="sm" data-afcjob="${esc(sel)}">Đúng, ${esc(jenOfDw())} thuộc ${esc(sel)}</button>`:''}</div>
   ${S.mr.length?`<div style="margin-top:4px"><b class="${ok===A.items.length?'':'warn'}">${ok}/${A.items.length} item có đủ heat</b></div>`:'<div class="warn">Chưa có MR: chọn Job ở trên hoặc lấy MR ở mục 3.</div>'}
   ${P.size||on.length?`<div class="afcSub">${on.map(k=>{const [a,b]=k.slice(pre.length).split('>');return `<label class="chk"><input type="checkbox" data-afcsub="${esc(k)}" checked> <span>Đang dùng MR mác <b>${esc(b)}</b> thay cho <b>${esc(a)}</b></span></label>`}).join('')}${[...P.values()].filter(p=>p.n).map(p=>`<label class="chk"><input type="checkbox" data-afcsub="${esc(p.k)}"> <span>Cho dùng MR mác <b>${esc(p.to)}</b> thay cho <b>${esc(p.from)}</b> (${p.n} item đang chưa có heat)</span></label>`).join('')}<div class="muted small">Mặc định chỉ lấy đúng mác. Tick khi việc thay mác đã được chấp thuận; từng dòng trong file xuất sẽ ghi "Mác thay".</div></div>`:''}
   ${S.mr.length?`<details class="afcG"${HT.afcOpen===false?'':' open'}><summary class="small">Cần và có theo từng quy cách</summary><div class="scroll" style="max-height:300px"><table class="mini"><thead><tr><th>Quy cách</th><th>Mác BOM</th><th class="r">Item</th><th class="r">Cần</th><th class="r">Các lô dùng có</th><th>Heat No.</th><th>Tình trạng</th></tr></thead><tbody>${G.map(g=>`<tr><td><b>${esc(g.sec)}</b></td><td>${esc(g.grade)}</td><td class="r">${g.its.length}</td><td class="r nw">${g.need?trR(g.need,2)+' '+g.u:'–'}</td><td class="r nw">${g.cap?trR(g.cap,2)+' '+g.u:'–'}</td><td class="mono">${esc([...g.heats].join(', ')||'–')}</td><td class="${g.miss.length?'warn':''}">${esc(state(g))}</td></tr>`).join('')}</tbody></table></div></details>`:''}
   <div class="muted small">${LUUY}</div>`}
function clear(){HT.afc=null;HT.afcErr='';HT.wm=null;HT.wmFile='';S.bom=[];S.welds=[];S.drawing={no:'',rev:'',title:'',pages:1};S.weldMap={};S._tb=null;refreshAll()}
async function take(f){HT.afcErr='';if(!/\.pdf$/i.test(f.name)){HT.afcErr='Cần bản vẽ AFC dạng PDF.';return box()}if((S.welds.length||HT.wm&&!HT.afc)&&!(await confirmBox('Dùng bản vẽ AFC','Đang mở file Weld Map. Chuyển sang chia heat theo diện tích từ bản vẽ AFC này? File Weld Map trong Kho Job không bị đổi.','Dùng AFC')))return;
  const b=new Uint8Array(await f.arrayBuffer());if(window.BanVeChung)BanVeChung.keep(f.name,b.slice());await load(b,f.name)}
function init(){const d=$('afcDrop');['dragenter','dragover'].forEach(e=>d.addEventListener(e,x=>{x.preventDefault();d.classList.add('on')}));['dragleave','drop'].forEach(e=>d.addEventListener(e,x=>{x.preventDefault();d.classList.remove('on')}));
  d.addEventListener('drop',e=>{const fs=[...((e.dataTransfer||{}).files||[])];if(fs.length>1)toast('Mỗi lần một bản vẽ, lấy file đầu: '+fs[0].name,'warn');if(fs[0])take(fs[0])});$('afcFile').onclick=async()=>{const f=await pickFile('.pdf');if(f)take(f)};$('afcX').onclick=clear;$('bTraceA').onclick=()=>$('bTrace').click();
  $('afcInfo').addEventListener('change',e=>{const k=e.target.dataset.afcsub;if(k){const T=trEnsure();T.afcSub={...(T.afcSub||{}),[k]:e.target.checked?1:0};refreshAll()}if(e.target.id==='afcJob'&&e.target.value)MRN.q=(MRN.q||Promise.resolve()).then(()=>setJob(e.target.value)).catch(x=>toast(x.message||String(x),'err',8000))});
  $('afcInfo').addEventListener('click',e=>{const k=e.target.dataset.afcjob;if(k)setJob(k)});$('afcInfo').addEventListener('toggle',e=>{if(e.target.className==='afcG')HT.afcOpen=e.target.open},true);
  window.HTAFC=async(rec,say)=>{HT.afcErr='';return load(await rec.data.arrayBuffer(),rec.name,say)};box()}
return {alloc,rows,exportX,box,init,jobKnown,open,kind,gset,fit,fitEq,groups,load}})();
