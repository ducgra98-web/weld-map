/* ===== Tối đa 5 WPS cho 1 mối hàn: w.wps, w.wps2, w.wps3, w.wps4, w.wps5 =====
   Người dùng: thêm ô WPS thứ 3, 4, 5. Nhãn "AL-5313-WPS-S01/S02/S04" (cùng tiền tố thì rút gọn). Kiểm tra phạm vi WPS,
   quy trình hàn, bảng Weld Map / PDF / Excel, lọc, xóa / đổi số WPS, gộp ô W đều theo đủ các WPS.
   Ô luôn được dồn liền (không có ô trống ở giữa, không trùng); bỏ WPS chính thì bỏ hết như trước.
   Tự điền WPS: chọn số WPS mỗi mối hàn 1–5 (mặc định 2). */
const WPS_KEYS=['wps','wps2','wps3','wps4','wps5'];
function wpsAll(w){const o=[];if(!w)return o;WPS_KEYS.forEach(k=>{const v=w[k];if(v&&!o.includes(v))o.push(v)});return o}
function wpsObj(list){const o={};WPS_KEYS.forEach((k,i)=>o[k]=(list&&list[i])||'');return o}
function wpsSetList(w,list){const L=[...new Set((list||[]).filter(Boolean))].slice(0,5);WPS_KEYS.forEach((k,i)=>w[k]=L[i]||'')}
function wpsCompact(w){if(!w.wps){WPS_KEYS.forEach(k=>w[k]='');return}const L=wpsAll(w);if(WPS_KEYS.some((k,i)=>(w[k]||'')!==(L[i]||'')))wpsSetList(w,L)}
function wpsAutoN(c){c=c||{};const n=parseInt(c.n,10);return n>=1?Math.min(5,n):(c.pair===false?1:2)}
blankWeld=(o=>function(){const w=o.apply(this,arguments);w.wps3='';w.wps4='';w.wps5='';return w})(blankWeld);
wpsLabel=function(w){const L=wpsAll(w);if(!w||!w.wps||!L.length)return '';const p=wpsPrefix(L[0]);
  return L[0]+L.slice(1).map(n=>'/'+(p&&wpsPrefix(n).toUpperCase()===p.toUpperCase()?n.slice(p.length):n)).join('')};
wpsProcOk=function(proc,dproc,w){const need=wpN(proc);if(!need.length)return true;const have=new Set(wpN(dproc));
  const L=wpsAll(w);if(L.length>1)L.forEach(n=>{const d=S.wpsDb.find(x=>x.no===n);if(d)wpN(d.process).forEach(x=>have.add(x))});return need.every(x=>have.has(x))};
wpsCheck=function(w){if(!w.wps)return {status:'NONE',msgs:['Chưa gán WPS - WPS TO BE CONFIRMED.']};
  const rs=wpsAll(w).map(n=>wpsCheckOne(w,n));const order={'NOT SUPPORTED':3,'TBC':2,'NONE':1,'SUPPORTED':0};
  const worst=rs.reduce((a,r)=>order[r.status]>order[a]?r.status:a,'SUPPORTED');return {status:worst,msgs:[].concat(...rs.map(r=>r.msgs))}};
wpsUsedBy=function(no){return S.welds.filter(w=>wpsAll(w).includes(no))};
wpsAutoSet=function(w,pick){const L=(pick||[]).slice(0,5),old=wpsAll(w);const same=old.length===L.length&&old.every((x,i)=>x===L[i]);const ch=!same||!w.wpsAuto;
  if(!same){w.wpsOverride=false;w.wpsOverrideReason=''}wpsSetList(w,L);w.wpsAuto=true;return ch};
function wps5WrapRA(){if(refreshAll.wps5)return;const o=refreshAll;refreshAll=function(){try{(S.welds||[]).forEach(wpsCompact)}catch(e){console.error(e)}return o.apply(this,arguments)};refreshAll.wps5=true}
if(typeof refreshAll==='function')wps5WrapRA();else document.addEventListener('DOMContentLoaded',wps5WrapRA);
/* khung mối hàn: ô WPS thứ 3, 4, 5 */
renderC=(o=>function(){const r=o.apply(this,arguments);try{const s2=$('pWps2'),w=getW(selUid);if(!s2||!w)return r;
  const opts=S.wpsDb.map(d=>[d.no,wpsShort(d.no)+' – '+d.process]);let h='';
  [3,4,5].forEach(i=>{const k='wps'+i,prev=w['wps'+(i-1)];const used=WPS_KEYS.slice(0,i-1).map(x=>w[x]).filter(Boolean);
    if(i>3&&!w['wps'+(i-1)]&&!w[k])return;
    h+=`<label>WPS thứ ${i}</label><select id="pWps${i}" ${prev?'':'disabled'}${w.wpsAuto&&w[k]?' style="background:#fff4e0;border-color:#e8a33c;color:#222"':''}>${opt(opts.filter(x=>!used.includes(x[0])),w[k],'(không)')}</select>`});
  s2.insertAdjacentHTML('afterend',h);
  [3,4,5].forEach(i=>{const s=$('pWps'+i);if(s)s.onchange=()=>{pushUndo();w['wps'+i]=s.value;w.wpsAuto=false;w.wpsOverride=false;wpsCompact(w);refreshAll()}});
}catch(e){console.error(e)}return r})(renderC);
Object.assign(window,{wpsAll,wpsObj,wpsSetList,wpsCompact,wpsAutoN,WPS_KEYS});
