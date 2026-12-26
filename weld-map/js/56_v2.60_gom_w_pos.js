/* ================= v2.60: một W ở nhiều tờ, ghi số POS =================
   Bóc 3D gom các mối cùng cặp profile, cùng kiểu mối về một số W trên cả bản vẽ. Mỗi tờ giữ một ô W và một dòng bảng
   (Item, tờ, số POS riêng), các dòng này chung w.nh nên không bị coi là trùng số và đổi WPS / NDT / kiểu mối thì đổi cùng nhau.
   w.pos = từng vị trí hàn: {i: Item, l: dài mm, t: dày, s: W gốc ghi trong STP}. S.weldMap.pos: in "POS" thay cho "points". */
const posOn=()=>!!(S.weldMap&&S.weldMap.pos);
const nhKey=w=>w.nh?w.id+'\u0001'+w.nh:'u'+w.uid;
function wCount(L){return new Set((L||[]).map(nhKey)).size}
ptsText=(o=>function(q){return posOn()?(+q||1)+' POS':o(q)})(ptsText);
/* cùng W (chung nh) thì đánh số một lần */
khoaIds=function(){const ch=[],co=new Map(),nn=new Map();let n=S.welds.reduce((m,w)=>Math.max(m,idNum(w.id)??0),0);
  S.welds.forEach(w=>{const k=w.nh?'n'+w.nh:'u'+w.uid;if(nn.has(k)){const t=nn.get(k);if(w.id!==t){ch.push(w.id+'→'+t);w.id=t}return}
    if(idNum(w.id)!=null&&!co.has(w.id)){co.set(w.id,k);nn.set(k,w.id);return}const o=w.id;w.id=fmtId(++n);co.set(w.id,k);nn.set(k,w.id);ch.push(o+'→'+w.id)});return ch};
compactIds=(o=>function(){if(!S.welds.some(w=>w.nh)||S.weldMap&&S.weldMap.khoaSo)return o();
  /* W nằm ở nhiều tờ: giữ thứ tự số, xóa bớt một tờ thì W khác không đổi số */const L=S.welds.slice().sort((a,b)=>((idNum(a.id)??1e9)-(idNum(b.id)??1e9))||String(a.id).localeCompare(String(b.id))),ch=[],nn=new Map();
  L.forEach(w=>{const k=w.nh?'n'+w.nh:'u'+w.uid;if(!nn.has(k))nn.set(k,fmtId(nn.size+1));const t=nn.get(k);if(w.id!==t){ch.push(w.id+'→'+t);w.id=t}});return ch})(compactIds);
/* đổi số một dòng thì cả W đổi theo; đổi chéo với W khác cũng vậy */
applyId=(o=>async function(w,v){const P=S.welds.filter(x=>x!==w&&w.nh&&x.nh===w.nh),t=S.welds.find(x=>x!==w&&!P.includes(x)&&x.id.toLowerCase()===String(v||'').trim().toLowerCase()),Q=t&&t.nh?S.welds.filter(x=>x!==t&&x.nh===t.nh):[],a=w.id;
  if(!P.length&&!Q.length)return o(w,v);if(P.some(x=>x.id.toLowerCase()===String(v||'').trim().toLowerCase()))return;
  if(t){const i=S.welds.indexOf(t);S.welds.splice(i,1);S.welds.unshift(t)}await o(w,v);if(w.id!==a){P.forEach(x=>{x.id=w.id});Q.forEach(x=>{x.id=t.id});refreshAll()}})(applyId);
duplicateWeld=(o=>function(w){const nh=w.nh,pos=w.pos;delete w.nh;delete w.pos;try{return o(w)}finally{if(nh)w.nh=nh;if(pos)w.pos=pos}})(duplicateWeld);
/* các trường kỹ thuật phải giống nhau trên mọi dòng của một W: sửa một dòng thì các dòng kia theo */
const NH_K=['jointType','style','wps','wps2','wps3','wps4','wps5','wpsOverride','wpsOverrideReason','process','vt','mt','pt','rt','ut'];
let nhGoc=null;
function nhSync(){const by=new Map();S.welds.forEach(w=>{if(w.nh)(by.get(w.nh)||by.set(w.nh,[]).get(w.nh)).push(w)});if(!by.size){nhGoc=null;return}
  const old=nhGoc&&nhGoc.S===S.welds?nhGoc.m:null,m=new Map();
  by.forEach((L,nh)=>{if(L.length>1&&old)NH_K.forEach(k=>{const v=x=>x[k]==null?'':x[k],b=(old.get(nh)||{})[k];if(b===undefined)return;const d=L.find(x=>v(x)!==b);if(d&&L.some(x=>v(x)!==v(d)))L.forEach(x=>{x[k]=d[k]})});
    const o={};NH_K.forEach(k=>{const v=new Set(L.map(x=>x[k]==null?'':x[k]));if(v.size===1)o[k]=[...v][0]});m.set(nh,o)});nhGoc={S:S.welds,m}}
refreshAll=(o=>function(){try{nhSync()}catch(e){console.warn('POS',e)}return o.apply(this,arguments)})(refreshAll);
/* khung một mối: báo W này còn ở tờ nào */
bindProps=(o=>function(w,host){o(w,host);if(!w.nh&&!(w.pos&&w.pos.length))return;const L=sortWelds(S.welds.filter(x=>x===w||w.nh&&x.nh===w.nh)),d=document.createElement('div');d.className='box';d.style.cssText='margin:6px 8px;font-size:12px';d.id='nhBox';const T=posRows().filter(r=>r.w===w);
  d.innerHTML=`<b>${esc(w.id)}: ${totPts(L)} POS${L.length>1?' trên '+new Set(L.map(x=>x.sheet)).size+' tờ':''}</b>${L.length>1?'<div>'+L.map(x=>`<button class="sm" data-nh="${esc(x.uid)}"${x===w?' disabled':''}>Tờ ${x.sheet}: ${+x.qty||1} POS</button>`).join(' ')+'</div><div class="muted">Đổi WPS, NDT, kiểu mối ở một tờ thì cả W đổi theo.</div>':''}<details><summary>Từng POS ở dòng này</summary><table class="mini" style="width:100%"><thead><tr><th>POS</th><th>Item</th><th>Dài</th><th>Dày</th></tr></thead><tbody>${T.map(r=>`<tr><td>${r.n}</td><td>${esc(r.i)}${r.s?' <span class="muted">('+esc(r.s)+' trong STP)</span>':''}</td><td class="r">${esc(r.l)}</td><td>${esc(r.t)}</td></tr>`).join('')}</tbody></table></details>`;
  host.prepend(d);d.querySelectorAll('[data-nh]').forEach(b=>b.onclick=()=>selectWeld(b.dataset.nh,true))})(bindProps);
/* danh sách từng POS, đánh số liên tục trong một W */
function posRows(){const n=new Map(),R=[];sortWelds(S.welds).forEach(w=>{const k=nhKey(w),q=+w.qty||1,P=w.pos&&w.pos.length===q?w.pos:null;for(let i=0;i<q;i++){const c=(n.get(k)||0)+1;n.set(k,c);const p=P?P[i]:{};R.push({w,n:c,i:p.i||w.items,l:p.l!=null?p.l:w.length||'',t:p.t||String(w.thk||'').replace(/\s*\(.*$/,''),s:p.s||''})}});return R}
function posXlsxSheet(H,X){const R=posRows(),sh=R.some(r=>r.w.shA),st=R.some(r=>r.s),h=['Weld No.','POS','Sheet No',...(sh?['AFC Sheet']:[]),'Item','Weld Type','Length (mm)','Thickness (mm)','WPS','VT','MT','PT','RT','UT',...(st?['Weld No. in STP']:[])];
  return {name:'POS',freeze:2,cols:h.map(x=>x==='WPS'?30:x==='Item'?20:x==='Weld No. in STP'?16:12),rows:[h.map(v=>({v,s:H}))].concat(R.map(r=>[r.w.id,r.n,shOf(r.w.sheet),...(sh?[r.w.shA||'']:[]),r.i,weldTypeCode(r.w.jointType),r.l,r.t,wpsCell(r.w),...['vt','mt','pt','rt','ut'].map(k=>r.w[k]||''),...(st?[r.s]:[])].map(v=>({v,s:X.ctr}))))}}
