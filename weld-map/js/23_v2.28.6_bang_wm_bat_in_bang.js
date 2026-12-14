/* v2.28.6: bảng WM bật "in bảng" nhưng không thấy trên tờ (vị trí lỗi / nằm ngoài khổ giấy, vd sau khi kéo trong CAD hoặc nhập DXF) -> tự đưa về trong khung, có nút "Đưa bảng vào giữa tờ" */
function tblGuard(s){const t=S.tables[s];if(!t||!t.show||typeof pageBox!=='function')return false;const b=pageBox(s);if(!b||!isFinite(b.x1))return false;let why='';
  if(!isFinite(+t.x)||!isFinite(+t.y)||t.x===null||t.y===null)why='có vị trí lỗi';
  else{t.x=+t.x;t.y=+t.y;const z=tableSize(s);if(!(z.h>0))return false;if(t.x>b.x1-5||t.x+z.w<b.x0+5||t.y-z.h>b.y1-5||t.y<b.y0+5)why='nằm ngoài khổ giấy (x '+Math.round(t.x)+', y '+Math.round(t.y)+' pt)'}
  if(!why)return false;const z=tableSize(s);t.x=b.x0+40;t.y=Math.min(b.y1-40,b.y0+40+z.h);if(typeof markDirty==='function')markDirty();
  const m='Bảng Weld Map tờ '+s+' '+why+' – đã đưa về góc dưới trái trong khung. Kéo bảng tới chỗ cần đặt.';toast(m,'warn',9000);if(typeof log==='function')log(m);return true}
function tblCenter(s){const t=S.tables[s];if(!t)return toast('Tờ '+s+' chưa bật bảng Weld Map','warn');const b=pageBox(s),z=tableSize(s);pushUndo();t.show=true;t.x=(b.x0+b.x1)/2-z.w/2;t.y=(b.y0+b.y1)/2+z.h/2;refreshAll();toast('Đã đưa bảng Weld Map tờ '+s+' vào giữa tờ','ok')}
