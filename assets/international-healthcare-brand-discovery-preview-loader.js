(function(){
  'use strict';

  const LOCAL_HOSTS=new Set(['localhost','127.0.0.1','::1']);
  const CSS_URL='/assets/international-healthcare-brand-discovery-preview.css';
  const SCRIPT_URL='/assets/international-healthcare-brand-discovery-preview.js';
  const STORAGE_KEY='vnHealthcareBrandDiscoveryPreview';
  let bundlePromise=null;

  const isLocalPreview=()=>LOCAL_HOSTS.has(window.location.hostname);

  async function loadBundle(){
    if(!isLocalPreview())return null;
    if(!bundlePromise){
      bundlePromise=Promise.all([
        fetch(CSS_URL,{cache:'no-store'}).then(response=>{
          if(!response.ok)throw new Error('Brand Discovery preview stylesheet could not be loaded.');
          return response.text();
        }),
        fetch(SCRIPT_URL,{cache:'no-store'}).then(response=>{
          if(!response.ok)throw new Error('Brand Discovery preview script could not be loaded.');
          return response.text();
        })
      ]).then(([css,script])=>({css,script}));
    }
    return bundlePromise;
  }

  function escapeInlineJson(value){
    return JSON.stringify(value).replace(/</g,'\\u003c').replace(/-->/g,'--\\u003e');
  }

  function insertOnce(source,needle,replacement,label){
    if(!source.includes(needle))throw new Error('Brand Discovery preview marker not found: '+label);
    return source.replace(needle,replacement);
  }

  function replaceElementContent(source,openTag,closeTag,content,label){
    const first=source.indexOf(openTag),last=source.lastIndexOf(openTag);
    if(first<0)throw new Error('Integrated Brand Discovery marker not found: '+label);
    if(first!==last)throw new Error('Integrated Brand Discovery marker is not unique: '+label);
    const contentStart=first+openTag.length,end=source.indexOf(closeTag,contentStart);
    if(end<0)throw new Error('Integrated Brand Discovery closing marker not found: '+label);
    return source.slice(0,contentStart)+content+source.slice(end);
  }

  async function inject(source){
    if(!isLocalPreview())return source;
    const bundle=await loadBundle();
    if(!bundle)return source;

    let previewState={};
    try{previewState=JSON.parse(window.localStorage.getItem(STORAGE_KEY)||'{}')}catch{previewState={}}

    let html=source;
    const permanentlyIntegrated=source.includes('VN_BRAND_DISCOVERY_PERMANENT');
    if(permanentlyIntegrated){
      html=replaceElementContent(html,'<style id="vn-brand-discovery-style">','</style>',bundle.css,'permanent style');
      html=replaceElementContent(html,'<script id="vn-brand-discovery-script">','</script>',bundle.script,'permanent script');
      return insertOnce(html,'</head>','<script>window.__VN_BRAND_DISCOVERY_PREVIEW_SEED__='+escapeInlineJson(previewState)+'</script></head>','local preview state');
    }
    if(source.includes("pageTitles['brand-discovery']"))return source;
    html=insertOnce(
      html,
      'const pageTitles={',
      "masterPage('brand-discovery','Brand discovery and naming register','NAMING CONTROL · RESEARCH · MANAGEMENT DECISION','C8','<div id=\"vnBrandDiscoveryRoot\"></div>');\n    const pageTitles={",
      'page creation'
    );
    html=insertOnce(
      html,
      "pageTitles['launch-requirements']='Project registrations and launch documents';",
      "pageTitles['launch-requirements']='Project registrations and launch documents';\n    pageTitles['brand-discovery']='Brand discovery and naming register';",
      'page title'
    );
    html=insertOnce(
      html,
      "pageOrder.splice(pageOrder.indexOf('launch-evidence-pack'),0,'launch-requirements');",
      "pageOrder.splice(pageOrder.indexOf('launch-evidence-pack'),0,'launch-requirements');\n    pageOrder.splice(pageOrder.indexOf('launch-evidence-pack'),0,'brand-discovery');",
      'page order'
    );
    html=insertOnce(
      html,
      "groups.find(group=>group[0].includes('Project control'))?.[1].unshift('launch-requirements');",
      "groups.find(group=>group[0].includes('Project control'))?.[1].unshift('launch-requirements');\n    groups.find(group=>group[0].includes('Project control'))?.[1].splice(1,0,'brand-discovery');",
      'project control group'
    );

    const stateSeed='<script>window.__VN_BRAND_DISCOVERY_PREVIEW_SEED__='+escapeInlineJson(previewState)+';</script>';
    const style='<style id="vn-brand-discovery-preview-style">'+bundle.css+'</style>';
    const stateWriteLock='<script>(function(){const protectedKeys=new Set(["vnHealthcareCurrent","vnHealthcareTracker","vnHealthcareScenarios","vnHealthcareExecution"]),storage=window.localStorage,originalSet=storage.setItem.bind(storage),originalRemove=storage.removeItem.bind(storage);storage.setItem=(key,value)=>protectedKeys.has(String(key))?undefined:originalSet(key,value);storage.removeItem=key=>protectedKeys.has(String(key))?undefined:originalRemove(key)})();</script>';
    const script='<script id="vn-brand-discovery-preview-script">'+bundle.script+'</script>';
    html=insertOnce(html,'</head>',style+stateSeed+'</head>','document head');
    html=insertOnce(html,'</body>',stateWriteLock+script+'</body>','document body');
    return html;
  }

  window.addEventListener('message',event=>{
    if(!isLocalPreview()||event.source!==document.getElementById('dprFrame')?.contentWindow)return;
    if(event.data?.type!=='vn-brand-preview-state'||typeof event.data.value!=='string')return;
    try{
      JSON.parse(event.data.value);
      window.localStorage.setItem(STORAGE_KEY,event.data.value);
    }catch(error){console.warn('Ignored invalid Brand Discovery preview state.',error)}
  });

  window.VNBrandDiscoveryPreview={isLocalPreview,inject,storageKey:STORAGE_KEY};
})();
