/* ===== v2.57: ĐỌC ĐỦ MỌI WPS TRONG DANH MỤC "Welding Procedures for Structure / Piping" (yêu cầu của người dùng, 12/2026) =====
   - Tiêu đề cột chia nhiều dòng ("WPS / Number", "Rev. / No.") và có ô gộp ("Base metal" trùm Grade, Thickness, DN): bản trước không nhận ra
     bảng nên cả danh mục bị bỏ qua, chỉ còn các trang WPS chi tiết. Nay nhận bảng theo cột số WPS, rồi ghép chữ tiêu đề phía trên từng cột.
   - Ô ghi chung hai dòng "CJP: 3~20 mm" và "PJP & FW: All sizes": dòng CJP là Groove, dòng PJP & FW là Fillet; cột DN cũng vậy.
   - Trang WPS chi tiết: dải ghi sau chữ "Mối hàn ngấu hoàn toàn", tư thế hàn, dấu ≥ nằm sau chữ khác.
   Vẫn chỉ lấy chữ CÓ trong PDF; ô nào trống thì báo thiếu. */
(function(){
const NFC=s=>String(s==null?'':s).normalize('NFC');
wpsPdfItems=(o=>async function(){const r=await o.apply(this,arguments);r.forEach(t=>{t.s=NFC(t.s)});return r})(wpsPdfItems);
/* "Mối hàn ngấu hoàn toàn ≥ 600 mm", "CJP: ≥3 mm", "CJP: 3 mm" */
wpsPdfRange=(o=>function(s){let t=NFC(s).replace(/^.*?(?:hoàn\s*toàn|hàn\s*góc|một\s*phần)\s*(?=[≥≤<>\d]|all|un|n\/a|not)/i,'').replace(/^\s*(?:CJP|PJP(?:\s*&\s*FW)?|FW)\s*:\s*/i,'').trim();
  const r=o.call(this,t);if(r&&(r[0]!=null||r[1]!=null))return r;const m=/(?:≥|>=)\s*(\d+(?:[.,]\d+)?)/.exec(t);if(m)return [+m[1].replace(',','.'),null];
  const e=/^(\d+(?:[.,]\d+)?)\s*mm$/i.exec(t);if(e){const v=+e[1].replace(',','.');return [v,v]}return r})(wpsPdfRange);
/* tách ô hai dòng CJP / PJP & FW */
function two(s){const t=NFC(s).replace(/\s+/g,' ').trim(),i=t.search(/\b(?:PJP|FW)\b[^:]{0,12}:/i),a=(i<0?t:t.slice(0,i)).replace(/^CJP\s*:?\s*/i,'').trim(),b=i<0?'':t.slice(i).replace(/^[^:]*:\s*/,'').trim();return [a,b]}
wpsPdfRow=(o=>function(r,page,sec){r={...r};
  if(/\b(?:CJP|PJP|FW)\b[^:]{0,12}:/i.test(NFC(r.groove))){const only=/^\s*CJP/i.test(r.groove),g=two(r.groove);r.groove=g[0];if(!r.fillet)r.fillet=g[1]||(only?'N/A':'')}
  if(/\b(?:CJP|PJP|FW)\b[^:]{0,12}:/i.test(NFC(r.od))){const q=two(r.od);r.od=q[0];if(q[1])r.rem=[r.rem,'PJP & FW OD: '+q[1]].filter(Boolean).join('; ')}
  r.proc=String(r.proc||'').replace(/\s*&\s*/g,' & ');return o.call(this,r,page,sec)})(wpsPdfRow);

const COL=[['no',/WPS\s*(?:Number|No\b|Doc)/i],['tt',/^(?:No\.?|TT|STT|Item)(?:\s|$)/i],['pqr',/PQR/i],['rev',/^Rev/i],['proc',/Process|pháp hàn/i],['std',/Standard|Code/i],['imp',/Impact|CVN|PWHT/i],['wtype',/Weld\s*type|Joint\s*type/i],
  ['pos',/Position|Tư thế/i],['aws',/AWS\s*(?:Class|Spec)|SFA|Classification/i],['brand',/Brand/i],['rem',/Remark|Ghi chú/i],['fillet',/^Fillet/i],['groove',/Thickness|^Groove|Chiều dày/i],['od',/\bDN\b|Tube|O\.\s*D\b|Diameter|Đường kính/i],['base',/Grade|Mác thép|P\s*&\s*Gr|Gr\.?-?\s*No|Base\s*metal|Material/i]];
const IDR=/^[A-Z0-9]+(?:[-./][A-Z0-9]+)*-?WPS-?[A-Z]*-?\d+[A-Z]?$/i;
/** chữ gần nhau trên một dòng → một mẩu; mẩu chồng nhau theo chiều đứng → một ô */
function lines(it){const L=[];it.slice().sort((a,b)=>a.y-b.y||a.x-b.x).forEach(t=>{const q=L.find(l=>Math.abs(l.y-t.y)<Math.max(l.h,t.h)*0.45&&t.x-(l.x+l.w)<t.h*0.4&&t.x-(l.x+l.w)>-t.h*0.9);if(q){const gap=t.x-(q.x+q.w);q.s+=(gap>t.h*0.18&&!/\s$/.test(q.s)&&!/^\s/.test(t.s)?' ':'')+t.s;q.w=t.x+t.w-q.x;q.t.push(t)}else L.push({x:t.x,y:t.y,w:t.w,h:t.h,s:t.s,t:[t]})});L.forEach(l=>{l.s=l.s.replace(/\s+/g,' ').trim()});return L.filter(l=>l.s)}
const over=(a,b)=>Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x);
/** số WPS trên một trang: đọc liền một dòng hoặc xuống dòng ("AL-xxxx-" + "WPS-S01") */
function ids(L){const A=[],used=new Set();L.forEach(l=>{const s=l.s.replace(/\s+/g,'');if(IDR.test(s)){A.push({no:s,x:l.x+l.w/2,y:l.y,parts:[l]});used.add(l)}});
  L.forEach(l=>{if(used.has(l)||!/^[A-Z]{1,4}-(?:[A-Z0-9-]*-)?$|WPS-?$/i.test(l.s.replace(/\s+/g,'')))return;let s=l.s.replace(/\s+/g,''),last=l;const P=[l];for(let k=0;k<4&&!IDR.test(s);k++){const n=L.filter(u=>!used.has(u)&&!P.includes(u)&&u.y>last.y&&u.y-last.y<last.h*2&&Math.abs(u.x+u.w/2-last.x-last.w/2)<Math.max(last.w,u.w)*0.6+4&&/^[A-Z0-9][A-Z0-9.-]*$/i.test(u.s.replace(/\s+/g,''))).sort((a,b)=>a.y-b.y)[0];if(!n)break;s+=n.s.replace(/\s+/g,'');P.push(n);last=n}
    if(IDR.test(s)){A.push({no:s,x:P.reduce((a,p)=>a+p.x+p.w/2,0)/P.length,y:P.reduce((a,p)=>a+p.y,0)/P.length,parts:P});P.forEach(p=>used.add(p))}});
  return A}
function table2(items){const rows=[];let keep=null,sec='';
  [...new Set(items.map(t=>t.p))].forEach(p=>{const it=items.filter(t=>t.p===p&&!t.rot);if(it.some(t=>/QUALIFICATION\s+RECORD/i.test(t.s)))return;const L=lines(it),A=ids(L);if(!A.length)return;
    /* cột số WPS: nhóm số thẳng hàng đông nhất */
    let best=[];A.forEach(a=>{const g=A.filter(b=>Math.abs(b.x-a.x)<12);if(g.length>best.length)best=g});best.sort((a,b)=>a.y-b.y);const top=Math.min(...best[0].parts.map(q=>q.y-q.h));
    let H=L.filter(l=>l.y<top+1&&l.y>top-95);
    /* ô gộp phía trên nhiều cột: trùm từ hai mẩu trở lên ở dòng dưới thì bỏ */
    H=H.filter(l=>{const B=H.filter(u=>u!==l&&u.y>l.y+1&&u.y-l.y<l.h*3.2&&over(l,u)>Math.min(l.w,u.w)*0.3);const n=B.filter(u=>!B.some(v=>v!==u&&v.x<u.x&&over(u,v)>0));return n.length<2});
    const cells=[];H.sort((a,b)=>b.y-a.y).forEach(l=>{const c=cells.find(c=>over(c,l)>Math.min(c.w,l.w)*0.35&&c.top-l.y<l.h*2.1&&c.top-l.y>-1);if(c){const r=Math.max(c.x+c.w,l.x+l.w);c.x=Math.min(c.x,l.x);c.w=r-c.x;c.top=l.y-l.h*0.9;c.s=l.s+' '+c.s;c.L.push(l)}else cells.push({x:l.x,w:l.w,top:l.y-l.h*0.9,s:l.s,L:[l]})});
    let cols={};COL.forEach(([k,re])=>{const c=cells.filter(c=>!c.k&&re.test(c.s)&&(k!=='no'||Math.abs(c.x+c.w/2-best[0].x)<40)).sort((a,b)=>a.x-b.x)[0];if(c){c.k=k;cols[k]=c.x+c.w/2}});
    cells.filter(c=>!c.k&&c.top>top-60).forEach((c,i)=>{cols['_'+i]=c.x+c.w/2});
    const good=cols.proc&&(cols.no||cols.pqr);if(good){cols.no=best[0].x;keep=cols}else if(keep&&Math.abs(keep.no-best[0].x)<14)cols=keep;else return;
    const K=Object.keys(cols),colOf=l=>{const cx=l.x+l.w/2;return K.reduce((a,k)=>Math.abs(cols[k]-cx)<Math.abs(cols[a]-cx)?k:a,K[0])},body=L.filter(l=>l.y>=top-2),foot=Math.min(1e9,...body.filter(l=>/^(Legend|Prepared|Page\s*\d+\s*of|Note\s*:|Notes\b|Ghi chú\s*:|ALPHA\s*ECC$)/i.test(l.s)).map(l=>l.y-l.h));
    const G=best.slice(1).map((b,i)=>b.y-best[i].y).sort((a,b)=>a-b),step=G.length?G[G.length>>1]:36,S=body.filter(l=>/^[A-Z]\.\s+\S/.test(l.s)&&l.x<cols.no);
    best.forEach((a,i)=>{const P=best[i-1],N=best[i+1];let t=P?(P.y+a.y)/2:Math.max(top-6,a.y-step/2-5),b=N?(a.y+N.y)/2:Math.min(foot,a.y+step/2+5);S.forEach(s=>{if(s.y<a.y){sec=s.s;if(s.y>t)t=s.y+1}else if(s.y<b)b=s.y-s.h});b=Math.min(b,foot);
      const C={};body.forEach(l=>{const y=l.y-l.h*0.35;if(a.parts.includes(l)||y<=t||y>b||S.includes(l))return;l.t.length;const k=colOf(l);(C[k]=C[k]||[]).push(l)});const v=k=>wpsPdfClean((C[k]||[]).sort((x,y)=>x.y-y.y||x.x-y.x).reduce((s,l)=>s+(s&&!/-$/.test(s)?' ':'')+l.s,'')).replace(/^[-–]$/,'');
      rows.push(wpsPdfRow({no:a.no,rev:v('rev'),proc:v('proc'),pqr:v('pqr'),std:v('std'),base:v('base'),groove:v('groove'),fillet:v('fillet'),od:v('od'),pos:v('pos'),aws:v('aws'),brand:v('brand'),rem:v('rem'),wtype:v('wtype')},p,sec))});
  });
  return rows.filter(d=>d.process&&/GTAW|GMAW|FCAW|SMAW|SAW|PAW|orbital/i.test(d.process))}
/* bảng cũ đọc được thì giữ; bảng mới đọc được nhiều WPS hơn hoặc nhiều ô hơn thì lấy bảng mới */
const n=d=>['rev','process','pqr','std','base','pos','aws','brand','fillet'].filter(k=>d[k]).length+(d.groove[0]!=null||d.groove[1]!=null?2:0)+(d.groups.length?1:0);
wpsPdfTable=(o=>function(items){let a={rows:[],warn:[]};try{a=o.apply(this,arguments)}catch(e){console.warn(e)}let b=[];try{b=table2(items)}catch(e){console.error(e)}if(!b.length)return a;
  const m=new Map();a.rows.filter(d=>IDR.test(d.no)).concat(b).forEach(d=>{const q=m.get(d.no);if(!q||n(d)>=n(q))m.set(d.no,d)});const bad=a.rows.filter(d=>!IDR.test(d.no)&&/\d/.test(d.no)&&d.process);return {rows:[...m.values(),...bad],warn:a.warn.filter(w=>!/không đọc được số WPS đầy đủ/.test(w))}})(wpsPdfTable);
/* tư thế hàn ở mục 6 của trang WPS chi tiết: "-Positions/ Tư thế hàn  All (tất cả)", "-Progression/ … Uphill (leo lên)" */
wpsFormAl=(o=>function(items){const r=o.apply(this,arguments),L=wpsPdfLines(items);r.rows.forEach((d,i)=>{if(d.pos)return;const end=Math.min(d._page+2,...r.rows.filter(x=>x._page>d._page).map(x=>x._page)),T=L.filter(l=>l.p>=d._page&&l.p<end),v=re=>{for(const l of T){const m=re.exec(l.s);if(m){const x=wpsPdfClean(m[1]).replace(/^[-–\s]+$/,'');if(x&&!/^N\/?A$/i.test(x))return x}}return ''};
  const a=v(/-\s*Positions?\s*\/\s*Tư\s*thế\s*hàn\s+(.+)$/i),b=v(/-\s*Progression\s*\/.*?leo\s+(.+)$/i);if(a){d.pos=[a,b].filter(Boolean).join(' / ');d._blank=d._blank.filter(x=>x!=='Position')}});return r})(wpsFormAl);window.wpsFormAl=wpsFormAl;
/* bộ đã lưu trước đây có thể còn thiếu ô: báo cách lấy đủ, không tự điền */
Object.assign(window,{wpsPdfItems,wpsPdfRange,wpsPdfRow,wpsPdfTable});
})();
