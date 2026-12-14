/* v2.28.3: dải Item "18 to 32" / "18~32" / "18÷32" -> 18;19;...;32 (ngoài ngoặc thì bọc ngoặc = 1 cụm) */
function itemsX(txt){const t=String(txt==null?'':txt);const RG=/(\d+)(@\d+)?\s*(?:\bTO\b|~|÷|\.\.)\s*(\d+)(@\d+)?/gi;if(!t.match(RG))return t;
  const exp=x=>x.replace(RG,(m0,a,t1,b,t2)=>{a=+a;b=+b;if(!(b>=a)||b-a>300)return m0;const tag=t1||t2||'';return Array.from({length:b-a+1},(_,i)=>(a+i)+tag).join(';')});
  /* tách các phía theo "-" ngoài ngoặc; phía có dải mà chưa có ngoặc -> bọc ngoặc (1 cụm, vd "18 to 32; 35; 40 to 43") */
  const parts=[];let d=0,cur='';for(const c of t){if(c==='(')d++;if(c===')')d=Math.max(0,d-1);if(c==='-'&&d===0){parts.push(cur);cur=''}else cur+=c}parts.push(cur);
  return parts.map(p=>{if(!p.match(RG))return p;const e=exp(p);return /[()]/.test(p)?e:'('+e.trim()+')'}).join('-')}
/* tránh tính lại đệ quy (2^n) khi nhiều item: nhớ kết quả từng slot */
const bomSlotMemo=new WeakMap();
function bomSlotItemRaw(w,s){const sig=String(w.items||'')+'|'+Object.keys(w).filter(k=>/^bomItem\d*$/.test(k)).map(k=>k+'='+w[k]).join(',')+'|'+(S.bom||[]).map(b=>b.item).join(',');
  let c=bomSlotMemo.get(w);if(!c||c.sig!==sig){c={sig,v:{}};bomSlotMemo.set(w,c)}if(s in c.v)return c.v[s];return c.v[s]=bomSlotItemRaw0(w,s)}
