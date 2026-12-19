/* ==========================================================================
   CAD module: PDF vector -> editable CAD entities, CAD editing, DXF export.
   Entities are stored in PDF user space (pt), same as weld marks, so the
   weld overlay stays aligned on top of the CAD drawing.
   Entity: {id,t:'L'|'C'|'T',ly,c(colour),w(line width pt),s(stroked),f(fill colour|null),
            L: p:[x0,y0,x1,y1,...],cl(closed)   C: x,y,r   T: s,x,y,h(cap height),rot(rad),wf(width factor)}
   ========================================================================== */
let cadSelX=new Set();
let cadMode=false,cadTool='select',cadSel=new Set(),cadUndoSt=[],cadRedoSt=[],cadOpts={snap:true,ortho:false},cadPts=[],cadDrag=null,cadSnapPt=null,cadLib=null;
const CAD_PT2MM=25.4/72;
function cadSheet(s){if(cadModel&&cadMode&&(s==null||s==='M'))return cadModel;return S.cad&&S.cad[s||curSheet]}
function cadActive(s){const c=cadSheet(s);return !!(c&&(cadMode||c.edited||c.show))}
function r2(v){return Math.round(v*100)/100}
function mmul(a,b){return [a[0]*b[0]+a[1]*b[2],a[0]*b[1]+a[1]*b[3],a[2]*b[0]+a[3]*b[2],a[2]*b[1]+a[3]*b[3],a[4]*b[0]+a[5]*b[2]+b[4],a[4]*b[1]+a[5]*b[3]+b[5]]}
function mapp(m,x,y){return [m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]]}
function rgbHex(a){if(typeof a[0]==='string'&&a[0][0]==='#')return a[0];const v=a.length===1&&a[0].length?a[0]:a;return '#'+[0,1,2].map(i=>('0'+Math.max(0,Math.min(255,Math.round(+v[i]||0))).toString(16)).slice(-2)).join('')}
let measCtx=null;function measW(s,px){if(!measCtx)measCtx=document.createElement('canvas').getContext('2d');measCtx.font=px+'px Arial, Helvetica, sans-serif';return measCtx.measureText(s).width}

/* ---------- layer names of optional content groups (pdf.js gives only ids) ---------- */
async function cadOcName(id){
  try{if(!cadLib||cadLib.bytes!==pdfBytes)cadLib={bytes:pdfBytes,doc:await PDFLib.PDFDocument.load(pdfBytes,{ignoreEncryption:true,updateMetadata:false}),names:{}};
    if(cadLib.names[id]!=null)return cadLib.names[id];
    const m=/^(\d+)R(\d*)$/.exec(id);let n='OCG_'+id;
    if(m){const o=cadLib.doc.context.lookup(PDFLib.PDFRef.of(+m[1],+(m[2]||0)));const v=o&&o.get&&o.get(PDFLib.PDFName.of('Name'));if(v)n=v.decodeText?v.decodeText():String(v).replace(/^[(/]|\)$/g,'')}
    return cadLib.names[id]=n.replace(/[^\w\-. ]+/g,'_').trim()||'OCG_'+id}catch(e){return 'OCG_'+id}
}

/* ---------- conversion ---------- */
async function cadConvert(sheet,opt){
  opt=Object.assign({shxToText:true},opt||{});
  if(!pdfDoc)throw new Error('Chưa mở bản vẽ');
  if(isExtra(sheet))return await extraBuild(sheet);
  prog(.2,`Đang chuyển tờ ${sheet} sang CAD…`);
  const page=await pdfDoc.getPage(sheet),ol=await page.getOperatorList(),O=pdfjsLib.OPS;
  let st={ctm:[1,0,0,1,0,0],lw:1,sc:'#000000',fc:'#000000',dash:null,tmode:0,font:'',fs:10,hs:1,cs:0,ws:0,rise:0,lead:0};
  const stack=[],mc=[],raw=[],texts=[],ocIds=new Set();let sub=[],cur=null,tm=[1,0,0,1,0,0],tlm=[1,0,0,1,0,0];
  const layer=()=>{for(let i=mc.length-1;i>=0;i--)if(mc[i]){ocIds.add(mc[i]);return mc[i]}return '0'};
  const scl=()=>Math.sqrt(Math.abs(st.ctm[0]*st.ctm[3]-st.ctm[1]*st.ctm[2]));
  const P=(x,y)=>mapp(st.ctm,x,y);
  function bez(p0,p1,p2,p3,n){const o=[];for(let i=1;i<=n;i++){const t=i/n,u=1-t;o.push(u*u*u*p0[0]+3*u*u*t*p1[0]+3*u*t*t*p2[0]+t*t*t*p3[0],u*u*u*p0[1]+3*u*u*t*p1[1]+3*u*t*t*p2[1]+t*t*t*p3[1])}return o}
  function addPath(ops,a){let k=0;
    for(const op of ops){
      if(op===O.moveTo){cur={p:P(a[k],a[k+1]),nl:0,nc:0,cl:false,last:[a[k],a[k+1]]};sub.push(cur);k+=2}
      else if(op===O.lineTo){if(!cur){cur={p:P(a[k],a[k+1]),nl:0,nc:0,cl:false};sub.push(cur)}else{cur.p.push(...P(a[k],a[k+1]));cur.nl++}cur.last=[a[k],a[k+1]];k+=2}
      else if(op===O.curveTo||op===O.curveTo2||op===O.curveTo3){
        if(!cur){cur={p:P(0,0),nl:0,nc:0,cl:false,last:[0,0]};sub.push(cur)}
        const l=cur.last;let c1,c2,e;
        if(op===O.curveTo){c1=[a[k],a[k+1]];c2=[a[k+2],a[k+3]];e=[a[k+4],a[k+5]];k+=6}
        else if(op===O.curveTo2){c1=l;c2=[a[k],a[k+1]];e=[a[k+2],a[k+3]];k+=4}else{c1=[a[k],a[k+1]];c2=e=[a[k+2],a[k+3]];k+=4}
        const q=bez(P(l[0],l[1]),P(c1[0],c1[1]),P(c2[0],c2[1]),P(e[0],e[1]),8);cur.p.push(...q);cur.nc++;cur.last=e}
      else if(op===O.closePath){if(cur)cur.cl=true}
      else if(op===O.rectangle){const x=a[k],y=a[k+1],w=a[k+2],h=a[k+3];k+=4;cur={p:[...P(x,y),...P(x+w,y),...P(x+w,y+h),...P(x,y+h)],nl:3,nc:0,cl:true,last:[x,y]};sub.push(cur)}
    }}
  function paint(stroke,fill,close){
    const ly=layer(),w=r2(st.lw*scl());
    for(const s of sub){if(s.p.length<4)continue;if(close)s.cl=true;
      const n=s.p.length/2;
      if((s.nc>=2&&s.nl<=1&&n>=12)||(s.nc===0&&n>=16)){let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(let i=0;i<n;i++){const X=s.p[2*i],Y=s.p[2*i+1];if(X<x0)x0=X;if(X>x1)x1=X;if(Y<y0)y0=Y;if(Y>y1)y1=Y}const cx=(x0+x1)/2,cy=(y0+y1)/2;let rs=0,mx=0,mn=1e9;for(let i=0;i<n;i++){const r=Math.hypot(s.p[2*i]-cx,s.p[2*i+1]-cy);rs+=r;mx=Math.max(mx,r);mn=Math.min(mn,r)}const r=rs/n;
        const closed=Math.hypot(s.p[0]-s.p[2*n-2],s.p[1]-s.p[2*n-1])<r*0.05;
        if(closed&&r>0.3&&(mx-mn)<r*0.04&&Math.abs((x1-x0)-(y1-y0))<r*0.04){raw.push({t:'C',ly,c:stroke?st.sc:st.fc,w,s:stroke,f:fill?st.fc:null,x:r2(cx),y:r2(cy),r:r2(r)});continue}}
      raw.push({t:'L',ly,c:stroke?st.sc:st.fc,w,s:stroke,f:fill?st.fc:null,p:s.p.map(r2),cl:s.cl,dash:stroke&&st.dash?st.dash.map(d=>r2(d*scl())):undefined});
    }
    sub=[];cur=null;
  }
  function showText(glyphs){
    const fs=st.fs,hs=st.hs;let str='',tx=0,seg0=0,end=0;
    const flush=()=>{if(str.trim()){const m=mmul([1,0,0,1,seg0,0],mmul(tm,st.ctm)),trm=mmul([fs*hs,0,0,fs,0,st.rise],m);
      texts.push({s:str,x:trm[4],y:trm[5],h:Math.hypot(trm[2],trm[3]),rot:Math.atan2(trm[1],trm[0]),L:(end-seg0)*Math.hypot(m[0],m[1]),inv:st.tmode===3||st.tmode===7,ly:layer(),c:st.fc})}str=''};
    for(const g of glyphs){if(typeof g==='number'){const d=-g/1000*fs*hs;if(Math.abs(g)>250&&str){flush()}tx+=d;continue}if(!g)continue;
      const u=g.unicode!=null?g.unicode:'',adv=((g.width||0)*fs/1000+st.cs+(g.isSpace||u===' '?st.ws:0))*hs;
      if(!str.trim()&&!u.trim()){str='';tx+=adv;continue}
      if(!str)seg0=tx;str+=u;tx+=adv;if(u.trim())end=tx}
    flush();tm=mmul([1,0,0,1,tx,0],tm);
  }
  const F=ol.fnArray,A=ol.argsArray;
  for(let i=0;i<F.length;i++){const fn=F[i],a=A[i];
    switch(fn){
      case O.save:stack.push({...st,ctm:st.ctm.slice()});break;
      case O.restore:if(stack.length)st=stack.pop();break;
      case O.transform:st.ctm=mmul(a,st.ctm);break;
      case O.paintFormXObjectBegin:stack.push({...st,ctm:st.ctm.slice()});if(a[0])st.ctm=mmul(a[0],st.ctm);break;
      case O.paintFormXObjectEnd:if(stack.length)st=stack.pop();break;
      case O.beginAnnotation:stack.push({...st,ctm:st.ctm.slice()});if(a[2])st.ctm=mmul(a[2],st.ctm);if(a[3])st.ctm=mmul(a[3],st.ctm);break;
      case O.endAnnotation:if(stack.length)st=stack.pop();break;
      case O.setLineWidth:st.lw=a[0];break;
      case O.setGState:(a[0]||[]).forEach(kv=>{if(kv[0]==='LW')st.lw=kv[1]});break;
      case O.setStrokeRGBColor:st.sc=rgbHex(a);break;
      case O.setFillRGBColor:st.fc=rgbHex(a);break;
      case O.setDash:st.dash=a[0]&&a[0].length?a[0].slice():null;break;
      case O.beginMarkedContentProps:mc.push(a[1]&&a[1].type==='OCG'?a[1].id:null);break;
      case O.beginMarkedContent:mc.push(null);break;
      case O.endMarkedContent:mc.pop();break;
      case O.constructPath:addPath(a[0],a[1]);break;
      case O.paintImageXObject:case O.paintInlineImageXObject:{const im=cadImg(page,a[0]);if(im){const m=st.ctm;const o=mapp(m,0,0),ex=mapp(m,1,0),ey=mapp(m,0,1);raw.push({t:'I',ly:layer(),c:'#000000',w:0,s:false,f:null,src:im,m:[m[0],m[1],m[2],m[3],m[4],m[5]].map(v=>+v.toFixed(4)),x:r2(o[0]),y:r2(o[1])});void ex;void ey}break}
      case O.stroke:paint(true,false,false);break;
      case O.closeStroke:paint(true,false,true);break;
      case O.fill:case O.eoFill:paint(false,true,true);break;
      case O.fillStroke:case O.eoFillStroke:paint(true,true,true);break;
      case O.closeFillStroke:case O.closeEOFillStroke:paint(true,true,true);break;
      case O.endPath:sub=[];cur=null;break;
      case O.beginText:tm=[1,0,0,1,0,0];tlm=[1,0,0,1,0,0];break;
      case O.setFont:st.font=a[0];st.fs=a[1];break;
      case O.setTextRenderingMode:st.tmode=a[0];break;
      case O.setHScale:st.hs=a[0]/100;break;
      case O.setCharSpacing:st.cs=a[0];break;
      case O.setWordSpacing:st.ws=a[0];break;
      case O.setLeading:st.lead=a[0];break;
      case O.setTextRise:st.rise=a[0];break;
      case O.setTextMatrix:{const m=a.length===6?a:a[0];tm=m.slice();tlm=m.slice();break}
      case O.moveText:tlm=mmul([1,0,0,1,a[0],a[1]],tlm);tm=tlm.slice();break;
      case O.setLeadingMoveText:st.lead=-a[1];tlm=mmul([1,0,0,1,a[0],a[1]],tlm);tm=tlm.slice();break;
      case O.nextLine:tlm=mmul([1,0,0,1,0,-st.lead],tlm);tm=tlm.slice();break;
      case O.showText:case O.showSpacedText:showText(a[0]);break;
      case O.nextLineShowText:tlm=mmul([1,0,0,1,0,-st.lead],tlm);tm=tlm.slice();showText(a[0]);break;
      case O.nextLineSetSpacingShowText:st.ws=a[0];st.cs=a[1];tlm=mmul([1,0,0,1,0,-st.lead],tlm);tm=tlm.slice();showText(a[2]);break;
    }
    if(i%20000===0)prog(.2+.5*i/F.length);
  }
  // layer names
  const names={};for(const id of ocIds)names[id]=await cadOcName(id);
  raw.forEach(e=>{e.ly=names[e.ly]||e.ly});texts.forEach(t=>{t.ly=names[t.ly]||t.ly});
  // bounding boxes
  raw.forEach(cadBBox);
  // drop the page-size white background rectangle, if any
  const pb=pageBox(sheet);
  const ents=raw.filter(e=>!(e.t==='L'&&!e.s&&e.f&&/^#f{6}$/i.test(e.f)&&(e.bb[2]-e.bb[0])>(pb.x1-pb.x0)*0.9));
  // text: SHX stroke text (visible geometry + invisible searchable text) -> TEXT entity
  let nShx=0,nGlyph=0,nTxt=0;const gone=new Set();
  for(const t of texts){
    const s=t.s.replace(/\s+$/,'');if(!s.trim())continue;
    const cs=Math.cos(t.rot),sn=Math.sin(t.rot),h=t.h,L=Math.max(t.L,h*0.3);
    if(t.inv&&opt.shxToText){
      const a0=-0.15*h,a1=L+0.3*h,b0=-0.15*h,b1=1.15*h;
      const corners=[[a0,b0],[a1,b0],[a1,b1],[a0,b1]].map(([a,b])=>[t.x+a*cs-b*sn,t.y+a*sn+b*cs]);
      const bx=[Math.min(...corners.map(c=>c[0])),Math.min(...corners.map(c=>c[1])),Math.max(...corners.map(c=>c[0])),Math.max(...corners.map(c=>c[1]))];
      const hit=[];let amin=1e9,amax=-1e9,bmin=1e9,bmax=-1e9;
      for(const e of ents){if(gone.has(e)||e.t==='T')continue;const b=e.bb;if(b[0]<bx[0]||b[1]<bx[1]||b[2]>bx[2]||b[3]>bx[3])continue;
        const pts=e.t==='C'?[e.x-e.r,e.y,e.x+e.r,e.y,e.x,e.y-e.r,e.x,e.y+e.r]:e.p;let inside=true,la=[1e9,-1e9,1e9,-1e9];
        for(let k=0;k<pts.length;k+=2){const dx=pts[k]-t.x,dy=pts[k+1]-t.y,a=dx*cs+dy*sn,b=-dx*sn+dy*cs;if(a<a0||a>a1||b<b0||b>b1){inside=false;break}la[0]=Math.min(la[0],a);la[1]=Math.max(la[1],a);la[2]=Math.min(la[2],b);la[3]=Math.max(la[3],b)}
        if(!inside)continue;hit.push(e);amin=Math.min(amin,la[0]);amax=Math.max(amax,la[1]);bmin=Math.min(bmin,la[2]);bmax=Math.max(bmax,la[3])}
      /* v2.51: SHX ( ) [ ] { } and descenders (g j p q y , ;) reach below the baseline / above the cap height:
         pick up the narrow strokes that stick out of the box, otherwise they stay as lines next to the text (doubled brackets) */
      if(hit.length&&/[()\[\]{}|gjpqy,;]/.test(s)){const c0=-0.55*h,c1=1.6*h,e0=a0-0.1*h;
        const xs=[[e0,c0],[a1,c0],[a1,c1],[e0,c1]].map(([a,b])=>[t.x+a*cs-b*sn,t.y+a*sn+b*cs]),bx2=[Math.min(...xs.map(c=>c[0])),Math.min(...xs.map(c=>c[1])),Math.max(...xs.map(c=>c[0])),Math.max(...xs.map(c=>c[1]))];
        for(const e of ents){if(gone.has(e)||e.t!=='L'||hit.includes(e))continue;const b=e.bb;if(b[0]<bx2[0]||b[1]<bx2[1]||b[2]>bx2[2]||b[3]>bx2[3])continue;
          let inside=true,la=[1e9,-1e9,1e9,-1e9];for(let k=0;k<e.p.length;k+=2){const dx=e.p[k]-t.x,dy=e.p[k+1]-t.y,a=dx*cs+dy*sn,bb=-dx*sn+dy*cs;if(a<e0||a>a1||bb<c0||bb>c1){inside=false;break}la[0]=Math.min(la[0],a);la[1]=Math.max(la[1],a);la[2]=Math.min(la[2],bb);la[3]=Math.max(la[3],bb)}
          if(!inside||la[1]-la[0]>0.6*h||la[3]<0.1*h||la[2]>0.9*h)continue;hit.push(e);amin=Math.min(amin,la[0]);amax=Math.max(amax,la[1])}}
      if(!hit.length)continue;
      hit.forEach(e=>gone.add(e));nGlyph+=hit.length;nShx++;
      const lead=s.length-s.trimStart().length,st2=s.trim();
      const ch=Math.max(bmax-bmin,h*0.3),fpx=ch/0.716,nat=measW(st2,fpx)||1,wf=Math.max(0.3,Math.min(3,(amax-amin)/nat));
      const ox=t.x+amin*cs-bmin*sn,oy=t.y+amin*sn+bmin*cs;
      const lyc={};hit.forEach(e=>lyc[e.ly]=(lyc[e.ly]||0)+1);const ly=Object.entries(lyc).sort((a,b)=>b[1]-a[1])[0][0];
      ents.push(cadBBox({t:'T',ly,c:hit[0].c||'#000000',w:0,s:true,f:null,s2:st2,x:r2(ox),y:r2(oy),h:r2(ch),rot:+t.rot.toFixed(5),wf:+wf.toFixed(3)}));void lead;
    }else if(!t.inv){
      const st2=s.trim(),ch=h*0.716,nat=measW(st2,h)||1,wf=Math.max(0.6,Math.min(1.5,L/nat));
      ents.push(cadBBox({t:'T',ly:t.ly,c:t.c||'#000000',w:0,s:true,f:null,s2:st2,x:r2(t.x),y:r2(t.y),h:r2(ch),rot:+t.rot.toFixed(5),wf:+wf.toFixed(3)}));nTxt++;
    }
  }
  const final=ents.filter(e=>!gone.has(e));let id=1;final.forEach(e=>e.id=id++);
  const layers={};final.forEach(e=>{layers[e.ly]=layers[e.ly]||{on:true,lock:false}});
  if(!layers['0'])layers['0']={on:true,lock:false};
  prog(0,'Đã chuyển sang CAD');
  return {ents:final,layers,next:id,edited:false,show:true,cur:'0',src:{file:S.drawing.fileName,sheet,converted:new Date().toISOString(),shxText:nShx,glyphsReplaced:nGlyph,pdfText:nTxt,paths:raw.length}};
}
function cadImg(page,id){
  try{if(typeof id!=='string')id=id&&id.data?null:null;let o=null;
    if(page.objs.has(id))o=page.objs.get(id);else if(page.commonObjs.has(id))o=page.commonObjs.get(id);if(!o)return null;
    const cv=document.createElement('canvas');cv.width=o.width;cv.height=o.height;const cx=cv.getContext('2d');
    if(o.bitmap)cx.drawImage(o.bitmap,0,0);
    else if(o.data){const d=cx.createImageData(o.width,o.height),src=o.data,n=o.width*o.height;
      if(o.kind===3)d.data.set(src.subarray?src.subarray(0,n*4):src.slice(0,n*4));
      else if(o.kind===2){for(let i=0,j=0;i<n;i++,j+=3){d.data[4*i]=src[j];d.data[4*i+1]=src[j+1];d.data[4*i+2]=src[j+2];d.data[4*i+3]=255}}
      else if(o.kind===1){const rb=(o.width+7)>>3;for(let y=0;y<o.height;y++)for(let x=0;x<o.width;x++){const v=(src[y*rb+(x>>3)]>>(7-(x&7)))&1?255:0;const i=4*(y*o.width+x);d.data[i]=d.data[i+1]=d.data[i+2]=v;d.data[i+3]=255}}
      else return null;cx.putImageData(d,0,0)}
    else return null;
    return cv.toDataURL('image/png');}catch(e){console.warn('image',e);return null}
}
const cadImgCache=new Map();function cadImgEl(src){let im=cadImgCache.get(src);if(!im){im=new Image();im.onload=()=>{if(cadActive(curSheet))cadRender()};im.src=src;cadImgCache.set(src,im)}return im}
/* text entities store their string in s2 (s is the "stroked" flag) */
function cadBBox(e){
  if(e.t==='L'){let a=1e9,b=1e9,c=-1e9,d=-1e9;for(let i=0;i<e.p.length;i+=2){const x=e.p[i],y=e.p[i+1];if(x<a)a=x;if(y<b)b=y;if(x>c)c=x;if(y>d)d=y}e.bb=[a,b,c,d]}
  else if(e.t==='C')e.bb=[e.x-e.r,e.y-e.r,e.x+e.r,e.y+e.r];
  else if(e.t==='I'){const m=e.m,q=[[0,0],[1,0],[1,1],[0,1]].map(([a,b])=>mapp(m,a,b));e.bb=[Math.min(...q.map(p=>p[0])),Math.min(...q.map(p=>p[1])),Math.max(...q.map(p=>p[0])),Math.max(...q.map(p=>p[1]))]}
  else if(e.t==='T'){const q=cadTextQuad(e);e.bb=[Math.min(...q.map(p=>p[0])),Math.min(...q.map(p=>p[1])),Math.max(...q.map(p=>p[0])),Math.max(...q.map(p=>p[1]))]}
  return e;
}
function cadTextW(e){return measW(e.s2,e.h/0.716)*(e.wf||1)}
function cadTextQuad(e){const w=cadTextW(e),c=Math.cos(e.rot||0),s=Math.sin(e.rot||0),h=e.h;return [[0,0],[w,0],[w,h],[0,h]].map(([a,b])=>[e.x+a*c-b*s,e.y+a*s+b*c])}

/* ---------- rendering on the viewer canvas ---------- */
function cadXform(sc){const t=vp1.transform;return [t[0]*sc,t[1]*sc,t[2]*sc,t[3]*sc,t[4]*sc,t[5]*sc]}
function cadDrawEnts(ctx,ents,sc,opt){
  opt=opt||{};const c=cadSheet();const L=c.layers,minW=1/sc;
  ctx.lineCap='round';ctx.lineJoin='round';
  for(const e of ents){if(L[e.ly]&&!L[e.ly].on)continue;const col=opt.color||e.c||'#000000';const dx=opt.dx||0,dy=opt.dy||0;
    if(e.t==='I'){const im=cadImgEl(e.src);if(im.complete&&im.naturalWidth){ctx.save();const m=e.m;ctx.transform(m[0],m[1],m[2],m[3],m[4]+dx,m[5]+dy);ctx.translate(0,1);ctx.scale(1,-1);ctx.drawImage(im,0,0,1,1);ctx.restore()}if(opt.color){ctx.save();ctx.strokeStyle=col;ctx.lineWidth=minW*2;const b=e.bb;ctx.strokeRect(b[0]+dx,b[1]+dy,b[2]-b[0],b[3]-b[1]);ctx.restore()}continue}
    if(e.t==='T'){ctx.save();ctx.translate(e.x+dx,e.y+dy);ctx.rotate(e.rot||0);ctx.scale(e.wf||1,-1);ctx.fillStyle=col;ctx.font=(e.h/0.716)+'px Arial, Helvetica, sans-serif';ctx.textBaseline='alphabetic';ctx.fillText(e.s2,0,0);ctx.restore();continue}
    ctx.beginPath();
    if(e.t==='C')ctx.arc(e.x+dx,e.y+dy,e.r,0,Math.PI*2);
    else{const p=e.p;ctx.moveTo(p[0]+dx,p[1]+dy);for(let i=2;i<p.length;i+=2)ctx.lineTo(p[i]+dx,p[i+1]+dy);if(e.cl)ctx.closePath()}
    if(e.f&&!opt.noFill){ctx.fillStyle=opt.color||e.f;ctx.fill()}
    if(e.s||opt.color){ctx.strokeStyle=col;ctx.lineWidth=Math.max(e.w||0,minW)*(opt.wMul||1);if(e.dash&&!opt.color)ctx.setLineDash(e.dash);ctx.stroke();if(e.dash)ctx.setLineDash([])}
  }
}
let cadCache=null;
function cadRender(opt){
  opt=opt||{};const c=cadSheet();if(!c||!vp1)return;
  const dpr=window.devicePixelRatio||1;let sc=zoom*dpr;const maxPx=36e6;if(vp1.width*vp1.height*sc*sc>maxPx)sc=Math.sqrt(maxPx/(vp1.width*vp1.height));
  const cv=$('pdfCanvas'),W=Math.floor(vp1.width*sc),H=Math.floor(vp1.height*sc);if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H}
  const ctx=cv.getContext('2d');ctx.setTransform(1,0,0,1,0,0);
  const move=cadDrag&&cadDrag.kind==='move'&&cadDrag.moved;
  if(move&&cadCache&&cadCache.width===W){ctx.drawImage(cadCache,0,0)}
  else{if(cadModel&&cadMode)cadModelBg(ctx,W,H,sc);else{ctx.fillStyle='#fff';ctx.fillRect(0,0,W,H)}ctx.setTransform(...cadXform(sc));
    const sel=c.ents.filter(e=>cadSel.has(e.id));
    cadDrawEnts(ctx,move?c.ents.filter(e=>!cadSel.has(e.id)):c.ents,sc);
    if(move){cadCache=document.createElement('canvas');cadCache.width=W;cadCache.height=H;cadCache.getContext('2d').drawImage(cv,0,0)}
    else if(sel.length&&cadMode){cadDrawEnts(ctx,sel,sc,{color:'#0a7cff',wMul:2.2,noFill:false})}
    ctx.setTransform(1,0,0,1,0,0)}
  if(move){ctx.setTransform(...cadXform(sc));cadDrawEnts(ctx,c.ents.filter(e=>cadSel.has(e.id)),sc,{color:'#0a7cff',dx:cadDrag.dx,dy:cadDrag.dy,wMul:2});ctx.setTransform(1,0,0,1,0,0)}
  window.__lastRender={sheet:curSheet,zoom,w:cv.width,h:cv.height,cad:true};
}

/* ---------- hit testing / snapping ---------- */
function segDist(px,py,ax,ay,bx,by){const dx=bx-ax,dy=by-ay,l=dx*dx+dy*dy;let t=l?((px-ax)*dx+(py-ay)*dy)/l:0;t=Math.max(0,Math.min(1,t));return Math.hypot(px-ax-t*dx,py-ay-t*dy)}
function cadVisible(e){const L=cadSheet().layers[e.ly];return !L||(L.on&&!L.lock)}
function cadPick(p,tol){
  const c=cadSheet();let best=null,bd=tol;
  for(let k=c.ents.length-1;k>=0;k--){const e=c.ents[k];if(!cadVisible(e))continue;const b=e.bb;if(p.x<b[0]-tol||p.x>b[2]+tol||p.y<b[1]-tol||p.y>b[3]+tol)continue;let d=1e9;
    if(e.t==='C'){d=Math.abs(Math.hypot(p.x-e.x,p.y-e.y)-e.r);if(e.f&&Math.hypot(p.x-e.x,p.y-e.y)<e.r)d=0}
    else if(e.t==='T'||e.t==='I'){d=0}
    else{for(let i=2;i<e.p.length;i+=2)d=Math.min(d,segDist(p.x,p.y,e.p[i-2],e.p[i-1],e.p[i],e.p[i+1]));if(e.cl&&e.p.length>4)d=Math.min(d,segDist(p.x,p.y,e.p[e.p.length-2],e.p[e.p.length-1],e.p[0],e.p[1]))}
    if(d<bd||(d===bd&&!best)){bd=d;best=e;if(d===0)break}}
  return best;
}
function cadSnap(p){
  if(!cadOpts.snap)return null;const c=cadSheet(),tol=9/zoom;let best=null,bd=tol;
  const test=(x,y,k)=>{const d=Math.hypot(p.x-x,p.y-y);if(d<bd){bd=d;best={x:r2(x),y:r2(y),k}}};
  for(const e of c.ents){if(!cadVisible(e))continue;const b=e.bb;if(p.x<b[0]-tol||p.x>b[2]+tol||p.y<b[1]-tol||p.y>b[3]+tol)continue;
    if(e.t==='C'){test(e.x,e.y,'center');test(e.x+e.r,e.y,'quad');test(e.x-e.r,e.y,'quad');test(e.x,e.y+e.r,'quad');test(e.x,e.y-e.r,'quad')}
    else if(e.t==='T')test(e.x,e.y,'insert');
    else{const q=e.p;for(let i=0;i<q.length;i+=2){test(q[i],q[i+1],'end');if(i>=2&&q.length<=40)test((q[i]+q[i-2])/2,(q[i+1]+q[i-1])/2,'mid')}}}
  return best;
}
function cadOrtho(p){if(!cadOpts.ortho||!cadPts.length)return p;const a=cadPts[cadPts.length-1];return Math.abs(p.x-a.x)>Math.abs(p.y-a.y)?{x:p.x,y:a.y}:{x:a.x,y:p.y}}
function cadPoint(e){let p=evtToPdf(e);const s=cadSnap(p);cadSnapPt=s;if(s)p={x:s.x,y:s.y};else p=cadOrtho(p);return p}

/* ---------- undo (per operation, stores entities before/after) ---------- */
function cadCommit(before,after,label,app){
  const c=cadSheet();cadUndoSt.push({sheet:(cadModel&&cadMode?'M':curSheet),before:before.map(e=>JSON.parse(JSON.stringify(e))),after:after.map(e=>JSON.parse(JSON.stringify(e))),label,app:app||null});if(cadUndoSt.length>200)cadUndoSt.shift();cadRedoSt=[];
  if(before.length||after.length)c.edited=true;if(cadModel&&cadMode)cadModelFlush(cadTouched(before.concat(after)));markDirty();if(app)refreshAll();cadRefresh();
}
function cadApply(op,rev){const c=cadData(op.sheet);const rm=new Set((rev?op.after:op.before).map(e=>e.id)),add=(rev?op.before:op.after);
  const map=new Map(c.ents.map((e,i)=>[e.id,i]));
  // replace in place to keep draw order, append new ones
  const keep=c.ents.filter(e=>!rm.has(e.id)||add.some(a=>a.id===e.id));
  const out=keep.map(e=>{const a=add.find(x=>x.id===e.id);return a?JSON.parse(JSON.stringify(a)):e});
  add.forEach(a=>{if(!map.has(a.id)||!keep.some(e=>e.id===a.id))out.push(JSON.parse(JSON.stringify(a)))});
  c.ents=out.filter((e,i,arr)=>arr.findIndex(x=>x.id===e.id)===i);cadSel.clear();c.edited=true;
}
function cadUndo(){const op=cadUndoSt.pop();if(!op)return toast('CAD: không còn gì để hoàn tác');if(op.sheet!=='M'&&op.sheet!==curSheet)gotoSheet(op.sheet);
  // undo: remove "after" ids, restore "before"
  const c=cadData(op.sheet);if(!c)return;const aIds=new Set(op.after.map(e=>e.id));const bMap=new Map(op.before.map(e=>[e.id,e]));
  const out=[];c.ents.forEach(e=>{if(bMap.has(e.id)){out.push(JSON.parse(JSON.stringify(bMap.get(e.id))));bMap.delete(e.id)}else if(!aIds.has(e.id))out.push(e)});
  bMap.forEach(e=>out.push(JSON.parse(JSON.stringify(e))));c.ents=out;if(op.sheet==='M')cadModelFlush(cadTouched(op.before.concat(op.after)));cadRedoSt.push(op);cadSel.clear();cadSelX.clear();if(op.app)restoreSnap(op.app.before);cadRefresh();toast('CAD: đã hoàn tác '+(op.label||''))}
function cadRedo(){const op=cadRedoSt.pop();if(!op)return toast('CAD: không còn gì để làm lại');
  const c=cadData(op.sheet);if(!c)return;const bIds=new Set(op.before.map(e=>e.id));const aMap=new Map(op.after.map(e=>[e.id,e]));
  const out=[];c.ents.forEach(e=>{if(aMap.has(e.id)){out.push(JSON.parse(JSON.stringify(aMap.get(e.id))));aMap.delete(e.id)}else if(!bIds.has(e.id))out.push(e)});
  aMap.forEach(e=>out.push(JSON.parse(JSON.stringify(e))));c.ents=out;if(op.sheet==='M')cadModelFlush(cadTouched(op.before.concat(op.after)));cadUndoSt.push(op);cadSel.clear();cadSelX.clear();if(op.app)restoreSnap(op.app.after);cadRefresh();toast('CAD: đã làm lại '+(op.label||''))}
void cadApply;

/* ---------- editing operations ---------- */
function cadNew(e){const c=cadSheet();e.id=c.next++;e.ly=e.ly||c.cur||'0';if(!c.layers[e.ly])c.layers[e.ly]={on:true,lock:false};e.c=e.c||(S.cadCfg&&S.cadCfg.drawColor)||'#000000';if(e.w==null)e.w=0.35;if(e.s==null)e.s=true;if(e.f===undefined)e.f=null;return cadBBox(e)}
/* weld marks (W box + arrows) and WM title block / table as CAD-selectable objects (PDF coords) */
function cadOff(s){return cadModel&&cadMode&&cadModel.off[s]?cadModel.off[s]:{x:0,y:0}}
function blkRefS(k,s){const c=curSheet;curSheet=+s;try{return blkRef(k)}finally{curSheet=c}}
function cadXItems(){
  const L=[],sheets=cadModel&&cadMode?cadModel.order:[curSheet];
  sheets.forEach(s=>{const o=cadOff(s),X=q=>({x:q.x+o.x,y:q.y+o.y});
    S.welds.filter(w=>w.sheet===s&&w.bubble).forEach(w=>{const {bw,bh,k}=boxSize(w),b=X(w.bubble),box=[b.x-bw/2,b.y-bh/2-9*k,b.x+bw/2,b.y+bh/2];let bb=box.slice();const pts=(w.targets||[]).map(X);
      pts.forEach(t=>{bb=[Math.min(bb[0],t.x),Math.min(bb[1],t.y),Math.max(bb[2],t.x),Math.max(bb[3],t.y)]});L.push({key:'w:'+w.uid,w,s,box,bb,pts})});
    const t=S.titleBlocks[s];if(t&&t.show){const p=X(t),box=[p.x,p.y-74,p.x+250,p.y];L.push({key:'b:tb:'+s,s,box,bb:box,pts:[]})}
    const T=S.tables[s];if(T&&T.show){const z=tableSize(s),p=X(T),box=[p.x,p.y-z.h,p.x+z.w,p.y];L.push({key:'b:tbl:'+s,s,box,bb:box,pts:[]})}});
  return L}
function cadPickX(p){const tol=2/zoom,L=cadXItems(),inb=(b)=>p.x>=b[0]-tol&&p.x<=b[2]+tol&&p.y>=b[1]-tol&&p.y<=b[3]+tol;
  for(let i=L.length-1;i>=0;i--)if(L[i].w&&inb(L[i].box))return L[i];for(const o of L)if(!o.w&&inb(o.box))return o;return null}
function cadXSel(){const L=cadXItems().filter(o=>cadSelX.has(o.key));return {all:L,welds:L.filter(o=>o.w).map(o=>o.w),blocks:L.filter(o=>!o.w).map(o=>o.key)}}
function cadXState(){const X=cadXSel();return {w:X.welds.map(w=>{const o=cadOff(w.sheet);return {uid:w.uid,b:{x:w.bubble.x+o.x,y:w.bubble.y+o.y},t:(w.targets||[]).map(q=>({x:q.x+o.x,y:q.y+o.y}))}}),
  b:X.blocks.map(k=>{const [,kk,ss]=k.split(':'),s=+ss,o=cadOff(s),r=blkRefS(kk,s);return {k:kk,s,x:r.x+o.x,y:r.y+o.y}})}}
function cadXPut(st,dx,dy){
  st.w.forEach(q=>{const w=getW(q.uid);if(!w)return;const nb={x:q.b.x+dx,y:q.b.y+dy},s=cadModel&&cadMode?cadSheetAtX(nb.x):w.sheet,o=cadOff(s);w.sheet=s;w.bubble={x:r2(nb.x-o.x),y:r2(nb.y-o.y)};w.targets=q.t.map(t=>({x:r2(t.x+dx-o.x),y:r2(t.y+dy-o.y)}))});
  st.b.forEach(q=>{const o=cadOff(q.s),r=blkRefS(q.k,q.s);r.x=r2(q.x+dx-o.x);r.y=r2(q.y+dy-o.y)})}
function cadSelected(){const c=cadSheet();return c?c.ents.filter(e=>cadSel.has(e.id)):[]}
function cadMoveEnts(list,dx,dy){list.forEach(e=>{if(e.t==='I'){e.m[4]=+(e.m[4]+dx).toFixed(4);e.m[5]=+(e.m[5]+dy).toFixed(4)}if(e.t==='L')for(let i=0;i<e.p.length;i+=2){e.p[i]=r2(e.p[i]+dx);e.p[i+1]=r2(e.p[i+1]+dy)}else{e.x=r2(e.x+dx);e.y=r2(e.y+dy)}cadBBox(e)})}
async function cadDelete(){const sel=cadSelected(),X=cadXSel();if(!sel.length&&!X.all.length)return toast('CAD: chưa chọn đối tượng','warn');const c=cadSheet();let app=null;
  if(X.all.length){if(!await confirmBox('Xóa trong CAD',`Vùng chọn có ${sel.length} nét CAD${X.welds.length?`, <b>${X.welds.length} ô mối hàn (${esc(sortWelds(X.welds).map(w=>w.id).join(', '))})</b>`:''}${X.blocks.length?`, ${X.blocks.length} bảng Weld Map / khung tiêu đề`:''}.<br>Ô mối hàn sẽ bị xóa khỏi Weld Map, bảng chỉ bị ẩn. Có thể hoàn tác bằng Ctrl+Z.`,'Xóa',true))return;
    app={before:snapshot()};const ws=new Set(X.welds);S.welds=S.welds.filter(w=>!ws.has(w));X.blocks.forEach(k=>{const [,kk,s]=k.split(':');const o=kk==='tb'?S.titleBlocks[+s]:S.tables[+s];if(o)o.show=false});if(!getW(selUid))selUid=null;cadSelX.clear();app.after=snapshot()}
  const before=sel.map(e=>JSON.parse(JSON.stringify(e)));c.ents=c.ents.filter(e=>!cadSel.has(e.id));cadSel.clear();cadCommit(before,[],'xóa',app);toast('CAD: đã xóa '+[before.length?before.length+' nét':'',X.welds.length?X.welds.length+' ô mối hàn':'',X.blocks.length?X.blocks.length+' bảng (ẩn)':''].filter(Boolean).join(', '))}
function cadMoveSel(dx,dy,copy){const sel=cadSelected(),hasX=cadSelX.size>0;if(!sel.length&&!hasX)return;
  if(copy&&hasX)toast('CAD: ô mối hàn / bảng không sao chép bằng CAD (dùng Nhân bản ở tab Mối hàn). Chỉ sao chép nét CAD.','warn',5000);
  if(copy&&!sel.length)return;
  if(copy){const c=cadSheet();const nw=sel.map(e=>{const n=JSON.parse(JSON.stringify(e));n.id=c.next++;return n});cadMoveEnts(nw,dx,dy);c.ents.push(...nw);cadSel=new Set(nw.map(e=>e.id));cadCommit([],nw,'sao chép');toast(`CAD: đã sao chép ${nw.length} đối tượng`)}
  else{let app=null;if(hasX){app={before:snapshot()};const s0=new Map(S.welds.map(w=>[w.uid,w.sheet]));cadXPut(cadXState(),dx,dy);app.after=snapshot();const ch=sortWelds(S.welds.filter(w=>s0.get(w.uid)!==w.sheet));if(ch.length){toast(ch.map(w=>w.id+' → khung '+shOf(w.sheet)).join(', '),'ok',6000);log('Chuyển khung: '+ch.map(w=>w.id+' sang tờ '+w.sheet+' ('+shOf(w.sheet)+')').join(', '),'OK')}}const before=sel.map(e=>JSON.parse(JSON.stringify(e)));cadMoveEnts(sel,dx,dy);cadCommit(before,sel,'dời',app);}}
function cadSetProp(k,v){const sel=cadSelected();if(!sel.length)return;const before=sel.map(e=>JSON.parse(JSON.stringify(e)));
  sel.forEach(e=>{if(k==='s2'&&e.t!=='T')return;if((k==='h'||k==='wf'||k==='rotDeg')&&e.t!=='T')return;if(k==='rotDeg')e.rot=(+v||0)*Math.PI/180;else e[k]=['w','h','wf'].includes(k)?(+v||0):v;if(k==='ly'&&!cadSheet().layers[v])cadSheet().layers[v]={on:true,lock:false};cadBBox(e)});
  cadCommit(before,sel,'sửa thuộc tính')}
async function cadTextDialog(p,e){
  const v=await ask(e?'Sửa chữ':'Thêm chữ',`<div class="frm" style="padding:0"><label>Nội dung</label><input id="ctS" value="${esc(e?e.s2:'')}"><label>Chiều cao (mm giấy)</label><input id="ctH" type="number" step="0.1" value="${e?(e.h*CAD_PT2MM).toFixed(2):'2.5'}"><label>Góc xoay (độ)</label><input id="ctR" type="number" value="${e?Math.round((e.rot||0)*180/Math.PI):0}"></div>`,
    [{label:'OK',cls:'pri',value:b=>({s:b.querySelector('#ctS').value,h:+b.querySelector('#ctH').value||2.5,r:+b.querySelector('#ctR').value||0})},{label:'Huỷ',value:null}]);
  if(!v||!v.s.trim())return;
  if(e){const before=[JSON.parse(JSON.stringify(e))];e.s2=v.s;e.h=r2(v.h/CAD_PT2MM);e.rot=v.r*Math.PI/180;cadBBox(e);cadCommit(before,[e],'sửa chữ');return}
  const n=cadNew({t:'T',s2:v.s,x:p.x,y:p.y,h:r2(v.h/CAD_PT2MM),rot:v.r*Math.PI/180,wf:1,w:0});cadSheet().ents.push(n);cadSel=new Set([n.id]);cadCommit([],[n],'thêm chữ');
}

/* ---------- pointer handling (called from the viewer when CAD mode is on) ---------- */
const CAD_TOOLS={select:['CAD – CHỌN','Bấm để chọn (nét CAD, ô W, bảng Weld Map), Shift+bấm để chọn thêm. Kéo chỗ trống: trái→phải chọn đối tượng nằm trong khung, phải→trái chọn đối tượng chạm khung. Kéo đối tượng đã chọn để dời. Kéo chuột phải / chuột giữa để di chuyển bản vẽ. Del = xóa.'],
  move:['CAD – DỜI','Bấm điểm gốc rồi điểm đích (có bắt điểm). Esc = thôi.'],copy:['CAD – SAO CHÉP','Bấm điểm gốc rồi điểm đích. Bấm tiếp để sao chép nhiều lần. Esc = xong.'],
  line:['CAD – ĐƯỜNG THẲNG','Bấm điểm đầu, các điểm tiếp theo nối liên tục. Esc / chuột phải = xong.'],pline:['CAD – POLYLINE','Bấm các điểm, Enter / chuột phải / bấm đúp = xong. Bấm lại điểm đầu = khép kín.'],
  rect:['CAD – HÌNH CHỮ NHẬT','Bấm 2 góc đối diện.'],circle:['CAD – ĐƯỜNG TRÒN','Bấm tâm rồi bấm điểm trên đường tròn.'],text:['CAD – CHỮ','Bấm vị trí chèn chữ.'],
  scale:['CAD – SCALE','Chọn đối tượng trước, rồi bấm điểm gốc (có bắt điểm) và nhập hệ số. Esc = thôi.'],
  measure:['CAD – ĐO','Bấm 2 điểm để đo khoảng cách (mm trên giấy và theo tỷ lệ).']};
function cadSetTool(t){cadTool=t;cadPts=[];cadDrag=null;document.querySelectorAll('#cadBar [data-ct]').forEach(b=>b.classList.toggle('on',b.dataset.ct===t));
  $('modeLbl').textContent=CAD_TOOLS[t][0];$('modeHint').textContent=CAD_TOOLS[t][1];$('viewer').classList.toggle('add',t!=='select');cadTmp()}
function cadDown(e){
  if(e.button!==0)return;const c=cadSheet();if(!c)return;
  const raw=evtToPdf(e),p=cadTool==='select'?raw:cadPoint(e);
  if(cadTool==='select'){
    const hx=cadPickX(raw);
    if(hx){if(e.shiftKey){cadSelX.has(hx.key)?cadSelX.delete(hx.key):cadSelX.add(hx.key)}else if(!cadSelX.has(hx.key)){cadSel.clear();cadSelX=new Set([hx.key])}cadRefresh();
      cadDrag={kind:'move',start:raw,dx:0,dy:0,moved:false,xst:cadXState()};$('overlay').setPointerCapture(e.pointerId);return}
    const hit=cadPick(raw,5/zoom);
    if(hit&&cadSel.has(hit.id)&&!e.shiftKey){cadDrag={kind:'move',start:raw,dx:0,dy:0,moved:false,xst:cadXState()};$('overlay').setPointerCapture(e.pointerId);return}
    if(hit){if(e.shiftKey){cadSel.has(hit.id)?cadSel.delete(hit.id):cadSel.add(hit.id)}else{cadSel=new Set([hit.id]);cadSelX.clear()}cadRefresh();
      cadDrag={kind:'move',start:raw,dx:0,dy:0,moved:false,xst:cadXState()};$('overlay').setPointerCapture(e.pointerId);return}
    if(!e.shiftKey){cadSel.clear();cadSelX.clear()}cadDrag={kind:'win',start:raw,end:raw};$('overlay').setPointerCapture(e.pointerId);cadRefresh();return}
  if(cadTool==='move'||cadTool==='copy'){if(!cadSelected().length&&!cadSelX.size){toast('CAD: chọn đối tượng trước (công cụ Chọn)','warn');return}
    if(!cadPts.length){cadPts=[p];cadTmp();return}const a=cadPts[0];cadMoveSel(p.x-a.x,p.y-a.y,cadTool==='copy');if(cadTool==='move')cadPts=[];cadTmp();return}
  if(cadTool==='line'){if(cadPts.length){const a=cadPts[cadPts.length-1];const n=cadNew({t:'L',p:[a.x,a.y,p.x,p.y],cl:false});c.ents.push(n);cadCommit([],[n],'vẽ line')}cadPts.push(p);cadTmp();return}
  if(cadTool==='pline'){if(e.detail>=2&&cadPts.length>=2){cadFinishPline(false);return}
    if(cadPts.length>=2&&Math.hypot(p.x-cadPts[0].x,p.y-cadPts[0].y)<6/zoom){cadFinishPline(true);return}cadPts.push(p);cadTmp();return}
  if(cadTool==='rect'){if(!cadPts.length){cadPts=[p];cadTmp();return}const a=cadPts[0];const n=cadNew({t:'L',p:[a.x,a.y,p.x,a.y,p.x,p.y,a.x,p.y],cl:true});c.ents.push(n);cadPts=[];cadCommit([],[n],'vẽ hình chữ nhật');return}
  if(cadTool==='circle'){if(!cadPts.length){cadPts=[p];cadTmp();return}const a=cadPts[0],r=Math.hypot(p.x-a.x,p.y-a.y);if(r<0.2)return;const n=cadNew({t:'C',x:a.x,y:a.y,r:r2(r)});c.ents.push(n);cadPts=[];cadCommit([],[n],'vẽ đường tròn');return}
  if(cadTool==='text'){cadTextDialog(p);return}
  if(cadTool==='scale'){cadScaleAt(p);return}
  if(cadTool==='measure'){if(!cadPts.length){cadPts=[p];cadTmp();return}const a=cadPts[0],d=Math.hypot(p.x-a.x,p.y-a.y)*CAD_PT2MM,k=+(S.cadCfg&&S.cadCfg.scale)||1;
    toast(`Khoảng cách: ${d.toFixed(2)} mm trên giấy${k!==1?` = ${(d*k).toFixed(1)} mm theo tỷ lệ 1:${k}`:''}  (ΔX ${(Math.abs(p.x-a.x)*CAD_PT2MM).toFixed(2)}, ΔY ${(Math.abs(p.y-a.y)*CAD_PT2MM).toFixed(2)})`,'ok',8000);cadPts=[];cadTmp();return}
}
function cadFinishPline(close){const c=cadSheet();if(cadPts.length>=2){const n=cadNew({t:'L',p:cadPts.flatMap(q=>[q.x,q.y]),cl:!!close});c.ents.push(n);cadCommit([],[n],'vẽ polyline')}cadPts=[];cadTmp()}
function cadMoveEvt(e){
  if(!cadMode||!vp1)return;
  if(cadDrag&&cadDrag.kind==='move'){const p=evtToPdf(e);let dx=p.x-cadDrag.start.x,dy=p.y-cadDrag.start.y;
    if(!cadDrag.moved&&Math.hypot(dx,dy)*zoom<3)return;cadDrag.moved=true;const s=cadSnap(p);cadSnapPt=s;if(s){dx=s.x-cadDrag.start.x;dy=s.y-cadDrag.start.y}cadDrag.dx=dx;cadDrag.dy=dy;cadRender();if(cadDrag.xst&&(cadDrag.xst.w.length||cadDrag.xst.b.length)){cadXPut(cadDrag.xst,dx,dy);drawOverlay()}cadTmp();return}
  if(cadDrag&&cadDrag.kind==='win'){cadDrag.end=evtToPdf(e);cadTmp();return}
  if(cadTool!=='select'){const p=cadPoint(e);cadTmp(p)}
}
function cadUpEvt(){
  if(!cadMode||!cadDrag)return;const d=cadDrag;cadDrag=null;
  if(d.kind==='move'){cadCache=null;if(d.xst)cadXPut(d.xst,0,0);if(d.moved&&(d.dx||d.dy))cadMoveSel(d.dx,d.dy,false);else cadRefresh();return}
  if(d.kind==='win'){const a=d.start,b=d.end,x0=Math.min(a.x,b.x),x1=Math.max(a.x,b.x),y0=Math.min(a.y,b.y),y1=Math.max(a.y,b.y);
    if((x1-x0)*zoom>3||(y1-y0)*zoom>3){const cross=b.x<a.x;cadSheet().ents.forEach(e=>{if(!cadVisible(e))return;const q=e.bb;
      const inside=q[0]>=x0&&q[2]<=x1&&q[1]>=y0&&q[3]<=y1,touch=q[2]>=x0&&q[0]<=x1&&q[3]>=y0&&q[1]<=y1;if(cross?touch:inside)cadSel.add(e.id)});
      cadXItems().forEach(o=>{const q=o.bb,b=o.box,inside=q[0]>=x0&&q[2]<=x1&&q[1]>=y0&&q[3]<=y1,touch=(b[2]>=x0&&b[0]<=x1&&b[3]>=y0&&b[1]<=y1)||o.pts.some(t=>t.x>=x0&&t.x<=x1&&t.y>=y0&&t.y<=y1);if(cross?touch:inside)cadSelX.add(o.key)})}
    cadTmp();cadRefresh();}
}
/* temporary graphics (rubber band, window, snap marker) drawn in the SVG overlay */
function cadTmp(cur){
  const sv=$('overlay');let g=sv.querySelector('#cadTmp');if(g)g.remove();if(!cadMode||!vp1)return;
  g=svgEl('g',{id:'cadTmp','pointer-events':'none'});const V=(q)=>toView(q.x,q.y),blue='#0a7cff',sw=1.2/zoom;
  cadXItems().filter(o=>!o.w&&cadSelX.has(o.key)).forEach(o=>{const a=V({x:o.box[0],y:o.box[3]}),z=V({x:o.box[2],y:o.box[1]});g.appendChild(svgEl('rect',{x:a.x-2,y:a.y-2,width:z.x-a.x+4,height:z.y-a.y+4,fill:'rgba(10,124,255,.10)',stroke:blue,'stroke-width':sw*1.5}))});
  if(cadDrag&&cadDrag.kind==='win'){const a=V(cadDrag.start),b=V(cadDrag.end),cross=cadDrag.end.x<cadDrag.start.x;
    g.appendChild(svgEl('rect',{x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),width:Math.abs(b.x-a.x),height:Math.abs(b.y-a.y),fill:cross?'rgba(30,170,80,.10)':'rgba(10,124,255,.10)',stroke:cross?'#1b9a4b':blue,'stroke-width':sw,'stroke-dasharray':cross?(4/zoom)+','+(3/zoom):null}))}
  if(cur&&cadPts.length){const pts=cadPts.concat([cur]).map(V);const last=V(cadPts[cadPts.length-1]),c=V(cur),f=V(cadPts[0]);
    if(cadTool==='rect')g.appendChild(svgEl('rect',{x:Math.min(f.x,c.x),y:Math.min(f.y,c.y),width:Math.abs(c.x-f.x),height:Math.abs(c.y-f.y),fill:'none',stroke:blue,'stroke-width':sw}));
    else if(cadTool==='circle')g.appendChild(svgEl('circle',{cx:f.x,cy:f.y,r:Math.hypot(c.x-f.x,c.y-f.y),fill:'none',stroke:blue,'stroke-width':sw}));
    else if(cadTool==='move'||cadTool==='copy'||cadTool==='measure'){g.appendChild(svgEl('line',{x1:f.x,y1:f.y,x2:c.x,y2:c.y,stroke:blue,'stroke-width':sw,'stroke-dasharray':(3/zoom)+','+(2/zoom)}));
      if(cadTool==='measure'){const t=svgEl('text',{x:c.x+6/zoom,y:c.y-6/zoom,'font-size':11/zoom,fill:blue,'font-family':'Arial'});t.textContent=(Math.hypot(cur.x-cadPts[0].x,cur.y-cadPts[0].y)*CAD_PT2MM).toFixed(2)+' mm';g.appendChild(t)}
      if(cadTool!=='measure'){const sel=cadSelected();const dx=cur.x-cadPts[0].x,dy=cur.y-cadPts[0].y;sel.slice(0,400).forEach(e=>{const b=e.bb,a=V({x:b[0]+dx,y:b[3]+dy}),z=V({x:b[2]+dx,y:b[1]+dy});g.appendChild(svgEl('rect',{x:a.x,y:a.y,width:Math.max(0.5,z.x-a.x),height:Math.max(0.5,z.y-a.y),fill:'none',stroke:blue,'stroke-width':sw*0.6}))})}}
    else g.appendChild(svgEl('polyline',{points:pts.map(q=>q.x+','+q.y).join(' '),fill:'none',stroke:blue,'stroke-width':sw}));void last}
  else if(cadPts.length&&cadTool==='pline'){g.appendChild(svgEl('polyline',{points:cadPts.map(V).map(q=>q.x+','+q.y).join(' '),fill:'none',stroke:blue,'stroke-width':sw}))}
  if(cadSnapPt&&(cadTool!=='select'||(cadDrag&&cadDrag.kind==='move'))){const s=V(cadSnapPt),z=5/zoom;
    g.appendChild(cadSnapPt.k==='mid'?svgEl('polygon',{points:`${s.x},${s.y-z} ${s.x+z},${s.y+z} ${s.x-z},${s.y+z}`,fill:'none',stroke:'#e8590c','stroke-width':sw*1.3}):cadSnapPt.k==='center'?svgEl('circle',{cx:s.x,cy:s.y,r:z,fill:'none',stroke:'#e8590c','stroke-width':sw*1.3}):svgEl('rect',{x:s.x-z,y:s.y-z,width:2*z,height:2*z,fill:'none',stroke:'#e8590c','stroke-width':sw*1.3}))}
  sv.appendChild(g);
}
function cadKey(e){
  if(!cadMode)return false;const k=e.key;
  if(k==='Escape'&&cadFullOn()&&cadTool==='select'&&!cadPts.length&&!cadSel.size&&!cadSelX.size){cadFull(false);return true}
  if(k==='Escape'){if(cadTool==='pline'&&cadPts.length>=2){cadFinishPline(false);return true}cadPts=[];cadDrag=null;if(cadTool==='select'){cadSel.clear();cadSelX.clear();cadRefresh()}else cadSetTool('select');cadTmp();return true}
  if(k==='Enter'&&cadTool==='pline'){cadFinishPline(false);return true}
  if(k==='Delete'||k==='Backspace'){cadDelete();return true}
  if((e.ctrlKey||e.metaKey)&&k.toLowerCase()==='z'){e.preventDefault();cadUndo();return true}
  if((e.ctrlKey||e.metaKey)&&k.toLowerCase()==='y'){e.preventDefault();cadRedo();return true}
  if((e.ctrlKey||e.metaKey)&&k.toLowerCase()==='a'){e.preventDefault();cadSheet().ents.forEach(x=>{if(cadVisible(x))cadSel.add(x.id)});cadXItems().forEach(o=>cadSelX.add(o.key));cadRefresh();return true}
  if(e.ctrlKey||e.metaKey)return false;
  const map={k:'scale',s:'select',m:'move',c:'copy',l:'line',p:'pline',r:'rect',o:'circle',t:'text',d:'measure'};
  if(map[k.toLowerCase()]){cadSetTool(map[k.toLowerCase()]);return true}
  if(k==='F8'){cadOpts.ortho=!cadOpts.ortho;$('cadOrtho').checked=cadOpts.ortho;return true}
  if(k==='F3'){cadOpts.snap=!cadOpts.snap;$('cadSnap').checked=cadOpts.snap;return true}
  return false;
}

/* ---------- mode on/off, refresh, panel ---------- */
async function cadToggle(on){
  if(on==null)on=!cadMode;
  if(on){if(!pdfDoc)return toast('Mở bản vẽ ở bước A trước','warn');
    if(cadModelWanted()){try{toast('Đang chuyển các tờ sang CAD…');await cadModelEnter()}catch(err){console.error(err);cadModel=null;return ask('Không chuyển được sang CAD',esc(err.message||err))}}
    else if(!cadSheet()){try{const r=await cadConvert(curSheet);S.cad=S.cad||{};S.cad[curSheet]=r;
        log(`Tờ ${curSheet} đã chuyển sang CAD: ${r.ents.length} đối tượng (${r.ents.filter(e=>e.t==='L').length} line/polyline, ${r.ents.filter(e=>e.t==='C').length} đường tròn, ${r.ents.filter(e=>e.t==='T').length} chữ; ${r.src.shxText} chữ SHX đã ghép thành TEXT thay cho ${r.src.glyphsReplaced} nét chữ). Lớp: ${Object.keys(r.layers).join(', ')}`,'OK')}
      catch(err){console.error(err);prog(0,'Lỗi');return ask('Không chuyển được sang CAD',esc(err.message||err))}}
    cadMode=true;setMode('select');cadSetTool('select');cTab='cad'}
  else{cadMode=false;cadSel.clear();cadSelX.clear();cadPts=[];cadDrag=null;if(cadModel)await cadModelLeave();setMode('select');if(cTab==='cad')cTab='sel'}
  $('cadBar').style.display=cadMode?'flex':'none';$('cadBtn').classList.toggle('on',cadMode);$('viewer').classList.toggle('cadon',cadMode);
  renderPage();drawOverlay();cadTmp();renderC();
}
function cadRefresh(){if(cadActive(curSheet))cadRender();if(vp1&&curSec==='sC'){drawOverlay();cadTmp()}if(cTab==='cad'&&curSec==='sC')renderC();renderNav&&renderNav()}
function cadPanel(host){
  const c=cadSheet();
  if(!c){host.innerHTML=`<div class="pad" style="padding-top:12px"><b>Tờ ${curSheet} chưa chuyển sang CAD.</b><p class="small muted">Bấm <b>✎ CAD</b> trên thanh công cụ để chuyển các nét vector của PDF thành line, polyline, đường tròn và chữ sửa được. PDF gốc không bị sửa.</p></div>`;return}
  const sel=cadSelected(),cnt=t=>c.ents.filter(e=>e.t===t).length,one=sel.length===1?sel[0]:null,X=cadXSel(),XW=sortWelds(X.welds);
  const lys=Object.keys(c.layers).sort();
  host.innerHTML=`<div class="subh">${cadModel&&cadMode?"Bản vẽ CAD – "+cadModel.order.length+" khung liền nhau":"Bản vẽ CAD – tờ "+curSheet}</div>
  <div class="pad small">${c.ents.length} đối tượng: ${cnt('L')} line/polyline · ${cnt('C')} đường tròn · ${cnt('T')} chữ${c.edited?' · <b style="color:var(--warn)">đã sửa</b>':''}<br><span class="muted">Nguồn: ${esc(c.src&&c.src.file||'')} · ${c.src?c.src.shxText+' chữ SHX ghép thành TEXT':''}</span></div>
  <div class="subh">Đối tượng đang chọn (${sel.length+X.all.length})</div>
  ${X.all.length?`<div class="pad small">${XW.length?`Ô mối hàn: <b>${esc(XW.map(w=>w.id).join(', '))}</b> (${totPts(XW)} point)`:''}${X.blocks.length?`${XW.length?'<br>':''}Bảng: ${X.blocks.map(k=>(k.startsWith('b:tb:')?'Khung tiêu đề Weld Map':'Bảng Weld Map')+(cadModel&&cadMode?' (khung '+shNo(k.split(':')[2])+')':'')).join(', ')}`:''}${sel.length?`<br>Nét CAD: ${sel.length}`:''}</div>
   <div class="pad" style="display:flex;gap:4px;flex-wrap:wrap">${XW.length>=2?`<button class="sm pri" id="cpMerge">Gộp ${XW.length} ô W vào ${esc(XW[0].id)}</button>`:''}${XW.length===1?`<button class="sm" id="cpOpenW">Sửa thông tin ${esc(XW[0].id)}</button>`:''}${!sel.length?'<button class="sm dng" id="cpDelX">Xóa (Del)</button><button class="sm" id="cpMvX">Dời</button>':''}</div>`:''}
  ${sel.length?`<div class="frm"><label>Lớp</label><select id="cpLy">${opt(lys,one?one.ly:(new Set(sel.map(e=>e.ly)).size===1?sel[0].ly:''),'(nhiều lớp)')}</select>
   <label>Màu</label><input type="color" id="cpC" value="${esc(one?one.c:(sel[0].c||'#000000'))}" style="width:60px">
   ${sel.some(e=>e.t!=='T')?`<label>Nét (mm)</label><input id="cpW" type="number" step="0.05" value="${one&&one.t!=='T'?(one.w*CAD_PT2MM).toFixed(2):''}" placeholder="giữ nguyên">`:''}
   ${one&&one.t==='T'?`<label>Chữ</label><input id="cpS" value="${esc(one.s2)}"><label>Cao (mm giấy)</label><input id="cpH" type="number" step="0.1" value="${(one.h*CAD_PT2MM).toFixed(2)}"><label>Hệ số rộng</label><input id="cpWf" type="number" step="0.05" value="${one.wf}"><label>Góc (độ)</label><input id="cpR" type="number" value="${Math.round((one.rot||0)*180/Math.PI)}">`:''}
   ${one&&one.t==='C'?`<label>Bán kính</label><span class="small">${(one.r*CAD_PT2MM).toFixed(2)} mm giấy</span>`:''}
   ${one&&one.t==='I'?`<label>Loại</label><span class="small">Ảnh (logo) – chỉ dời / xóa được, không xuất ra DXF</span>`:''}
   ${one&&one.t==='L'?`<label>Số điểm</label><span class="small">${one.p.length/2}${one.cl?' (khép kín)':''}</span>`:''}</div>
   <div class="pad" style="display:flex;gap:4px;flex-wrap:wrap"><button class="sm dng" id="cpDel">Xóa (Del)</button><button class="sm" id="cpMv">Dời</button><button class="sm" id="cpCp">Sao chép</button></div>`:(X.all.length?'':'<div class="pad small muted">Bấm một nét hoặc một ô W trên bản vẽ để chọn, hoặc kéo khung để chọn nhiều (gồm cả ô W, mũi tên, bảng Weld Map).</div>')}
  ${dxfBackup?`<div class="box wrb" style="margin:6px 8px">Đã nhập DXF <b>${esc(dxfBackup.file)}</b>. <button class="sm" id="cpDxfBack">Khôi phục như trước khi nhập</button></div>`:''}
  ${cadFramePanel()}
  <div class="subh">Lớp (layer)</div>
  <table class="mini" style="margin:0 8px;width:calc(100% - 16px)"><thead><tr><th>Lớp</th><th class="c">Hiện</th><th class="c">Khóa</th><th class="r">Đối tượng</th><th class="c">Vẽ vào</th></tr></thead><tbody>${lys.map(n=>`<tr><td>${esc(n)}</td><td class="c"><input type="checkbox" data-lon="${esc(n)}" ${c.layers[n].on?'checked':''}></td><td class="c"><input type="checkbox" data-llk="${esc(n)}" ${c.layers[n].lock?'checked':''}></td><td class="r">${c.ents.filter(e=>e.ly===n).length}</td><td class="c"><input type="radio" name="lcur" data-lcur="${esc(n)}" ${c.cur===n?'checked':''}></td></tr>`).join('')}</tbody></table>
  <div class="pad" style="display:flex;gap:4px;margin-top:6px"><input id="cpNewLy" placeholder="tên lớp mới" style="width:140px"><button class="sm" id="cpAddLy">+ Thêm lớp</button><button class="sm" id="cpSelLy">Chọn hết lớp hiện tại</button></div>
  <div class="subh">Tỷ lệ &amp; xuất</div>
  <div class="frm"><label>Tỷ lệ bản vẽ 1:</label><input id="cpScale" type="number" min="0.001" step="any" value="${esc((S.cadCfg&&S.cadCfg.scale)||1)}"></div>
  <div class="pad small muted">Đơn vị CAD = mm trên giấy A3. Nhập tỷ lệ (vd 10 nếu view vẽ 1:10) để công cụ Đo và file DXF ra kích thước thật. Bản vẽ có nhiều view khác tỷ lệ thì chỉ đúng cho view có tỷ lệ đó.</div>
  <div class="pad" style="display:flex;gap:4px;flex-wrap:wrap"><button class="sm pri" id="cpDxf">Xuất DXF</button><button class="sm" id="cpShow">${c.show===false&&!c.edited?'Hiện bản CAD khi tắt chế độ CAD':'Nền khi tắt CAD: '+(c.show!==false||c.edited?'bản CAD':'PDF gốc')}</button><button class="sm dng" id="cpReset">Bỏ bản CAD, về PDF gốc</button></div><div style="height:10px"></div>`;
  const g=id=>host.querySelector('#'+id);
  if(g('cpLy'))g('cpLy').onchange=e=>e.target.value&&cadSetProp('ly',e.target.value);
  if(g('cpC'))g('cpC').onchange=e=>cadSetProp('c',e.target.value);
  if(g('cpW'))g('cpW').onchange=e=>{if(e.target.value!=='')cadSetProp('w',r2(+e.target.value/CAD_PT2MM))};
  if(g('cpS'))g('cpS').onchange=e=>cadSetProp('s2',e.target.value);
  if(g('cpH'))g('cpH').onchange=e=>cadSetProp('h',r2(+e.target.value/CAD_PT2MM));
  if(g('cpWf'))g('cpWf').onchange=e=>cadSetProp('wf',+e.target.value);
  if(g('cpR'))g('cpR').onchange=e=>cadSetProp('rotDeg',+e.target.value);
  cadFramePanelWire(host);if(g('cpDxfBack'))g('cpDxfBack').onclick=dxfRestoreBackup;if(cadModel&&cadMode)['cpShow','cpReset'].forEach(i=>g(i)&&(g(i).style.display='none'));if(g('cpDel'))g('cpDel').onclick=cadDelete;if(g('cpDelX'))g('cpDelX').onclick=cadDelete;if(g('cpMvX'))g('cpMvX').onclick=()=>cadSetTool('move');if(g('cpOpenW'))g('cpOpenW').onclick=()=>selectWeld(XW[0].uid);if(g('cpMerge'))g('cpMerge').onclick=async()=>{const d=XW[0];if(await mergeDialog(d,XW.slice(1))){cadSelX=new Set(['w:'+d.uid]);cTab='cad';cadRefresh()}};if(g('cpMv'))g('cpMv').onclick=()=>cadSetTool('move');if(g('cpCp'))g('cpCp').onclick=()=>cadSetTool('copy');
  host.querySelectorAll('[data-lon]').forEach(el=>el.onchange=()=>{c.layers[el.dataset.lon].on=el.checked;cadSel.clear();markDirty();cadRefresh()});
  host.querySelectorAll('[data-llk]').forEach(el=>el.onchange=()=>{c.layers[el.dataset.llk].lock=el.checked;cadSel.clear();markDirty();cadRefresh()});
  host.querySelectorAll('[data-lcur]').forEach(el=>el.onchange=()=>{c.cur=el.dataset.lcur;markDirty()});
  g('cpAddLy').onclick=()=>{const n=g('cpNewLy').value.trim().replace(/[^\w\-. ]+/g,'_');if(!n)return;if(!c.layers[n])c.layers[n]={on:true,lock:false};c.cur=n;markDirty();renderC()};
  g('cpSelLy').onclick=()=>{cadSel=new Set(c.ents.filter(e=>e.ly===c.cur&&cadVisible(e)).map(e=>e.id));cadRefresh()};
  g('cpScale').onchange=e=>{S.cadCfg=S.cadCfg||{};S.cadCfg.scale=+e.target.value||1;markDirty()};
  g('cpDxf').onclick=()=>exportDxf(cadModel&&cadMode?liveSheets():[curSheet]);
  g('cpShow').onclick=()=>{if(c.edited){toast('Tờ đã sửa CAD nên luôn dùng bản CAD làm nền','warn');return}c.show=c.show===false;markDirty();renderC();if(!cadMode)renderPage()};
  g('cpReset').onclick=async()=>{if(!await confirmBox('Bỏ bản CAD',`Bỏ toàn bộ bản CAD của tờ ${curSheet}${c.edited?' <b>(kể cả các chỉnh sửa)</b>':''} và quay về hiển thị PDF gốc? Ký hiệu mối hàn giữ nguyên.`,'Bỏ bản CAD',true))return;
    delete S.cad[curSheet];cadUndoSt=cadUndoSt.filter(o=>o.sheet!==curSheet);cadRedoSt=[];if(cadMode)await cadToggle(false);else{renderPage();renderC()}markDirty();toast('Đã quay về PDF gốc cho tờ '+curSheet,'ok')};
}

/* ---------- DXF export (AutoCAD R12 ASCII, units mm) ---------- */
const ACI=[[1,255,0,0],[2,255,255,0],[3,0,255,0],[4,0,255,255],[5,0,0,255],[6,255,0,255],[8,128,128,128],[9,192,192,192],[30,255,127,0],[250,51,51,51]];
function aci(hex){const n=parseInt(String(hex||'#000').slice(1),16),r=(n>>16)&255,g=(n>>8)&255,b=n&255;if(r+g+b<90||r+g+b>720)return 7;let best=7,bd=1e9;ACI.forEach(([i,R,G,B])=>{const d=(r-R)**2+(g-G)**2+(b-B)**2;if(d<bd){bd=d;best=i}});return best}
function dxfLayer(n){return String(n||'0').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[đĐ]/g,'D').toUpperCase().replace(/[^A-Z0-9_$\-]/g,'_').slice(0,31)||'0'}
function buildDxf(sheets,opt){
  opt=opt||{};const k=CAD_PT2MM*(+(S.cadCfg&&S.cadCfg.scale)||1),gap=40;const out=[],layers=new Set(['0']);let ox=0;
  const LM=new Map(),used=new Set(['0']);const LN=n=>{n=String(n||'0');if(n==='0')return '0';if(LM.has(n))return LM.get(n);const b=dxfLayer(n);let s=b,i=2;while(used.has(s))s=b.slice(0,27)+'_'+(i++);used.add(s);LM.set(n,s);return s};
  const g=(c,v)=>{out.push(String(c),String(v))};
  const X=(x)=>(x*k).toFixed(4),Y=(y)=>(y*k).toFixed(4);
  const ent=[],frBlk=[];let nImg=0;
  const pushPrim=(p,ly,dx,dy,pb)=>{const L=LN(ly);layers.add(L);const tx=x=>(x-pb.x0)+dx,ty=y=>(y-pb.y0)+dy;
    if(p.t==='line')ent.push(['LINE',L,aci(p.c),[[10,X(tx(p.x1))],[20,Y(ty(p.y1))],[30,0],[11,X(tx(p.x2))],[21,Y(ty(p.y2))],[31,0]]]);
    else if(p.t==='rect'){const q=[[p.x,p.y],[p.x+p.w,p.y],[p.x+p.w,p.y+p.h],[p.x,p.y+p.h]];ent.push(['POLY',L,aci(p.c),q.map(v=>[tx(v[0]),ty(v[1])]),true])}
    else if(p.t==='poly'){if(p.fill&&p.pts.length<=4){const q=p.pts.map(v=>[tx(v[0]),ty(v[1])]);while(q.length<4)q.push(q[q.length-1]);ent.push(['SOLID',L,aci(p.fill),[[10,X(q[0][0])],[20,Y(q[0][1])],[30,0],[11,X(q[1][0])],[21,Y(q[1][1])],[31,0],[12,X(q[3][0])],[22,Y(q[3][1])],[32,0],[13,X(q[2][0])],[23,Y(q[2][1])],[33,0]]])}else ent.push(['POLY',L,aci(p.c),p.pts.map(v=>[tx(v[0]),ty(v[1])]),true])}
    else if(p.t==='circle')ent.push(['CIRCLE',L,aci(p.c),[[10,X(tx(p.x))],[20,Y(ty(p.y))],[30,0],[40,(p.r*k).toFixed(4)]]]);
    else if(p.t==='text'){if(!String(p.s).trim())return;const h=p.size*0.716*k;const al=p.anchor==='middle'?1:p.anchor==='end'?2:0;const f=[[10,X(tx(p.x))],[20,Y(ty(p.y))],[30,0],[40,h.toFixed(4)],[1,String(p.s)]];if(al)f.push([72,al],[11,X(tx(p.x))],[21,Y(ty(p.y))],[31,0]);ent.push(['TEXT',L,aci(p.c),f])}};
  for(const sh of sheets){
    const pb=pageBox(sh),c=S.cad&&S.cad[sh];const dx=ox,dy=0;
    if(c){let _fs=null;for(const e of c.ents.filter(e=>!e.fr).concat(c.ents.filter(e=>e.fr))){if(c.layers[e.ly]&&!c.layers[e.ly].on&&!opt.allLayers)continue;if(e.fr&&_fs==null)_fs=ent.length;if(e.t==='I'){nImg++;continue}const L=LN(e.ly);layers.add(L);const tx=x=>(x-pb.x0)+dx,ty=y=>(y-pb.y0)+dy;
      if(e.t==='C')ent.push(['CIRCLE',L,aci(e.c),[[10,X(tx(e.x))],[20,Y(ty(e.y))],[30,0],[40,(e.r*k).toFixed(4)]]]);
      else if(e.t==='T'){if(String(e.s2||'').trim())ent.push(['TEXT',L,aci(e.c),[[10,X(tx(e.x))],[20,Y(ty(e.y))],[30,0],[40,(e.h*k).toFixed(4)],[1,String(e.s2)],[50,((e.rot||0)*180/Math.PI).toFixed(3)],[41,(e.wf||1).toFixed(3)]]])}
      else if(e.f&&!e.s&&e.p.length<=8&&e.cl){const q=[];for(let i=0;i<e.p.length;i+=2)q.push([tx(e.p[i]),ty(e.p[i+1])]);while(q.length<4)q.push(q[q.length-1]);ent.push(['SOLID',L,aci(e.f),[[10,X(q[0][0])],[20,Y(q[0][1])],[30,0],[11,X(q[1][0])],[21,Y(q[1][1])],[31,0],[12,X(q[3][0])],[22,Y(q[3][1])],[32,0],[13,X(q[2][0])],[23,Y(q[2][1])],[33,0]]])}
      else if(e.p.length===4&&!e.cl)ent.push(['LINE',L,aci(e.c),[[10,X(tx(e.p[0]))],[20,Y(ty(e.p[1]))],[30,0],[11,X(tx(e.p[2]))],[21,Y(ty(e.p[3]))],[31,0]]]);
      else{const q=[];for(let i=0;i<e.p.length;i+=2)q.push([tx(e.p[i]),ty(e.p[i+1])]);ent.push(['POLY',L,aci(e.f||e.c),q,!!e.cl])}}if(_fs!=null&&opt.frameBlock!==false)frBlk.push({name:'WM_FRAME_'+sh,ents:ent.splice(_fs)});}
    else ent.push(['TEXT','0',1,[[10,X(dx+20)],[20,Y(dy+(pb.y1-pb.y0)/2)],[30,0],[40,(5/CAD_PT2MM*k*CAD_PT2MM).toFixed(4)],[1,`SHEET ${sh}: NOT CONVERTED TO CAD (open CAD mode on this sheet first)`]]]);
    // sheet frame for orientation when several sheets are placed side by side
    {const L='WM_META';layers.add(L);ent.push(['TEXT',L,8,[[10,X(dx)],[20,Y(dy-14)],[30,0],[40,(3*k).toFixed(4)],[1,`WM|SHEET|${sh}|${dx.toFixed(4)}|${pb.x0}|${pb.y0}|${k.toFixed(9)}|${String(S.drawing.no||'').replace(/[|]/g,'/')}`]]])}
    if(sheets.length>1){const L='SHEET_BORDER';layers.add(L);ent.push(['POLY',L,8,[[dx,dy],[dx+pb.x1-pb.x0,dy],[dx+pb.x1-pb.x0,dy+pb.y1-pb.y0],[dx,dy+pb.y1-pb.y0]],true])}
    if(opt.welds!==false){
      S.welds.filter(w=>w.sheet===sh&&w.bubble).forEach(w=>annoPrims(w).forEach(p=>pushPrim(p,'WELD_MAP',dx,dy,pb)));
      if(opt.table!==false)tablePrims(sh).forEach(p=>pushPrim(p,'WELD_MAP_TABLE',dx,dy,pb));
      if(opt.tb!==false)tbPrims(sh).forEach(p=>pushPrim(p,'WELD_MAP_TITLE',dx,dy,pb));
    }
    ox+=(pb.x1-pb.x0)+gap/CAD_PT2MM;
  }
  {const mt=[];LM.forEach((d,o)=>{if(d!==o)mt.push(`WM|LAYER|${d}|${encodeURIComponent(o)}`)});if(mt.length){layers.add('WM_META');mt.forEach((s,i)=>ent.push(['TEXT','WM_META',8,[[10,'0.0'],[20,Y(-30-4*i)],[30,0],[40,(3*k).toFixed(4)],[1,s]]]))}}
  buildDxf.layerMap=LM;
  // header + tables
  g(0,'SECTION');g(2,'HEADER');g(9,'$ACADVER');g(1,'AC1009');g(9,'$INSUNITS');g(70,4);g(9,'$MEASUREMENT');g(70,1);g(0,'ENDSEC');
  g(0,'SECTION');g(2,'TABLES');
  g(0,'TABLE');g(2,'LTYPE');g(70,1);g(0,'LTYPE');g(2,'CONTINUOUS');g(70,0);g(3,'Solid line');g(72,65);g(73,0);g(40,'0.0');g(0,'ENDTAB');
  g(0,'TABLE');g(2,'LAYER');g(70,layers.size);[...layers].forEach(n=>{g(0,'LAYER');g(2,n);g(70,n==='WM_META'?1:0);g(62,n.startsWith('WELD_MAP')?1:n==='SHEET_BORDER'?8:7);g(6,'CONTINUOUS')});g(0,'ENDTAB');
  g(0,'TABLE');g(2,'STYLE');g(70,1);g(0,'STYLE');g(2,'STANDARD');g(70,0);g(40,'0.0');g(41,'1.0');g(50,'0.0');g(71,0);g(42,'2.5');g(3,'arial.ttf');g(4,'');g(0,'ENDTAB');
  g(0,'ENDSEC');
  const wr=list=>{for(const [t,L,col,f,cl] of list){
    if(t==='POLY'){g(0,'POLYLINE');g(8,L);g(62,col);g(66,1);g(10,'0.0');g(20,'0.0');g(30,'0.0');g(70,cl?1:0);f.forEach(v=>{g(0,'VERTEX');g(8,L);g(10,X(v[0]));g(20,Y(v[1]));g(30,'0.0')});g(0,'SEQEND');g(8,L)}
    else{g(0,t);g(8,L);g(62,col);f.forEach(([c,v])=>g(c,v))}
  }};
  if(frBlk.length){g(0,'SECTION');g(2,'BLOCKS');frBlk.forEach(b=>{g(0,'BLOCK');g(8,'0');g(2,b.name);g(70,0);g(10,'0.0');g(20,'0.0');g(30,'0.0');g(3,b.name);g(1,'');wr(b.ents);g(0,'ENDBLK');g(8,'0')});g(0,'ENDSEC')}
  g(0,'SECTION');g(2,'ENTITIES');
  frBlk.forEach(b=>{g(0,'INSERT');g(8,'WM_FRAME');g(2,b.name);g(10,'0.0');g(20,'0.0');g(30,'0.0')});
  wr(ent);
  g(0,'ENDSEC');buildDxf.frBlk=frBlk.map(b=>b.name);g(0,'EOF');
  buildDxf.nImg=nImg;return out.join('\r\n')+'\r\n';
}
function dxfName(sheets){return `${String(S.drawing.no||'DRAWING').replace(/[^\w.\-]+/g,'_')}_${sheets.length===1?'SH'+sheets[0]:'SH'+sheets.join('-')}_CAD.dxf`}
function exportDxf(sheets,opt){
  sheets=sheets||[curSheet];const miss=sheets.filter(s=>!(S.cad&&S.cad[s]));
  if(miss.length===sheets.length)return ask('Xuất DXF',`Tờ ${miss.join(', ')} chưa chuyển sang CAD. Vào bước C, mở tờ đó và bấm <b>✎ CAD</b> trước (hoặc dùng nút "Chuyển tất cả các tờ sang CAD" ở bước F).`);
  const txt=buildDxf(sheets,opt);
  // non-ASCII characters: R12 DXF uses ANSI_1252; strip Vietnamese diacritics to stay readable
  const safe=txt.replace(/[Ø∅ø]/g,'%%c').replace(/°/g,'%%d').replace(/±/g,'%%p').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D').replace(/[^\x00-\x7f]/g,'?');
  if(opt&&opt.noDownload)return safe;const name=dxfName(sheets);
  download(new Blob([safe],{type:'application/dxf'}),name);toast(`Đã xuất DXF: ${name}${miss.length?' (tờ '+miss.join(', ')+' chưa chuyển CAD)':''}${buildDxf.nImg?' – '+buildDxf.nImg+' ảnh (logo) không đưa vào DXF':''}`,'ok',6000);return safe;
}
async function cadConvertAll(){if(!pdfDoc)return toast('Mở bản vẽ trước','warn');S.cad=S.cad||{};let n=0;for(let s=1;s<=nPages();s++){if(!S.cad[s]){S.cad[s]=await cadConvert(s);n++}}markDirty();toast(`Đã chuyển ${n} tờ sang CAD`,'ok');if(curSec==='sF')renderF();return n}

/* ---------- PDF export of an edited CAD sheet (vector, pdf-lib) ---------- */
function cadToPdfPage(doc,sheet,F){
  const c=S.cad[sheet],pb=pageBox(sheet),pg=doc.addPage([pb.x1-pb.x0,pb.y1-pb.y0]);if(pb.x0||pb.y0)pg.setMediaBox(pb.x0,pb.y0,pb.x1-pb.x0,pb.y1-pb.y0);
  const groups=new Map(),imgs=[];pg.__cadImgs=imgs;
  for(const e of c.ents){if(c.layers[e.ly]&&!c.layers[e.ly].on)continue;
    if(e.t==='I'){imgs.push(e);continue}
    if(e.t==='T'){const s=winAnsi(F,e.s2);const nat=F.widthOfTextAtSize(s,e.h/0.716)||1,want=cadTextW(e);const size=e.h/0.716*Math.min(1.6,Math.max(0.5,want/nat));pg.drawText(s,{x:e.x,y:e.y,size,font:F,color:hexRgb(e.c||'#000000'),rotate:PDFLib.degrees((e.rot||0)*180/Math.PI)});continue}
    let d;if(e.t==='C'){const r=e.r,x=e.x,y=-e.y,kk=0.5523*r;d=`M ${x+r} ${y} C ${x+r} ${y-kk} ${x+kk} ${y-r} ${x} ${y-r} C ${x-kk} ${y-r} ${x-r} ${y-kk} ${x-r} ${y} C ${x-r} ${y+kk} ${x-kk} ${y+r} ${x} ${y+r} C ${x+kk} ${y+r} ${x+r} ${y+kk} ${x+r} ${y} Z`}
    else{d='M '+e.p[0]+' '+(-e.p[1]);for(let i=2;i<e.p.length;i+=2)d+=' L '+e.p[i]+' '+(-e.p[i+1]);if(e.cl)d+=' Z'}
    const key=(e.f?'f'+e.f:'')+'|'+(e.s?e.c+'|'+e.w:'');const g=groups.get(key)||{e,d:[]};g.d.push(d);groups.set(key,g)}
  groups.forEach(g=>{const e=g.e;for(let i=0;i<g.d.length;i+=400){const d=g.d.slice(i,i+400).join(' ');pg.drawSvgPath(d,{x:0,y:0,color:e.f?hexRgb(e.f):undefined,borderColor:e.s?hexRgb(e.c||'#000000'):undefined,borderWidth:e.s?Math.max(e.w||0,0.1):0})}});
  return pg;
}
