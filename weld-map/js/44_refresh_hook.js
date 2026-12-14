{const _ra=refreshAll;refreshAll=function(){try{wmfSyncNo()}catch(e){console.error(e)}const r=_ra.apply(this,arguments);try{const el=$('aWmfBar');if(el)el.innerHTML=wmfStepABar()}catch(e){}return r}}
{const _cr=cadRefresh;cadRefresh=function(){try{wmfExpandSel()}catch(e){}return _cr.apply(this,arguments)}}
