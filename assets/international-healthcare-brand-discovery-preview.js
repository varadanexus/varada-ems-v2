(function(){
  'use strict';
  const root=document.getElementById('vnBrandDiscoveryRoot');
  if(!root)return;

  const criteria=[
    ['memorability','Memorability',25],['pronunciation','Ease of pronunciation',15],['spelling','Ease of spelling',10],
    ['premium','Premium brand appeal',10],['corporate','Corporate credibility',10],['compassion','Calmness and compassion',10],
    ['distinctiveness','Distinctiveness',10],['scalability','International scalability',5],['healthcare','Healthcare relevance',5]
  ];
  const candidateStatuses=['Awaiting review','Interested','Not interested','Maybe','Shortlisted','Further research requested','Visual identity requested','Rejected permanently'];
  const domainStatuses=['Verification required','Available','Registered','Premium listing','Unavailable','Reserved','Unknown'];
  const trademarkStatuses=['Pending research','Screened - no conflict identified','Potential similarity','Conflict identified','Not applicable'];
  const rejectionReasons=['Difficult pronunciation','Difficult spelling','Not memorable','Too pharmaceutical','Not premium','Not corporate','Too generic','Artificial-sounding','Insufficient healthcare association','Existing brand similarity','Personal preference','Other'];
  const actionMap={
    interested:'Interested',not_interested:'Not interested',maybe:'Maybe',shortlist:'Shortlisted',
    research:'Further research requested',visual:'Visual identity requested',reject:'Rejected permanently'
  };
  const formGroups=[
    {title:'Candidate identity',fields:[
      ['brandName','Brand name','text','',true],['pronunciation','Pronunciation','text',''],['letters','Number of letters','number',''],['syllables','Number of syllables','number',''],
      ['meaning','Meaning or brand story','textarea','span3'],['acronym','Acronym expansion, where applicable','text',''],['origin','Linguistic origin','text',''],['tagline','Proposed tagline','text','']
    ]},
    {title:'Domain verification and commercial use',fields:[
      ['domain','Exact .com domain','text','',true],['domainStatus','Domain availability status','select','',false,domainStatuses],['registrar','Registrar','text',''],
      ['price','Registration price','number',''],['currency','Currency','text',''],['premiumDomain','Premium-domain status','select','',false,['No','Yes','Unknown']],
      ['domainVerificationDate','Domain verification date','date',''],['domainVerificationSource','Domain verification source','text','span2'],
      ['acceptablePrice','Pricing approved as acceptable','checkbox',''],['commercialUsage','Existing commercial usage findings','textarea','span3']
    ]},
    {title:'Trademark and linguistic screening',fields:[
      ['indianTm','Indian trademark status','select','',false,trademarkStatuses],['wipoTm','WIPO trademark status','select','',false,trademarkStatuses],
      ['usptoTm','USPTO trademark status','select','',false,trademarkStatuses],['euipoTm','EUIPO trademark status','select','',false,trademarkStatuses],
      ['ukTm','UK trademark status','select','',false,trademarkStatuses],['tmClasses','Relevant trademark classes','text',''],
      ['linguisticConcerns','International linguistic concerns','textarea','span3']
    ]},
    {title:'Assessment and decision notes',fields:[
      ['advantages','Advantages','textarea','span2'],['disadvantages','Disadvantages','textarea',''],['researchNotes','Research notes','textarea','span2'],
      ['managementFeedback','Management feedback','textarea',''],['candidateStatus','Candidate status','select','',false,candidateStatuses]
    ]}
  ];
  const detailFields=[
    ['id','Unique candidate ID'],['brandName','Brand name'],['pronunciation','Pronunciation'],['letters','Number of letters'],['syllables','Number of syllables'],
    ['meaning','Meaning or brand story','span3'],['acronym','Acronym expansion'],['origin','Linguistic origin'],['tagline','Proposed tagline'],
    ['domain','Exact .com domain'],['domainStatus','Domain availability'],['registrar','Registrar'],['price','Registration price'],['currency','Currency'],
    ['premiumDomain','Premium-domain status'],['domainVerificationDate','Verification date'],['domainVerificationSource','Verification source','span2'],
    ['commercialUsage','Existing commercial usage findings','span3'],['indianTm','Indian trademark'],['wipoTm','WIPO trademark'],['usptoTm','USPTO trademark'],
    ['euipoTm','EUIPO trademark'],['ukTm','UK trademark'],['tmClasses','Relevant classes'],['linguisticConcerns','International linguistic concerns','span3'],
    ['advantages','Advantages','span2'],['disadvantages','Disadvantages'],['brandScore','Brand score'],['researchNotes','Research notes','span2'],
    ['managementFeedback','Management feedback'],['candidateStatus','Candidate status'],['dateAdded','Date added'],['lastUpdated','Last updated']
  ];
  const nowDate=()=>new Date().toISOString().slice(0,10);
  const nowStamp=()=>new Date().toISOString();
  const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const slug=value=>String(value||'').trim().toLowerCase().replace(/[^a-z0-9]+/g,'').slice(0,2)||'vn';
  const blankScores=()=>Object.fromEntries(criteria.map(([key])=>[key,0]));
  const scoreSeed=(values={})=>Object.assign(blankScores(),values);
  const seedCandidate={
    id:'VN-BR-0001',brandName:'Neovah',pronunciation:'nee-oh-vah',letters:6,syllables:3,
    meaning:'A modern, internationally pronounceable working candidate. Brand story and linguistic interpretation require formal validation.',
    acronym:'',origin:'Invented / contemporary',tagline:'Care beyond borders',domain:'neovah.com',domainStatus:'Verification required',registrar:'',price:'',currency:'INR',
    premiumDomain:'Unknown',domainVerificationDate:'',domainVerificationSource:'',acceptablePrice:false,
    commercialUsage:'Research not yet recorded. Complete company, healthcare, app-store and general web searches before any decision.',
    indianTm:'Pending research',wipoTm:'Pending research',usptoTm:'Pending research',euipoTm:'Pending research',ukTm:'Pending research',tmClasses:'3, 5, 9, 10, 35, 41, 42, 44',
    linguisticConcerns:'Screen native-speaker interpretation in priority markets before approval.',advantages:'Short, visually balanced and easy to convert into a corporate wordmark.',
    disadvantages:'Meaning is not self-evident and availability has not been verified.',researchNotes:'Local-preview seed carried forward for structured evaluation. No availability or clearance claim is made.',
    managementFeedback:'',candidateStatus:'Awaiting review',dateAdded:nowDate(),lastUpdated:nowStamp(),comments:[],decisions:[],
    scores:{researcher:scoreSeed({memorability:4,pronunciation:4.2,spelling:3.8,premium:4,corporate:3.8,compassion:3.7,distinctiveness:4.1,scalability:4,healthcare:2.8}),management:blankScores()}
  };

  const incoming=window.__VN_BRAND_DISCOVERY_PREVIEW_SEED__||{};
  const state={
    candidates:Array.isArray(incoming.candidates)&&incoming.candidates.length?incoming.candidates:[seedCandidate],
    view:incoming.view||'cards',search:'',status:'Active recommendations',domain:'All domain states',sort:incoming.sort||'rank',activeId:incoming.activeId||'',
    previousRanks:incoming.previousRanks||{},selectedId:'',modal:'',rejectionAction:'',rejectionId:''
  };
  state.candidates.forEach(normaliseCandidate);
  if(!state.activeId||!state.candidates.some(item=>item.id===state.activeId))state.activeId=state.candidates[0]?.id||'';

  function normaliseCandidate(candidate){
    candidate.scores=candidate.scores||{};candidate.scores.researcher=scoreSeed(candidate.scores.researcher);candidate.scores.management=scoreSeed(candidate.scores.management);
    candidate.comments=Array.isArray(candidate.comments)?candidate.comments:[];candidate.decisions=Array.isArray(candidate.decisions)?candidate.decisions:[];
    candidate.domainStatus=candidate.domainStatus||'Verification required';candidate.candidateStatus=candidate.candidateStatus||'Awaiting review';
    candidate.indianTm=candidate.indianTm||'Pending research';candidate.wipoTm=candidate.wipoTm||'Pending research';candidate.usptoTm=candidate.usptoTm||'Pending research';candidate.euipoTm=candidate.euipoTm||'Pending research';candidate.ukTm=candidate.ukTm||'Pending research';
    candidate.letters=Number(candidate.letters)||String(candidate.brandName||'').replace(/[^a-z]/gi,'').length;candidate.acceptablePrice=Boolean(candidate.acceptablePrice);
  }
  function ratingTotal(candidate,role){return criteria.reduce((sum,[key,,weight])=>sum+(Math.max(0,Math.min(5,Number(candidate.scores?.[role]?.[key])||0))/5)*weight,0)}
  function score(candidate){const research=ratingTotal(candidate,'researcher'),management=ratingTotal(candidate,'management'),hasManagement=criteria.some(([key])=>Number(candidate.scores.management[key])>0);return hasManagement?(research+management)/2:research}
  function trademarkValues(candidate){return [candidate.indianTm,candidate.wipoTm,candidate.usptoTm,candidate.euipoTm,candidate.ukTm]}
  function gate(candidate){
    if(trademarkValues(candidate).some(value=>value==='Conflict identified'))return{state:'fail',label:'Excluded � trademark conflict'};
    if(candidate.domainStatus==='Unavailable'||candidate.domainStatus==='Registered'||candidate.domainStatus==='Reserved')return{state:'fail',label:'Excluded � domain unavailable'};
    if(candidate.domainStatus!=='Available'||!candidate.acceptablePrice)return{state:'pending',label:'Pending � domain / price gate'};
    if(trademarkValues(candidate).some(value=>value==='Pending research'||value==='Potential similarity'))return{state:'pending',label:'Pending � trademark review'};
    return{state:'pass',label:'Eligible for final comparison'};
  }
  function persist(){
    const payload={candidates:state.candidates,view:state.view,sort:state.sort,activeId:state.activeId,previousRanks:state.previousRanks};
    parent.postMessage({type:'vn-brand-preview-state',value:JSON.stringify(payload)},'*');
  }
  function rankMap(){return Object.fromEntries([...state.candidates].sort((a,b)=>score(b)-score(a)||a.brandName.localeCompare(b.brandName)).map((item,index)=>[item.id,index+1]))}
  function captureRanks(){state.previousRanks=rankMap()}
  function money(candidate){if(candidate.price===''||candidate.price==null)return'Price not recorded';const value=Number(candidate.price);return(Number.isFinite(value)?new Intl.NumberFormat('en-IN',{maximumFractionDigits:2}).format(value):esc(candidate.price))+' '+esc(candidate.currency||'')}
  function activeCandidate(){return state.candidates.find(item=>item.id===state.activeId)||state.candidates[0]||null}
  function stampCandidate(candidate){candidate.lastUpdated=nowStamp();candidate.letters=String(candidate.brandName||'').replace(/[^a-z]/gi,'').length;candidate.brandScore=Number(score(candidate).toFixed(1))}
  function reviewed(candidate){return candidate.candidateStatus!=='Awaiting review'}
  function tmComplete(candidate){return trademarkValues(candidate).every(value=>['Screened - no conflict identified','Not applicable'].includes(value))}
  function tmPending(candidate){return trademarkValues(candidate).some(value=>['Pending research','Potential similarity'].includes(value))}
  function domainVerified(candidate){return Boolean(candidate.domainVerificationDate)&&!['Verification required','Unknown'].includes(candidate.domainStatus)}

  function shell(){return `
    <div class="bd-shell">
      <div class="bd-preview-banner"><div style="display:flex;align-items:center;gap:10px"><i class="bd-preview-dot"></i><div><b>Local implementation preview</b><span>Browser-local candidate data � no Supabase document or production record is being changed</span></div></div><button class="bd-btn subtle small" type="button" data-bd-action="reset-preview">Reset preview data</button></div>
      <div class="bd-dashboard" id="bdDashboard"></div>
      <div class="bd-toolbar">
        <input id="bdSearch" type="search" placeholder="Search name, meaning, domain, notes or candidate ID" aria-label="Search naming candidates">
        <select id="bdStatusFilter" aria-label="Filter by candidate status"></select>
        <select id="bdDomainFilter" aria-label="Filter by domain status"></select>
        <select id="bdSort" aria-label="Sort naming candidates"><option value="rank">Highest score</option><option value="name">Brand name A-Z</option><option value="updated">Recently updated</option><option value="added">Recently added</option></select>
        <button class="bd-btn ghost" type="button" data-bd-action="export">Export CSV</button>
        <button class="bd-btn" type="button" data-bd-action="add">+ Add candidate</button>
      </div>
      <section class="bd-section">
        <div class="bd-list-head"><div><h3>Master naming register</h3><p id="bdResultSummary"></p></div><div class="bd-head-actions"><button class="bd-btn subtle small" type="button" data-bd-action="undo" id="bdUndo">Undo last decision</button><div class="bd-view-tabs"><button type="button" data-bd-view="cards">Card view</button><button type="button" data-bd-view="table">List view</button></div></div></div>
        <div id="bdRegister" style="margin-top:14px"></div>
      </section>
    </div><div id="bdModalHost"></div>`}

  function renderDashboard(){
    const c=state.candidates,total=c.length,reviewedCount=c.filter(reviewed).length,progress=total?Math.round(reviewedCount/total*100):0;
    const metrics=[
      ['Total candidates added',total,'Register size'],['Total candidates reviewed',reviewedCount,'Decision recorded'],['Interested candidates',c.filter(x=>x.candidateStatus==='Interested').length,'Active interest list'],
      ['Not interested candidates',c.filter(x=>['Not interested','Rejected permanently'].includes(x.candidateStatus)).length,'Excluded from active recommendations'],['Candidates awaiting review',c.filter(x=>x.candidateStatus==='Awaiting review').length,'Management action required'],
      ['Domain-verified candidates',c.filter(domainVerified).length,'Date and source recorded'],['Trademark research pending',c.filter(tmPending).length,'One or more registers open'],
      ['Trademark screening completed',c.filter(tmComplete).length,'All five registers screened'],['Final shortlist',c.filter(x=>x.candidateStatus==='Shortlisted').length,'Management shortlist'],
      ['Approved for visual identity',c.filter(x=>x.candidateStatus==='Visual identity requested').length,'Studio request active']
    ];
    document.getElementById('bdDashboard').innerHTML=metrics.map(([label,value,small])=>`<div class="bd-metric"><span>${label}</span><strong>${value}</strong><small>${small}</small></div>`).join('')+`<div class="bd-metric bd-progress-card"><span>Overall selection progress</span><strong>${progress}%</strong><small>${reviewedCount} of ${total} candidates reviewed</small><div class="bd-progress-track"><i style="width:${progress}%"></i></div></div>`;
  }
  function filteredCandidates(){
    const query=state.search.toLowerCase();let list=state.candidates.filter(candidate=>{
      const haystack=[candidate.id,candidate.brandName,candidate.pronunciation,candidate.meaning,candidate.domain,candidate.researchNotes,candidate.managementFeedback,candidate.candidateStatus].join(' ').toLowerCase();
      const active=!['Not interested','Rejected permanently'].includes(candidate.candidateStatus);
      return(!query||haystack.includes(query))&&(state.status==='All statuses'||(state.status==='Active recommendations'&&active)||candidate.candidateStatus===state.status)&&(state.domain==='All domain states'||candidate.domainStatus===state.domain);
    });
    list.sort((a,b)=>state.sort==='name'?a.brandName.localeCompare(b.brandName):state.sort==='updated'?String(b.lastUpdated).localeCompare(String(a.lastUpdated)):state.sort==='added'?String(b.dateAdded).localeCompare(String(a.dateAdded)):score(b)-score(a));
    return list;
  }
  function chip(label,tone=''){return`<span class="bd-chip ${tone}">${esc(label)}</span>`}
  function rankChange(candidate,currentRanks){const prior=Number(state.previousRanks[candidate.id]||currentRanks[candidate.id]),current=currentRanks[candidate.id],delta=prior-current;if(!delta)return'<span>No ranking change</span>';return`<span class="bd-rank-change ${delta>0?'up':'down'}">${delta>0?'':''} ${Math.abs(delta)} place${Math.abs(delta)===1?'':'s'}</span>`}
  function actionButtons(candidate,compact=false,insideDetails=false){
    if(compact)return`<div class="actions"><button class="bd-btn subtle small" data-bd-action="details" data-id="${candidate.id}">Open</button><button class="bd-btn ghost small" data-bd-action="edit" data-id="${candidate.id}">Edit</button></div>`;
    return`<button class="bd-btn teal small" data-bd-decision="interested" data-id="${candidate.id}">Interested</button><button class="bd-btn subtle small" data-bd-decision="maybe" data-id="${candidate.id}">Maybe</button><button class="bd-btn ghost small" data-bd-decision="shortlist" data-id="${candidate.id}">Shortlist</button>${insideDetails?'':`<button class="bd-btn subtle small" data-bd-action="details" data-id="${candidate.id}">Review details</button>`}<button class="bd-btn subtle small" data-bd-decision="research" data-id="${candidate.id}">Further research</button><button class="bd-btn ghost small" data-bd-decision="visual" data-id="${candidate.id}">Visual identity</button><button class="bd-btn danger small" data-bd-decision="not_interested" data-id="${candidate.id}">Not interested</button><button class="bd-btn danger small" data-bd-decision="reject" data-id="${candidate.id}">Reject permanently</button>`;
  }
  function renderCard(candidate,ranks){const g=gate(candidate),s=score(candidate);return`<article class="bd-card" data-candidate="${candidate.id}">
    <div class="bd-card-head"><div><span class="bd-card-kicker">${esc(candidate.id)} � ${esc(candidate.candidateStatus)}</span><h3><button class="bd-name-link" type="button" data-bd-action="details" data-id="${candidate.id}" aria-label="Open ${esc(candidate.brandName||'candidate')} details">${esc(candidate.brandName||'Unnamed candidate')}</button></h3><span class="bd-card-pronunciation">${esc(candidate.pronunciation||'Pronunciation not recorded')} � ${candidate.letters||0} letters � ${candidate.syllables||0} syllables</span></div><div class="bd-score-orb">${s.toFixed(1)}<small>/ 100</small></div></div>
    <div class="bd-card-body"><p class="bd-story">${esc(candidate.meaning||'Brand story not recorded.')}</p><div class="bd-chip-row">${chip(candidate.origin||'Origin not recorded')}${chip(candidate.domainStatus,candidate.domainStatus==='Available'?'teal':'gold')}${chip(candidate.premiumDomain==='Yes'?'Premium domain':'Standard / unknown')}${tmComplete(candidate)?chip('Trademark screened','teal'):chip('Trademark open','gold')}</div>
    <div class="bd-domain-line"><div><b>${esc(candidate.domain||'Exact .com not recorded')}</b><small>${money(candidate)} � ${esc(candidate.registrar||'Registrar not recorded')}</small></div><span class="bd-gate ${g.state}">${g.label}</span></div>
    <div class="bd-rank"><b>Rank ${ranks[candidate.id]} of ${state.candidates.length}</b>${rankChange(candidate,ranks)}</div></div><div class="bd-card-actions">${actionButtons(candidate)}</div></article>`}
  function renderTable(list,ranks){return`<div class="bd-table-wrap"><table class="bd-table"><thead><tr><th><button class="bd-sort" data-bd-sort="rank">Rank </button></th><th><button class="bd-sort" data-bd-sort="name">Candidate </button></th><th>Pronunciation</th><th>Domain</th><th>Domain status</th><th>Price</th><th>Trademark gate</th><th><button class="bd-sort" data-bd-sort="rank">Brand score </button></th><th>Candidate status</th><th><button class="bd-sort" data-bd-sort="updated">Last updated </button></th><th>Actions</th></tr></thead><tbody>${list.map(candidate=>{const g=gate(candidate);return`<tr><td><b>${ranks[candidate.id]}</b><br>${rankChange(candidate,ranks)}</td><td><span class="name">${esc(candidate.brandName)}</span><br><small>${esc(candidate.id)}</small></td><td>${esc(candidate.pronunciation||'-')}<br><small>${candidate.letters||0} letters � ${candidate.syllables||0} syllables</small></td><td>${esc(candidate.domain||'-')}<br><small>${esc(candidate.domainVerificationSource||'Source not recorded')}</small></td><td>${esc(candidate.domainStatus)}<br><span class="bd-gate ${g.state}">${g.label}</span></td><td>${money(candidate)}<br><small>${candidate.acceptablePrice?'Approved price':'Price gate open'}</small></td><td>${tmComplete(candidate)?'Completed':tmPending(candidate)?'Pending':'Review findings'}<br><small>${esc(candidate.tmClasses||'Classes not recorded')}</small></td><td><b>${score(candidate).toFixed(1)}</b> / 100</td><td>${esc(candidate.candidateStatus)}</td><td>${esc(String(candidate.lastUpdated||'').slice(0,10))}</td><td>${actionButtons(candidate,true)}</td></tr>`}).join('')}</tbody></table></div>`}
  function renderTable(list,ranks){return`<div class="bd-table-wrap"><table class="bd-table"><colgroup><col class="rank"><col class="candidate"><col class="domain"><col class="trademark"><col class="decision"><col class="actions"></colgroup><thead><tr><th><button class="bd-sort" data-bd-sort="rank">Rank </button></th><th><button class="bd-sort" data-bd-sort="name">Candidate </button></th><th>Domain and eligibility</th><th>Trademark screening</th><th><button class="bd-sort" data-bd-sort="rank">Score and status </button></th><th>Actions</th></tr></thead><tbody>${list.map(candidate=>{const g=gate(candidate),trademarkLabel=tmComplete(candidate)?'Screening completed':tmPending(candidate)?'Research pending':'Review findings';return`<tr><td><span class="cell-label">Rank</span><span class="table-score">${ranks[candidate.id]}</span>${rankChange(candidate,ranks)}</td><td><button class="name bd-name-link" type="button" data-bd-action="details" data-id="${candidate.id}" aria-label="Open ${esc(candidate.brandName)} details">${esc(candidate.brandName)}</button><span class="cell-strong">${esc(candidate.id)}</span><span class="cell-meta">${esc(candidate.pronunciation||'Pronunciation not recorded')}<br>${candidate.letters||0} letters � ${candidate.syllables||0} syllables<br>Updated ${esc(String(candidate.lastUpdated||'').slice(0,10))}</span></td><td><span class="cell-label">Exact .com</span><span class="cell-strong">${esc(candidate.domain||'Not recorded')}</span><span class="cell-meta">${esc(candidate.domainStatus)} � ${money(candidate)}<br>${esc(candidate.domainVerificationSource||'Verification source not recorded')}</span><span class="bd-gate ${g.state}">${g.label}</span></td><td><span class="cell-strong">${trademarkLabel}</span><span class="cell-meta">India: ${esc(candidate.indianTm)}<br>WIPO: ${esc(candidate.wipoTm)}<br>Classes: ${esc(candidate.tmClasses||'Not recorded')}</span></td><td><span class="cell-label">Weighted score</span><span class="table-score">${score(candidate).toFixed(1)}</span><span class="cell-meta">Researcher ${ratingTotal(candidate,'researcher').toFixed(1)} � Management ${ratingTotal(candidate,'management').toFixed(1)}</span><span class="cell-status">${esc(candidate.candidateStatus)}</span></td><td>${actionButtons(candidate,true)}</td></tr>`}).join('')}</tbody></table></div>`}
  function renderRegister(){
    const list=filteredCandidates(),ranks=rankMap(),container=document.getElementById('bdRegister');
    document.getElementById('bdResultSummary').textContent=`Showing ${list.length} of ${state.candidates.length} candidates � not-interested and permanently rejected names are excluded from active recommendations but remain available in history filters.`;
    container.innerHTML=!list.length?'<div class="bd-empty"><b>No candidates match these filters</b><p>Clear the search or change the status and domain filters.</p></div>':state.view==='table'?renderTable(list,ranks):`<div class="bd-cards">${list.map(candidate=>renderCard(candidate,ranks)).join('')}</div>`;
    document.querySelectorAll('[data-bd-view]').forEach(button=>button.classList.toggle('active',button.dataset.bdView===state.view));
    const hasUndo=state.candidates.some(candidate=>candidate.decisions?.length);document.getElementById('bdUndo').disabled=!hasUndo;
  }
  function scoreBars(candidate){const hasManagement=criteria.some(([key])=>Number(candidate.scores.management[key])>0);return criteria.map(([key,label])=>{const researcher=Number(candidate.scores.researcher[key])||0,management=Number(candidate.scores.management[key])||0,value=hasManagement?(researcher+management)/2:researcher;return`<div class="bd-bar" data-score-bar="${key}"><span>${esc(label)}</span><div class="bd-bar-track"><i style="width:${Math.max(0,Math.min(5,value))/5*100}%"></i></div><b>${value.toFixed(1)}</b></div>`}).join('')}
  function scoringMarkup(candidate){return`<div class="bd-section-head"><div><h3>Automatic candidate scoring</h3><p>Creative scores are subjective branding assessments, not measured consumer research. Domain availability and acceptable pricing are mandatory gates; trademark conflicts exclude a candidate regardless of score.</p></div></div>
      <div class="bd-score-layout"><div class="bd-score-panel"><div class="bd-score-head"><span>Criterion / weight</span><span>Researcher rating</span><span></span><span>Management rating</span><span></span></div>${criteria.map(([key,label,weight])=>`<div class="bd-score-row"><div class="bd-score-label"><b>${label}</b><small>${weight}% weight</small></div><input aria-label="${esc(label)} researcher rating" type="range" min="0" max="5" step="0.1" value="${candidate.scores.researcher[key]}" data-score-role="researcher" data-score-key="${key}"><output>${Number(candidate.scores.researcher[key]).toFixed(1)}</output><input aria-label="${esc(label)} management rating" type="range" min="0" max="5" step="0.1" value="${candidate.scores.management[key]}" data-score-role="management" data-score-key="${key}"><output>${Number(candidate.scores.management[key]).toFixed(1)}</output></div>`).join('')}</div>
      <aside class="bd-score-summary"><div class="bd-score-total"><span>Combined weighted score</span><strong data-live-score-total>${score(candidate).toFixed(1)}</strong><small>Researcher <span data-live-researcher>${ratingTotal(candidate,'researcher').toFixed(1)}</span> � Management <span data-live-management>${ratingTotal(candidate,'management').toFixed(1)}</span></small></div><div class="bd-domain-line"><div><b>Eligibility gate</b><small>Domain + price + trademark screening</small></div><span class="bd-gate ${gate(candidate).state}">${gate(candidate).label}</span></div><div class="bd-bars">${scoreBars(candidate)}</div></aside></div>`}
  function previewMarkup(candidate){const name=esc(candidate.brandName||'Candidate'),tagline=esc(candidate.tagline||'International healthcare, thoughtfully coordinated'),initials=esc(slug(candidate.brandName).toUpperCase());return`<div class="bd-section-head"><div><h3>Brand identity preview studio</h3><p>Conceptual previews help management compare tone and application. They are not finished identity assets, trademark opinions or consumer-test results.</p></div><button class="bd-btn ghost small" data-bd-decision="visual" data-id="${candidate.id}">Request visual identity</button></div>
      <div class="bd-preview-canvas">
        <div class="bd-mock"><span class="bd-mock-label">Uppercase corporate wordmark � light</span><div class="bd-wordmark">${name.toUpperCase()}</div><div class="bd-subline">${tagline}</div></div>
        <div class="bd-mock dark"><span class="bd-mock-label">Lowercase wordmark � dark</span><div class="bd-wordmark lower">${name.toLowerCase()}</div><div class="bd-subline">${tagline}</div></div>
        <div class="bd-mock"><span class="bd-mock-label">Alternative typography</span><div class="bd-wordmark alt">${name.toUpperCase()}</div><div class="bd-subline">VARADA NEXUS INTERNATIONAL HEALTHCARE</div></div>
        <div class="bd-mock dark"><span class="bd-mock-label">Hospital partnership branding</span><div class="bd-hospital-lockup"><div class="bd-wordmark" style="font-size:21px">${name}</div><i class="bd-lock-divider"></i><div class="bd-partner">In partnership with<br><b>HOSPITAL NETWORK</b></div></div></div>
        <div class="bd-mock wide dark"><span class="bd-mock-label">Website header preview</span><div class="bd-site-header"><div class="bd-wordmark" style="font-size:22px">${name}</div><nav><span>TREATMENTS</span><span>HOSPITALS</span><span>PATIENT JOURNEY</span><span>CONTACT</span></nav></div><div style="margin-top:22px"><b style="font:500 25px Georgia,serif">Trusted care pathways across borders.</b><p class="bd-subline">${tagline}</p></div></div>
        <div class="bd-mock dark bd-business-card"><span class="bd-mock-label">Business card preview</span><div class="bd-wordmark" style="font-size:24px">${name}</div><div class="person"><b>International Patient Coordination</b><br>care@${esc((candidate.domain||'candidate.com').replace(/^www\./,''))}<br>Varada Nexus Private Limited</div></div>
        <div class="bd-mock"><span class="bd-mock-label">Mobile application icon concept</span><div class="bd-app-icon">${initials}</div><div class="bd-subline">${name} CARE</div></div>
        <div class="bd-mock wide signage"><span class="bd-mock-label" style="position:absolute;left:16px;top:16px;color:#fff">Corporate signage preview</span><div class="bd-signboard"><div class="bd-wordmark">${name.toUpperCase()}</div><div class="bd-subline">INTERNATIONAL HEALTHCARE</div></div></div>
        <div class="bd-mock wide airport"><span class="bd-mock-label" style="color:#8fa4ad">Airport advertisement layout</span><div class="bd-airport-copy"><b>India care, coordinated with clarity.</b><p>Hospital pathways, travel support and accountable non-clinical coordination for international patients.</p><div class="bd-wordmark" style="font-size:24px;margin-top:17px">${name}</div></div><div class="bd-airport-tag">Begin your care journey<br>${esc(candidate.domain||'exact .com pending')}</div></div>
      </div>`}
  function renderAll(){renderDashboard();renderRegister()}

  function inputFor(field,candidate){const [key,label,type,cls,required,options]=field,value=candidate?.[key]??(type==='select'?options?.[0]:'');if(type==='textarea')return`<label class="${cls||''}"><span>${label}${required?' *':''}</span><textarea name="${key}" ${required?'required':''}>${esc(value)}</textarea></label>`;if(type==='select')return`<label class="${cls||''}"><span>${label}</span><select name="${key}">${options.map(option=>`<option ${String(value)===option?'selected':''}>${esc(option)}</option>`).join('')}</select></label>`;if(type==='checkbox')return`<label class="${cls||''}" style="align-content:end"><span>${label}</span><input name="${key}" type="checkbox" ${value?'checked':''} style="width:auto;accent-color:var(--bd-gold)"></label>`;return`<label class="${cls||''}"><span>${label}${required?' *':''}</span><input name="${key}" type="${type}" value="${esc(value)}" ${required?'required':''} ${type==='number'?'min="0" step="0.01"':''}></label>`}
  function openForm(candidate=null){
    state.modal='form';state.selectedId=candidate?.id||'';const host=document.getElementById('bdModalHost');host.innerHTML=`<div class="bd-overlay"><section class="bd-modal" role="dialog" aria-modal="true"><div class="bd-modal-head"><div><span>${candidate?'Edit controlled record':'New naming candidate'}</span><h3>${candidate?esc(candidate.brandName):'Add candidate'}</h3></div><button class="bd-close" data-bd-action="close-modal" aria-label="Close">x</button></div><form class="bd-form" id="bdCandidateForm"><div class="bd-modal-body">${formGroups.map(group=>`<section class="bd-form-section"><h4>${group.title}</h4><div class="bd-form-grid">${group.fields.map(field=>inputFor(field,candidate||{})).join('')}</div></section>`).join('')}</div><div class="bd-modal-actions"><button class="bd-btn subtle" type="button" data-bd-action="close-modal">Cancel</button><button class="bd-btn" type="submit">${candidate?'Save changes':'Add candidate'}</button></div></form></section></div>`;
    const nameInput=host.querySelector('[name=brandName]'),lettersInput=host.querySelector('[name=letters]');nameInput?.addEventListener('input',()=>{lettersInput.value=nameInput.value.replace(/[^a-z]/gi,'').length});host.querySelector('input,select,textarea')?.focus();
  }
  function renderHistory(candidate){return(candidate.decisions||[]).slice().reverse().map(item=>`<div class="bd-history-item"><time>${esc(new Date(item.at).toLocaleString())}</time><div><b>${esc(item.from)}  ${esc(item.to)}</b>${item.reasons?.length?`<br>${esc(item.reasons.join(', '))}`:''}${item.note?`<br>${esc(item.note)}`:''}</div></div>`).join('')||'<p style="color:var(--bd-muted);font-size:10px">No decision history yet.</p>'}
  function openDetails(candidate){
    state.modal='details';state.selectedId=candidate.id;state.activeId=candidate.id;const host=document.getElementById('bdModalHost'),g=gate(candidate);host.innerHTML=`<div class="bd-overlay"><section class="bd-modal bd-candidate-modal" role="dialog" aria-modal="true" aria-labelledby="bdCandidateTitle"><div class="bd-modal-head"><div><span>${esc(candidate.id)} � controlled candidate record</span><h3 id="bdCandidateTitle">${esc(candidate.brandName)}</h3><small>${esc(candidate.pronunciation||'Pronunciation not recorded')} � ${candidate.letters||0} letters � ${candidate.syllables||0} syllables</small></div><button class="bd-close" data-bd-action="close-modal" aria-label="Close">x</button></div><div class="bd-modal-body"><div class="bd-candidate-summary"><div class="bd-domain-line"><div><b>Weighted score <span data-live-score-total>${score(candidate).toFixed(1)}</span> / 100</b><small>Subjective branding assessment � Researcher <span data-live-researcher>${ratingTotal(candidate,'researcher').toFixed(1)}</span> � Management <span data-live-management>${ratingTotal(candidate,'management').toFixed(1)}</span></small></div><span class="bd-gate ${g.state}">${g.label}</span></div><div class="bd-modal-decisions">${actionButtons(candidate,false,true)}</div></div><section class="bd-modal-section"><div class="bd-section-head"><div><h3>Candidate research record</h3><p>Complete naming, domain, trademark, linguistic and management evidence.</p></div></div><div class="bd-detail-grid">${detailFields.map(([key,label,cls])=>`<div class="bd-detail ${cls||''}"><span>${label}</span><p>${esc(key==='price'?money(candidate):candidate[key]||'Not recorded')}</p></div>`).join('')}</div></section><section class="bd-modal-section">${scoringMarkup(candidate)}</section><section class="bd-modal-section">${previewMarkup(candidate)}</section><section class="bd-form-section"><h4>Decision history</h4><div class="bd-history">${renderHistory(candidate)}</div></section><section class="bd-form-section"><h4>Management comments</h4><div class="bd-comment-list">${candidate.comments.map(comment=>`<div class="bd-comment">${esc(comment.text)}<small>${esc(new Date(comment.at).toLocaleString())}</small></div>`).join('')||'<p style="color:var(--bd-muted);font-size:10px">No comments recorded.</p>'}</div><div class="bd-comment-box"><textarea id="bdCommentText" placeholder="Add a detailed management or research comment"></textarea><button class="bd-btn" data-bd-action="add-comment" data-id="${candidate.id}">Add comment</button></div></section></div><div class="bd-modal-actions"><button class="bd-btn danger" data-bd-action="remove" data-id="${candidate.id}">Delete candidate</button><button class="bd-btn ghost" data-bd-action="edit" data-id="${candidate.id}">Edit record</button><button class="bd-btn" data-bd-action="close-modal">Done</button></div></section></div>`;
    host.querySelector('.bd-close')?.focus();
  }
  function openRejection(candidate,action){
    state.modal='rejection';state.rejectionId=candidate.id;state.rejectionAction=action;document.getElementById('bdModalHost').innerHTML=`<div class="bd-overlay"><section class="bd-modal" style="width:min(720px,100%)" role="dialog" aria-modal="true"><div class="bd-modal-head"><div><span>Decision rationale</span><h3>${action==='reject'?'Reject permanently':'Mark not interested'} � ${esc(candidate.brandName)}</h3></div><button class="bd-close" data-bd-action="close-modal" aria-label="Close">x</button></div><div class="bd-modal-body"><p style="color:var(--bd-muted);font-size:11px">Select one or more reasons. The candidate will remain in history but will be excluded from active recommendations when the active filter is used.</p><div class="bd-reason-grid">${rejectionReasons.map(reason=>`<label><input type="checkbox" name="bdReason" value="${esc(reason)}">${esc(reason)}</label>`).join('')}</div><div class="bd-form" style="margin-top:12px"><label><span>Decision note</span><textarea id="bdRejectionNote" placeholder="Add context for future naming research"></textarea></label></div></div><div class="bd-modal-actions"><button class="bd-btn subtle" data-bd-action="close-modal">Cancel</button><button class="bd-btn danger" data-bd-action="confirm-rejection">Record decision</button></div></section></div>`;
  }
  function closeModal(){state.modal='';state.selectedId='';document.getElementById('bdModalHost').innerHTML=''}
  function setDecision(candidate,action,reasons=[],note=''){
    captureRanks();const next=actionMap[action],from=candidate.candidateStatus;candidate.decisions.push({from,to:next,reasons,note,at:nowStamp()});candidate.candidateStatus=next;
    if(action==='research')candidate.researchNotes=[candidate.researchNotes,'Further research requested '+nowDate()+'.'].filter(Boolean).join('\n');
    if(action==='visual')candidate.managementFeedback=[candidate.managementFeedback,'Visual identity development requested '+nowDate()+'.'].filter(Boolean).join('\n');
    stampCandidate(candidate);state.activeId=candidate.id;persist();closeModal();renderAll();
  }
  function undoLastDecision(){let target=null;state.candidates.forEach(candidate=>{const item=candidate.decisions?.at(-1);if(item&&(!target||item.at>target.item.at))target={candidate,item}});if(!target)return;captureRanks();target.candidate.decisions.pop();target.candidate.candidateStatus=target.item.from;stampCandidate(target.candidate);persist();renderAll()}
  function nextId(){const max=state.candidates.reduce((value,item)=>Math.max(value,Number(String(item.id).match(/\d+$/)?.[0]||0)),0);return'VN-BR-'+String(max+1).padStart(4,'0')}
  function submitForm(form){
    if(!form.reportValidity())return;captureRanks();const data=Object.fromEntries(new FormData(form).entries()),existing=state.candidates.find(item=>item.id===state.selectedId);
    data.acceptablePrice=form.elements.acceptablePrice.checked;data.letters=Number(data.letters)||String(data.brandName).replace(/[^a-z]/gi,'').length;data.syllables=Number(data.syllables)||0;
    if(existing){Object.assign(existing,data);stampCandidate(existing);state.activeId=existing.id}else{const candidate={...data,id:nextId(),dateAdded:nowDate(),lastUpdated:nowStamp(),comments:[],decisions:[],scores:{researcher:blankScores(),management:blankScores()}};normaliseCandidate(candidate);stampCandidate(candidate);state.candidates.push(candidate);state.activeId=candidate.id}
    persist();closeModal();renderAll();
  }
  function exportCsv(){
    const fields=detailFields.map(([key,label])=>[key,label]),rows=[fields.map(([,label])=>label),...state.candidates.map(candidate=>fields.map(([key])=>key==='price'?money(candidate):candidate[key]??''))];
    const csv=rows.map(row=>row.map(value=>'"'+String(value).replace(/"/g,'""')+'"').join(',')).join('\r\n'),url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'})),link=document.createElement('a');link.href=url;link.download='Varada_Nexus_Brand_Naming_Register_'+nowDate()+'.csv';link.click();setTimeout(()=>URL.revokeObjectURL(url),500);
  }
  function resetPreview(){if(!confirm('Reset all browser-local Brand Discovery preview data to the initial candidate?'))return;state.candidates=[JSON.parse(JSON.stringify(seedCandidate))];state.activeId=state.candidates[0].id;state.previousRanks={};persist();renderAll()}

  root.innerHTML=shell();
  const statusFilter=document.getElementById('bdStatusFilter'),domainFilter=document.getElementById('bdDomainFilter');
  statusFilter.innerHTML='<option>Active recommendations</option><option>All statuses</option>'+candidateStatuses.map(value=>`<option>${value}</option>`).join('');statusFilter.value=state.status;domainFilter.innerHTML='<option>All domain states</option>'+domainStatuses.map(value=>`<option>${value}</option>`).join('');document.getElementById('bdSort').value=state.sort;
  document.getElementById('bdSearch').addEventListener('input',event=>{state.search=event.target.value.trim();renderRegister()});statusFilter.addEventListener('change',event=>{state.status=event.target.value;renderRegister()});domainFilter.addEventListener('change',event=>{state.domain=event.target.value;renderRegister()});document.getElementById('bdSort').addEventListener('change',event=>{state.sort=event.target.value;persist();renderRegister()});
  root.addEventListener('input',event=>{if(!event.target.matches('[data-score-role]'))return;const candidate=activeCandidate();if(!candidate)return;captureRanks();candidate.scores[event.target.dataset.scoreRole][event.target.dataset.scoreKey]=Number(event.target.value);stampCandidate(candidate);event.target.nextElementSibling.value=Number(event.target.value).toFixed(1);persist();document.querySelectorAll('[data-live-score-total]').forEach(node=>node.textContent=score(candidate).toFixed(1));document.querySelectorAll('[data-live-researcher]').forEach(node=>node.textContent=ratingTotal(candidate,'researcher').toFixed(1));document.querySelectorAll('[data-live-management]').forEach(node=>node.textContent=ratingTotal(candidate,'management').toFixed(1));const hasManagement=criteria.some(([key])=>Number(candidate.scores.management[key])>0);criteria.forEach(([key])=>{const researcher=Number(candidate.scores.researcher[key])||0,management=Number(candidate.scores.management[key])||0,value=hasManagement?(researcher+management)/2:researcher,bar=document.querySelector(`[data-score-bar="${key}"]`);if(bar){bar.querySelector('i').style.width=Math.max(0,Math.min(5,value))/5*100+'%';bar.querySelector('b').textContent=value.toFixed(1)}});renderRegister()});
  document.addEventListener('click',event=>{
    const view=event.target.closest('[data-bd-view]');if(view){state.view=view.dataset.bdView;persist();renderRegister();return}
    const sortButton=event.target.closest('[data-bd-sort]');if(sortButton){state.sort=sortButton.dataset.bdSort;document.getElementById('bdSort').value=state.sort;persist();renderRegister();return}
    const decision=event.target.closest('[data-bd-decision]');if(decision){const candidate=state.candidates.find(item=>item.id===decision.dataset.id);if(!candidate)return;['not_interested','reject'].includes(decision.dataset.bdDecision)?openRejection(candidate,decision.dataset.bdDecision):setDecision(candidate,decision.dataset.bdDecision);return}
    const button=event.target.closest('[data-bd-action]');if(!button)return;const candidate=state.candidates.find(item=>item.id===button.dataset.id);
    if(button.dataset.bdAction==='add')openForm();
    else if(button.dataset.bdAction==='edit'&&candidate)openForm(candidate);
    else if(button.dataset.bdAction==='details'&&candidate){state.activeId=candidate.id;persist();openDetails(candidate)}
    else if(button.dataset.bdAction==='close-modal')closeModal();
    else if(button.dataset.bdAction==='undo')undoLastDecision();
    else if(button.dataset.bdAction==='export')exportCsv();
    else if(button.dataset.bdAction==='reset-preview')resetPreview();
    else if(button.dataset.bdAction==='confirm-rejection'){const target=state.candidates.find(item=>item.id===state.rejectionId),reasons=[...document.querySelectorAll('input[name=bdReason]:checked')].map(input=>input.value),note=document.getElementById('bdRejectionNote').value.trim();if(!reasons.length){alert('Select at least one rejection reason.');return}setDecision(target,state.rejectionAction,reasons,note)}
    else if(button.dataset.bdAction==='add-comment'&&candidate){const input=document.getElementById('bdCommentText'),text=input.value.trim();if(!text)return;candidate.comments.push({text,at:nowStamp()});candidate.managementFeedback=[candidate.managementFeedback,text].filter(Boolean).join('\n');stampCandidate(candidate);persist();openDetails(candidate);renderAll()}
    else if(button.dataset.bdAction==='remove'&&candidate){if(!confirm('Delete '+candidate.brandName+' from this local preview register? Decision history will also be removed.'))return;state.candidates=state.candidates.filter(item=>item.id!==candidate.id);state.activeId=state.candidates[0]?.id||'';persist();closeModal();renderAll()}
  });
  document.getElementById('bdModalHost').addEventListener('submit',event=>{if(event.target.id==='bdCandidateForm'){event.preventDefault();submitForm(event.target)}});
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&state.modal)closeModal()});
  renderAll();persist();
})();

