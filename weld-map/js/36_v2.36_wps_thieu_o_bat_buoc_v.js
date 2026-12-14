/* ===== v2.36: WPS thiếu ô bắt buộc vẫn thêm được từ PDF, ô thiếu tô đỏ =====
   wpsMissing(d): chỉ với WPS người dùng thêm; tính lại mỗi lần vẽ (sửa WPS cho đủ thì hết đỏ). */
function wpsMissing(d){if(!d||!d.user)return [];const m=[];if(!d.process)m.push('Process');if(!d.groove||d.groove[0]==null)m.push('Groove min');if(!(d.groups||[]).length)m.push('Nhóm base metal');return m}
renderB=(o=>function(){const r=o.apply(this,arguments);try{const RED='background:rgba(232,56,79,.28);box-shadow:inset 0 0 0 1px #e8384f';
  document.querySelectorAll('#bWps tbody tr[data-wps]').forEach(tr=>{const d=S.wpsDb.find(x=>x.no===tr.dataset.wps),m=wpsMissing(d);if(!m.length)return;const td=tr.children;
    if(m.includes('Process')&&td[2])td[2].style.cssText=RED;if(m.includes('Nhóm base metal')&&td[4]){td[4].style.cssText=RED;if(!td[4].textContent.trim())td[4].textContent='(thiếu nhóm)'}if(m.includes('Groove min')&&td[5])td[5].style.cssText=RED;
    if(td[0]&&!td[0].querySelector('.wmiss'))td[0].insertAdjacentHTML('beforeend',` <span class="chip err wmiss" title="Thiếu ô bắt buộc: ${esc(m.join(', '))}. Bấm đúp dòng để sửa.">thiếu ${esc(m.join(', '))}</span>`)});
  const d=S.wpsDb.find(x=>x.no===wpsSel),m=wpsMissing(d),det=$('bDet');if(m.length&&det&&!det.querySelector('.wmissb'))det.insertAdjacentHTML('afterbegin',`<div class="box erb wmissb"><b>WPS thiếu ô bắt buộc:</b> ${esc(m.join(', '))}. Mối hàn chọn WPS này sẽ không xác nhận được phạm vi áp dụng cho tới khi bạn bấm <b>Sửa</b> và điền đủ theo WPS gốc.</div>`)}catch(e){console.error(e)}return r})(renderB);
