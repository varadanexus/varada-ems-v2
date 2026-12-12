#!/usr/bin/env node
'use strict';

const fs=require('fs');
const path=require('path');

const [, ,inputArgument,outputArgument]=process.argv;
if(!inputArgument||!outputArgument){
  console.error('Usage: node scripts/prepare-international-healthcare-brand-discovery-release.cjs <current-dpr.html> <prepared-release.html>');
  process.exit(1);
}

const repositoryRoot=path.resolve(__dirname,'..');
const inputPath=path.resolve(process.cwd(),inputArgument);
const outputPath=path.resolve(process.cwd(),outputArgument);
const cssPath=path.join(repositoryRoot,'assets','international-healthcare-brand-discovery-preview.css');
const appPath=path.join(repositoryRoot,'assets','international-healthcare-brand-discovery-preview.js');

const source=fs.readFileSync(inputPath,'utf8');
const css=fs.readFileSync(cssPath,'utf8');
let app=fs.readFileSync(appPath,'utf8');

const isIntegrated=source.includes('id="vnBrandDiscoveryRoot"')||source.includes('VN_BRAND_DISCOVERY_PERMANENT');

function insertOnce(html,needle,replacement,label){
  const first=html.indexOf(needle),last=html.lastIndexOf(needle);
  if(first<0)throw new Error('Required DPR marker not found: '+label);
  if(first!==last)throw new Error('DPR marker is not unique: '+label);
  return html.replace(needle,replacement);
}

function replaceElementContent(html,openTag,closeTag,content,label){
  const first=html.indexOf(openTag),last=html.lastIndexOf(openTag);
  if(first<0)throw new Error('Integrated DPR marker not found: '+label);
  if(first!==last)throw new Error('Integrated DPR marker is not unique: '+label);
  const contentStart=first+openTag.length,end=html.indexOf(closeTag,contentStart);
  if(end<0)throw new Error('Integrated DPR closing marker not found: '+label);
  return html.slice(0,contentStart)+content+html.slice(end);
}

app=insertOnce(
  app,
  'const incoming=window.__VN_BRAND_DISCOVERY_PREVIEW_SEED__||{};',
  "const executionState=(()=>{try{return JSON.parse(localStorage.getItem('vnHealthcareExecution')||'{}')}catch{return{}}})();\n  const incoming=executionState.brandDiscovery||{};",
  'preview state seed'
);
app=insertOnce(
  app,
  "parent.postMessage({type:'vn-brand-preview-state',value:JSON.stringify(payload)},'*');",
  "executionState.brandDiscovery=payload;localStorage.setItem('vnHealthcareExecution',JSON.stringify(executionState));",
  'preview persistence adapter'
);
app=app
  .replace('Local implementation preview','Controlled naming workspace')
  .replace('Browser-local candidate data � no Supabase document or production record is being changed','Candidate decisions are saved through the existing protected DPR execution-state channel')
  .replace('<button class="bd-btn subtle small" type="button" data-bd-action="reset-preview">Reset preview data</button>','<span class="bd-chip teal">Execution-state persistence active</span>');

let html=source;
if(isIntegrated){
  html=replaceElementContent(html,'<style id="vn-brand-discovery-style">','</style>',css,'Brand Discovery style');
  html=replaceElementContent(html,'<script id="vn-brand-discovery-script">','</script>',app,'Brand Discovery script');
}else{
  html=insertOnce(html,'const pageTitles={',"masterPage('brand-discovery','Brand discovery and naming register','NAMING CONTROL � RESEARCH � MANAGEMENT DECISION','C8','<div id=\"vnBrandDiscoveryRoot\"></div>');\n    const pageTitles={",'page creation');
  html=insertOnce(html,"pageTitles['launch-requirements']='Project registrations and launch documents';","pageTitles['launch-requirements']='Project registrations and launch documents';\n    pageTitles['brand-discovery']='Brand discovery and naming register';",'page title');
  html=insertOnce(html,"pageOrder.splice(pageOrder.indexOf('launch-evidence-pack'),0,'launch-requirements');","pageOrder.splice(pageOrder.indexOf('launch-evidence-pack'),0,'launch-requirements');\n    pageOrder.splice(pageOrder.indexOf('launch-evidence-pack'),0,'brand-discovery');",'page order');
  html=insertOnce(html,"groups.find(group=>group[0].includes('Project control'))?.[1].unshift('launch-requirements');","groups.find(group=>group[0].includes('Project control'))?.[1].unshift('launch-requirements');\n    groups.find(group=>group[0].includes('Project control'))?.[1].splice(1,0,'brand-discovery');",'project control group');
  html=insertOnce(html,'</head>','<style id="vn-brand-discovery-style">'+css+'</style>\n<!-- VN_BRAND_DISCOVERY_PERMANENT -->\n</head>','document head');
  html=insertOnce(html,'</body>','<script id="vn-brand-discovery-script">'+app+'</script>\n</body>','document body');
}

fs.mkdirSync(path.dirname(outputPath),{recursive:true});
fs.writeFileSync(outputPath,html,'utf8');
console.log(JSON.stringify({input:inputPath,output:outputPath,mode:isIntegrated?'update':'initial-integration',sourceCharacters:source.length,releaseCharacters:html.length,remoteChangesPerformed:false},null,2));

