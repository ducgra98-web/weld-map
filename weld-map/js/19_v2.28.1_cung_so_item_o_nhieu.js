/* v2.28.1: cùng số Item ở nhiều bảng BOM (vd Item 1 tờ 1 = 25THK PLATE, Item 1 tờ 2-4 = HW250).
   Ghi "1@1" trong ô Item = Item 1 của BOM tờ 1. Không có @ = BOM của tờ chứa mối hàn. */
function bomFirstSheet(b){const st=[...bomSheetSet(b.sheets)].sort((a,b)=>a-b);return st.length?st[0]:null}
function bomOptList(w){const B=S.bom||[],lab=b=>b.item+' – '+b.desc+' (QTY '+b.qty+')'+(b.sheets?' [tờ '+b.sheets+']':'');
  const inS=B.filter(b=>bomInScope(b,w.sheet)).map(b=>[String(b.item),lab(b)]);
  const out=B.filter(b=>!bomInScope(b,w.sheet)&&bomFirstSheet(b)!=null).map(b=>[String(b.item).trim()+'@'+bomFirstSheet(b),'↗ '+lab(b)+' → ghi '+String(b.item).trim()+'@'+bomFirstSheet(b)]);
  return inS.concat(out)}
/* chọn Item ở BOM tờ khác: đổi số item tương ứng trong ô Item thành "n@tờ" (lần xuất hiện cuối) */
function itemTagSheet(w,k,v){const it=v.replace(/@\d+$/,'').trim(),t=String(w.items||'');
  const re=new RegExp('(^|[\\s\\-;,()])'+it.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?![\\w.@])','g');let m,last=null;while((m=re.exec(t)))last=m;
  if(!last)return toast('Item '+it+' không có trong ô Item – giữ chọn đối chiếu '+v,'warn');
  const p=last.index+last[1].length;w.items=t.slice(0,p)+v+t.slice(p+it.length);w[k]='';w.itemsAuto=false;bomDimFill(w);
  toast('Ô Item đổi thành "'+w.items+'" ('+v+' = Item '+it+' của BOM tờ '+v.split('@')[1]+')','ok',5000)}
