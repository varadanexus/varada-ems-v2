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
  const trademarkStatuses=['Pending research','Screened — no conflict identified','Potential similarity','Conflict identified','Not applicable'];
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
      ['acceptablePrice','Pricing approved as acceptable','checkbox',''],['commercialUsage','Existing commercial usage findings','textarea','span3'],
      ['indiaDomain','Exact .in domain','text',''],['indiaDomainStatus','.in availability status','select','',false,domainStatuses],['indiaRegistrar','.in registrar','text',''],
      ['indiaPrice','.in registration price','number',''],['indiaCurrency','.in currency','text',''],['indiaPremiumDomain','.in premium-domain status','select','',false,['No','Yes','Unknown']],
      ['indiaDomainVerificationDate','.in verification date','date',''],['indiaDomainVerificationSource','.in verification source','text','span2']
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
    ['indiaDomain','Exact .in domain'],['indiaDomainStatus','.in availability'],['indiaRegistrar','.in registrar'],['indiaPrice','.in registration price'],['indiaCurrency','.in currency'],
    ['indiaPremiumDomain','.in premium-domain status'],['indiaDomainVerificationDate','.in verification date'],['indiaDomainVerificationSource','.in verification source','span2'],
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
  const DOMAIN_CHECK_DATE='2026-12-12',DOMAIN_SOURCE='Namecheap real-time domain availability check';
  const EXPANDED_COM_AVAILABLE=new Set(['livarena','lexavie','vayentra','saanvia']);
  const EXPANDED_IN_AVAILABLE=new Set(['livanta','luminexia','liorava','lenovara','lusoria','livarena','lexavie','lunavell','virelia','vayentra','veravie','velesa','reliora','relyvia','raviona','reavon','rivenor','ryvanta','resovia','nurevia','nerovia','novelya','nurenta','navelia','nevala','solivara','seriora','serevia','saanvia','seliora','sorenta','solenya','suravia','sorevia','synara','senuvia','solviera','seranex','selavon','luviora','loravena','lumavie','livenor','lioraen','vireluna','velavie','vayonis','vitarelle','relavie','rovevia','revanel','nuvarelle','neovira','navaren','noviora']);
  const SECOND_COM_AVAILABLE=new Set(['lioranexa','levantoria','lucenvara','lumezoria','lifavanta','lorenzavia','luminorelle','livoresta','lusivanta','lenovielle','lucaviora','livenastra','loravienta','levonaria','luseravia','liorenova','laventira','vionastra','valenovia','virecenta','valioraen','virevania','vayorenta','rovenaria','renasovia','revialume','raveliora','rivenastra','relanovia','ravioren','relycenta','revonaria','rioranexa','rovianelle','revaliora','nuvacenta','nurenovia','nivalenta','nuveliora','nurestara','nevalume','nuviantra','novacenta','nelyviora','solanovia','serevanta','selanexa','suvicentra','sorianexa','senaviora','serecenta','sylavanta','soreliora','suranovia','solavienta','selaviora','suvenastra','sorianelle']);
  const SECOND_IN_AVAILABLE=new Set(['luminavera','lioranexa','levantoria','lucenvara','lumezoria','lifavanta','lorenzavia','luminorelle','livoresta','lusivanta','lenovielle','lucaviora','lumirevia','livenastra','loravienta','levonaria','luseravia','liorenova','laventira','luminovia','vayloria','virelanta','velanovia','vitanoria','veralume','vionastra','valenovia','virecenta','veloravia','verivanta','vitanelle','varenovia','virestara','valioraen','velanexa','veraliora','virevania','vayorenta','relivanta','rovenaria','renasovia','revialume','raveliora','rivenastra','rosaventa','relanovia','renavelle','ravioren','relycenta','revonaria','ravelume','rioranexa','rovianelle','relynova','rivenelle','raventoria','revaliora','nuvacenta','neovanta','navilume','nurenovia','novarenta','nexaviora','nivalenta','neoravia','nuveliora','navanexa','novirelle','nurestara','nevalume','nuviantra','navorelia','novacenta','nelyviora','nurevanta','neovella','solanovia','serevanta','selanexa','suvicentra','serenovia','saluvanta','sorianexa','solivelle','senaviora','serecenta','sylavanta','soreliora','suranovia','solavienta','senorelle','seralume','selaviora','suvenastra','sorianelle','serenexa']);
  function buildSeedCandidate({id,brandName,pronunciation,syllables,meaning,tagline,commercialUsage,advantages,disadvantages,researchNotes='',researcherScores={},acronym='',origin='Invented / contemporary',domainStatus='Available',indiaDomainStatus='Available'}){
    const slugName=brandName.toLowerCase();return{
      id,brandName,pronunciation,letters:brandName.replace(/[^a-z]/gi,'').length,syllables,meaning,acronym,origin,tagline,
      domain:slugName+'.com',domainStatus,registrar:'Namecheap',price:domainStatus==='Available'?12.08:'',currency:'USD',premiumDomain:'Unknown',domainVerificationDate:DOMAIN_CHECK_DATE,domainVerificationSource:DOMAIN_SOURCE,acceptablePrice:false,
      indiaDomain:slugName+'.in',indiaDomainStatus,indiaRegistrar:'Namecheap',indiaPrice:indiaDomainStatus==='Available'?9.98:'',indiaCurrency:'USD',indiaPremiumDomain:'Unknown',indiaDomainVerificationDate:DOMAIN_CHECK_DATE,indiaDomainVerificationSource:DOMAIN_SOURCE,
      commercialUsage,indianTm:'Pending research',wipoTm:'Pending research',usptoTm:'Pending research',euipoTm:'Pending research',ukTm:'Pending research',tmClasses:'9, 35, 39, 42, 43, 44 (working scope)',
      linguisticConcerns:'Screen native-speaker interpretation and phonetic similarity in priority markets before approval.',advantages,disadvantages,researchNotes:(researchNotes?researchNotes+' ':'')+'Exact .com: '+domainStatus+'. Exact .in: '+indiaDomainStatus+' at the recorded check; availability and pricing can change. No trademark clearance is claimed.',
      managementFeedback:'',candidateStatus:'Awaiting review',dateAdded:DOMAIN_CHECK_DATE,lastUpdated:nowStamp(),comments:[],decisions:[],scores:{researcher:scoreSeed(researcherScores),management:blankScores()}
    }
  }
  const EXPANDED_TAGLINES={L:'Lighting the way to trusted care.',V:'A clearer way to care.',R:'Your route to better care.',N:'A new standard for care journeys.',S:'Seamless care, wherever you are.'};
  const expandedCandidateData=[
    {n:'Lumivara',p:'loo-mee-vah-rah',s:4,m:'A coined blend of lumen, meaning light, and vara, suggesting choice or blessing: clearer healthcare choices.'},
    {n:'Liforia',p:'lye-for-ee-ah',s:4,m:'Life combined with euphoria: renewed confidence and optimism through a supported care journey.'},
    {n:'Livanta',p:'lee-vahn-tah',s:3,m:'Life blended with avant, meaning forward: progressive international patient coordination.',a:'Linked International Value, Access, Navigation, Treatment and Assistance.'},
    {n:'Luminexia',p:'loo-mee-nek-see-ah',s:5,m:'Lumen plus nexus: an illuminated connection between patients, hospitals and care pathways.'},
    {n:'Lucentra',p:'loo-sen-trah',s:3,m:'Lucid plus centre: a clear, dependable centre for healthcare navigation.'},
    {n:'Liorava',p:'lee-or-ah-vah',s:4,m:'Inspired by light and via, a pathway: guidance through complex cross-border care.'},
    {n:'Leviora',p:'leh-vee-or-ah',s:4,m:'Inspired by Latin levare, to lift or ease: reducing the burden of healthcare coordination.'},
    {n:'Lumevia',p:'loo-meh-vee-ah',s:4,m:'Lumen plus via: a well-lit route through hospitals, travel and recovery planning.'},
    {n:'Lenovara',p:'leh-no-vah-rah',s:4,m:'A coined story of a new lens and better choices: seeing the right care path clearly.'},
    {n:'Lusoria',p:'loo-sor-ee-ah',s:4,m:'Inspired by lux, light, with a calm institutional ending: clarity with reassurance.'},
    {n:'Lumera',p:'loo-meh-rah',s:3,m:'Lumen plus era: a new era of transparent international healthcare coordination.'},
    {n:'Livenza',p:'lee-ven-zah',s:3,m:'Life with a forward-moving cadence: energy, recovery and confident progress.'},
    {n:'Livarena',p:'lee-vah-reh-nah',s:4,m:'Life plus arena: one coordinated environment for the complete international patient journey.'},
    {n:'Lexavie',p:'leks-ah-vee',s:3,m:'Lex, suggesting order, plus la vie, life: structured coordination centred on life.'},
    {n:'Lunavell',p:'loo-nah-vel',s:3,m:'Luna plus well: calm, reassuring support and wellness across every stage.'},
    {n:'Luviora',p:'loo-vee-or-ah',s:4,m:'Love, via and aura combined: compassionate guidance with a premium international character.'},
    {n:'Loravena',p:'lor-ah-veh-nah',s:4,m:'A coined blend suggesting lore, trust and avenue: informed guidance along the care route.'},
    {n:'Lumavie',p:'loo-mah-vee',s:3,m:'Lumen plus la vie, life: bringing clarity to important healthcare decisions.'},
    {n:'Livenor',p:'lee-veh-nor',s:3,m:'Life plus north: a dependable compass for international patients and families.'},
    {n:'Lioraen',p:'lee-or-ayn',s:3,m:'Inspired by Lior, associated with light, and aeon: enduring guidance and trust.'},

    {n:'Virelia',p:'vih-reh-lee-ah',s:4,m:'Vitality blended with reliability: dependable support for better-health journeys.'},
    {n:'Valiora',p:'vah-lee-or-ah',s:4,m:'Value plus aurora: a new dawn of accountable, patient-centred coordination.'},
    {n:'Veyora',p:'vay-or-ah',s:3,m:'Way plus aurora: a brighter pathway to trusted hospitals and treatment.'},
    {n:'Velmora',p:'vel-mor-ah',s:3,m:'A calm coined name suggesting protection, momentum and a premium service layer.'},
    {n:'Vitanza',p:'vee-tahn-zah',s:3,m:'Latin vita, life, blended with advance: moving life and care forward.'},
    {n:'Veridia',p:'veh-ri-dee-ah',s:4,m:'Verity plus dia, day: truth, transparency and a better day in healthcare.'},
    {n:'Vireva',p:'vih-reh-vah',s:3,m:'Vitality plus revive: renewed health confidence through coordinated access.'},
    {n:'Vayentra',p:'vay-en-trah',s:3,m:'Way plus entry: the trusted entry point to an international healthcare network.'},
    {n:'Veliora',p:'veh-lee-or-ah',s:4,m:'Velocity and light combined: timely coordination with clarity.'},
    {n:'Vionara',p:'vee-oh-nah-rah',s:4,m:'Via plus onward: a composed, forward-looking journey through care.'},
    {n:'Veravie',p:'veh-rah-vee',s:3,m:'Latin vera, true, plus French vie, life: true support for life and health.'},
    {n:'Velesa',p:'veh-leh-sah',s:3,m:'Velocity plus ease: faster coordination without losing the human touch.'},
    {n:'Varenza',p:'vah-ren-zah',s:3,m:'A coined institutional name suggesting valued care, resilience and progress.'},
    {n:'Visentra',p:'vih-sen-trah',s:3,m:'Vision plus centre: one clear centre for decisions, evidence and coordination.'},
    {n:'Vireon',p:'vih-ree-on',s:3,m:'Vitality plus eon: enduring health partnership with international reach.'},
    {n:'Vireluna',p:'vih-reh-loo-nah',s:4,m:'Vitality plus luna: capable healthcare coordination delivered with calm.'},
    {n:'Velavie',p:'veh-lah-vee',s:3,m:'Velocity plus la vie, life: timely access designed around the patient.'},
    {n:'Vayonis',p:'vay-oh-nis',s:3,m:'Voyage plus a modern institutional ending: care that travels with the patient.'},
    {n:'Veranova',p:'veh-rah-no-vah',s:4,m:'Vera, truth, plus nova, new: a transparent new model for care journeys.'},
    {n:'Vitarelle',p:'vee-tah-rel',s:3,m:'Vita, life, with a refined caring cadence: premium assistance centred on wellbeing.'},

    {n:'Reviora',p:'reh-vee-or-ah',s:4,m:'Revive plus aura: renewed confidence around every healthcare decision.'},
    {n:'Reliora',p:'reh-lee-or-ah',s:4,m:'Relief plus light: reassurance and clarity for patients and families.'},
    {n:'Rovea',p:'roh-vee-ah',s:3,m:'Route plus via: a simple, memorable story of finding the right care path.'},
    {n:'Relyvia',p:'reh-lye-vee-ah',s:4,m:'Rely plus via: a dependable route through cross-border healthcare.'},
    {n:'Raviona',p:'rah-vee-oh-nah',s:4,m:'Inspired by ravi, sun, and onward movement: warmth, clarity and progress.'},
    {n:'Rivenza',p:'rih-ven-zah',s:3,m:'River plus advance: a smooth, continuously coordinated patient journey.'},
    {n:'Rosavia',p:'roh-zah-vee-ah',s:4,m:'Rosa plus via: compassionate care delivered through a graceful pathway.'},
    {n:'Renara',p:'reh-nah-rah',s:3,m:'Renewal with a calm institutional form: helping patients begin again.'},
    {n:'Reavon',p:'ree-ah-von',s:3,m:'Reach plus onward: extending trusted healthcare access across borders.'},
    {n:'Rivenor',p:'rih-veh-nor',s:3,m:'River plus north: a steady flow guided by a dependable compass.'},
    {n:'Revalis',p:'reh-vah-lis',s:3,m:'Renewal plus value: better outcomes supported by accountable coordination.'},
    {n:'Riora',p:'ree-or-ah',s:3,m:'River and aura associations: a calm, fluid path through healthcare.'},
    {n:'Ryvanta',p:'rye-vahn-tah',s:3,m:'Rise plus avant: forward movement from illness toward recovery.'},
    {n:'Resovia',p:'reh-soh-vee-ah',s:4,m:'Resolve plus via: solving complexity along the patient pathway.'},
    {n:'Rovella',p:'roh-vel-ah',s:3,m:'Route plus well: a polished name for guided healthcare access.'},
    {n:'Relavie',p:'reh-lah-vee',s:3,m:'Relief plus la vie, life: compassionate navigation when it matters most.'},
    {n:'Rovevia',p:'roh-veh-vee-ah',s:4,m:'Rove plus via: international mobility supported by one coordinated route.'},
    {n:'Renastra',p:'reh-nah-strah',s:3,m:'Renew plus astra, stars: a confident new direction for the care journey.'},
    {n:'Raviora',p:'rah-vee-or-ah',s:4,m:'Ravi, sun, plus aura: warm, reassuring coordination with a premium tone.'},
    {n:'Revanel',p:'reh-vah-nel',s:3,m:'Revive plus channel: one managed channel connecting patients and providers.'},

    {n:'Nuviora',p:'new-vee-or-ah',s:4,m:'New plus via and aura: a fresh, confident route to care.'},
    {n:'Nevara',p:'neh-vah-rah',s:3,m:'New plus vara, choice or blessing: better choices for important treatment decisions.'},
    {n:'Novelia',p:'noh-veh-lee-ah',s:4,m:'Novel plus a soft institutional ending: a new approach to international patient support.'},
    {n:'Nurevia',p:'nur-eh-vee-ah',s:4,m:'Nurture plus via: a caring route through treatment and recovery.'},
    {n:'Naviora',p:'nah-vee-or-ah',s:4,m:'Navigate plus aura: confident guidance around every clinical and travel step.'},
    {n:'Neoriva',p:'nee-oh-ree-vah',s:4,m:'Neo, new, plus river: a renewed, flowing model of coordination.'},
    {n:'Nivella',p:'nih-vel-ah',s:3,m:'New plus vela, sail: guided movement across borders toward care.'},
    {n:'Novanta',p:'noh-vahn-tah',s:3,m:'Nova plus avant: a progressive new standard for patient journeys.'},
    {n:'Nexora',p:'nek-sor-ah',s:3,m:'Nexus plus aura: a connected international healthcare ecosystem.',a:'Networked Excellence for Cross-border Organisation, Referral and Assistance.'},
    {n:'Nerovia',p:'neh-roh-vee-ah',s:4,m:'New route plus via: a clearly managed path to the right provider.'},
    {n:'Novelya',p:'noh-vel-yah',s:3,m:'Novelty expressed in a warm, human form: modern care with empathy.'},
    {n:'Nurenta',p:'new-ren-tah',s:3,m:'Nurture plus entire: whole-journey assistance from enquiry through recovery.'},
    {n:'Navelia',p:'nah-veh-lee-ah',s:4,m:'Navigate plus a graceful institutional form: direction with reassurance.'},
    {n:'Nuvanta',p:'new-vahn-tah',s:3,m:'New plus avant: forward-looking healthcare access and coordination.'},
    {n:'Nevala',p:'neh-vah-lah',s:3,m:'New value and calm associations: a composed, service-led healthcare brand.'},
    {n:'Nuvarelle',p:'new-vah-rel',s:3,m:'New plus care with a refined ending: contemporary, premium patient assistance.'},
    {n:'Neovira',p:'nee-oh-vee-rah',s:4,m:'Neo plus vitality: new energy and confidence through coordinated care.'},
    {n:'Nurelia',p:'new-reh-lee-ah',s:4,m:'Nurture plus reliability: caring assistance patients can depend on.'},
    {n:'Navaren',p:'nah-vah-ren',s:3,m:'Navigation plus care: an institutional name for guided international treatment.'},
    {n:'Noviora',p:'noh-vee-or-ah',s:4,m:'Nova plus via and aura: a brighter new pathway to healthcare.'},

    {n:'Solivara',p:'soh-lee-vah-rah',s:4,m:'Sol, sun, plus life and vara: warm guidance and better care choices.'},
    {n:'Seriora',p:'seh-ree-or-ah',s:4,m:'Serenity plus aura: calm confidence throughout the care journey.'},
    {n:'Senvora',p:'sen-vor-ah',s:3,m:'Sense plus forward: informed decisions and steady progress.'},
    {n:'Saluvia',p:'sah-loo-vee-ah',s:4,m:'Latin salus, health, plus via: a pathway to health and wellbeing.'},
    {n:'Seviora',p:'seh-vee-or-ah',s:4,m:'Service plus via and aura: premium coordination with a human touch.'},
    {n:'Serevia',p:'seh-reh-vee-ah',s:4,m:'Serenity plus via: a calmer route through complex healthcare.'},
    {n:'Saanvia',p:'sahn-vee-ah',s:3,m:'A soft South Asian-inspired coined form joined with via, suggesting an approachable care pathway.'},
    {n:'Seliora',p:'seh-lee-or-ah',s:4,m:'Serenity plus light: reassurance supported by clear information.'},
    {n:'Sorenta',p:'soh-ren-tah',s:3,m:'Solace plus orientation: comfort together with dependable direction.'},
    {n:'Solenya',p:'soh-len-yah',s:3,m:'Solace plus new beginnings: compassionate support for a better next chapter.'},
    {n:'Suravia',p:'soo-rah-vee-ah',s:4,m:'Sure plus via: a confident, well-managed route to care.'},
    {n:'Saviora',p:'sah-vee-or-ah',s:4,m:'Safe plus via and aura: protection, guidance and reassurance.'},
    {n:'Serenza',p:'seh-ren-zah',s:3,m:'Serene plus a forward cadence: calm coordination with momentum.'},
    {n:'Sorevia',p:'soh-reh-vee-ah',s:4,m:'Solace and recovery plus via: support along the road to recovery.'},
    {n:'Synara',p:'sye-nah-rah',s:3,m:'Synergy plus care: patients, hospitals and coordinators working as one.'},
    {n:'Senuvia',p:'seh-new-vee-ah',s:4,m:'Serene plus new and via: a calmer new way to navigate care.',a:'Seamless End-to-end Navigation for Unified Virtual and International Assistance.'},
    {n:'Solviera',p:'sol-vee-eh-rah',s:4,m:'Solve plus via: practical resolution of complex healthcare logistics.'},
    {n:'Seranex',p:'seh-rah-neks',s:3,m:'Serene plus nexus: a calm connection to an international care network.'},
    {n:'Selavon',p:'seh-lah-von',s:3,m:'Service plus elevation and onward movement: raising the standard of support.'},
    {n:'Suviora',p:'soo-vee-or-ah',s:4,m:'Support plus via and aura: dependable assistance across every stage.'}
  ];
  const expandedCandidateData2=[
    {n:'Luminavera',p:'loo-mee-nah-veh-rah',s:5,m:'Lumen, light, plus vera, truth: transparent guidance through important healthcare choices.'},
    {n:'Lioranexa',p:'lee-or-ah-nek-sah',s:5,m:'Light-inspired Liora plus nexus: a clear connection between patients and trusted providers.'},
    {n:'Levantoria',p:'leh-vahn-tor-ee-ah',s:5,m:'Inspired by levare, to lift, and a journey: easing the burden of international care.'},
    {n:'Lucenvara',p:'loo-sen-vah-rah',s:4,m:'Lucid clarity plus vara, choice or blessing: clearer, more confident treatment decisions.'},
    {n:'Lumezoria',p:'loo-meh-zor-ee-ah',s:5,m:'Lumen plus horizon: illuminating a broader world of healthcare possibilities.'},
    {n:'Lifavanta',p:'lye-fah-vahn-tah',s:4,m:'Life plus avant, forward: progressive coordination designed around recovery.'},
    {n:'Lorenzavia',p:'loh-ren-zah-vee-ah',s:5,m:'A coined blend suggesting informed knowledge and via, a pathway: an informed route to care.'},
    {n:'Luminorelle',p:'loo-mee-noh-rel',s:4,m:'Luminous guidance with a refined institutional ending: clarity delivered with premium care.'},
    {n:'Livoresta',p:'lee-voh-res-tah',s:4,m:'Life plus restore: coordinated support focused on renewal and recovery.'},
    {n:'Lusivanta',p:'loo-see-vahn-tah',s:4,m:'Lux, light, plus avant: forward healthcare access supported by clarity.'},
    {n:'Lenovielle',p:'leh-noh-vee-el',s:4,m:'Lens plus novel: a fresh, clearer way to evaluate international care options.'},
    {n:'Lucaviora',p:'loo-kah-vee-or-ah',s:5,m:'Lucid, via and aura combined: a clear route delivered with calm confidence.'},
    {n:'Lumirevia',p:'loo-mee-reh-vee-ah',s:5,m:'Lumen plus revive and via: lighting the pathway from treatment to renewed wellbeing.'},
    {n:'Livenastra',p:'lee-veh-nah-strah',s:4,m:'Life plus astra, stars: a confident new direction for better health.'},
    {n:'Loravienta',p:'lor-ah-vee-en-tah',s:5,m:'Knowledge, via and momentum: informed assistance that keeps the care journey moving.'},
    {n:'Levonaria',p:'leh-voh-nah-ree-ah',s:5,m:'Inspired by lifting and onward movement: reducing complexity across the patient journey.'},
    {n:'Luseravia',p:'loo-seh-rah-vee-ah',s:5,m:'Light, serenity and via: a calmer, clearer pathway through healthcare.'},
    {n:'Lumivelle',p:'loo-mee-vel',s:3,m:'Lumen plus well: clear guidance supporting health and wellbeing.'},
    {n:'Liorenova',p:'lee-or-eh-noh-vah',s:5,m:'Light plus renewal: a brighter new beginning in international care.'},
    {n:'Laventira',p:'lah-ven-tee-rah',s:4,m:'Life, venture and entirety: whole-journey support from enquiry to recovery.'},
    {n:'Luminovia',p:'loo-mee-noh-vee-ah',s:5,m:'Lumen, nova and via: a bright new route to trusted healthcare.'},

    {n:'Vayloria',p:'vay-lor-ee-ah',s:4,m:'Way plus a luminous institutional ending: confident direction throughout care.'},
    {n:'Virelanta',p:'vih-reh-lahn-tah',s:4,m:'Vitality, reliability and forward movement combined in one international brand story.'},
    {n:'Velanovia',p:'veh-lah-noh-vee-ah',s:5,m:'Velocity plus a new pathway: timely coordination with a modern outlook.'},
    {n:'Vitanoria',p:'vee-tah-nor-ee-ah',s:5,m:'Vita, life, plus navigation: guidance centred on life and health.'},
    {n:'Veralume',p:'veh-rah-loom',s:3,m:'Vera, truth, plus lumen, light: transparent information and clear choices.'},
    {n:'Vionastra',p:'vee-oh-nah-strah',s:4,m:'Via, onward, and astra, stars: a guided journey toward a better future.'},
    {n:'Valenovia',p:'vah-leh-noh-vee-ah',s:5,m:'Value plus a new route: accountable coordination and better access.'},
    {n:'Virecenta',p:'vih-reh-sen-tah',s:4,m:'Vitality plus centre: one dependable centre for the complete care journey.'},
    {n:'Veloravia',p:'veh-loh-rah-vee-ah',s:5,m:'Velocity plus a reliable route: timely, organised international patient support.'},
    {n:'Vaylentra',p:'vay-len-trah',s:3,m:'Way plus entry: a clear entry point into a trusted provider network.'},
    {n:'Verivanta',p:'veh-ree-vahn-tah',s:4,m:'Verity plus avant: truthful, forward-looking healthcare coordination.'},
    {n:'Vitanelle',p:'vee-tah-nel',s:3,m:'Vita, life, with a refined caring cadence: premium assistance for wellbeing.'},
    {n:'Varenovia',p:'vah-reh-noh-vee-ah',s:5,m:'Choice plus a new pathway: helping patients select care with confidence.'},
    {n:'Virestara',p:'vih-reh-stah-rah',s:4,m:'Vitality plus star: a reassuring point of direction during complex care.'},
    {n:'Valioraen',p:'vah-lee-or-ayn',s:4,m:'Value, light and endurance: dependable support built for long-term trust.'},
    {n:'Velanexa',p:'veh-lah-nek-sah',s:4,m:'Velocity plus nexus: faster connection to the right care network.'},
    {n:'Vitanexa',p:'vee-tah-nek-sah',s:4,m:'Vita plus nexus: connecting life and health to trusted providers.'},
    {n:'Veraliora',p:'veh-rah-lee-or-ah',s:5,m:'Truth plus light: clear, ethical guidance for international patients.'},
    {n:'Virevania',p:'vih-reh-vah-nee-ah',s:5,m:'Vitality plus a journey-inspired form: support from first enquiry through recovery.'},
    {n:'Vayorenta',p:'vay-or-en-tah',s:4,m:'Way plus orientation: dependable direction across clinical and travel decisions.'},

    {n:'Relivanta',p:'reh-lee-vahn-tah',s:4,m:'Relief, life and forward movement: reducing burdens while advancing care.'},
    {n:'Rovenaria',p:'roh-veh-nah-ree-ah',s:5,m:'Route plus caring navigation: a managed pathway across borders.'},
    {n:'Renasovia',p:'reh-nah-soh-vee-ah',s:5,m:'Renewal, resolution and via: solving complexity on the road to recovery.'},
    {n:'Revialume',p:'reh-vee-ah-loom',s:4,m:'Revive plus lumen: renewed health confidence supported by clarity.'},
    {n:'Raveliora',p:'rah-veh-lee-or-ah',s:5,m:'Route plus light: illuminating the safest and most suitable care pathway.'},
    {n:'Rivenastra',p:'rih-veh-nah-strah',s:4,m:'River plus stars: a steady journey guided toward a better future.'},
    {n:'Rosaventa',p:'roh-zah-ven-tah',s:4,m:'Compassionate warmth plus forward movement: human care with momentum.'},
    {n:'Relanovia',p:'reh-lah-noh-vee-ah',s:5,m:'Relief plus a new route: making international healthcare easier to navigate.'},
    {n:'Renavelle',p:'reh-nah-vel',s:3,m:'Renewal plus well: a composed story of recovery and wellbeing.'},
    {n:'Ravioren',p:'rah-vee-or-en',s:4,m:'Ravi, sun, plus orientation: warm, confident direction through care.'},
    {n:'Resolvia',p:'reh-zol-vee-ah',s:4,m:'Resolve plus via: practical solutions along every stage of the patient pathway.'},
    {n:'Relycenta',p:'reh-lye-sen-tah',s:4,m:'Rely plus centre: one dependable centre for care coordination.'},
    {n:'Revonaria',p:'reh-voh-nah-ree-ah',s:5,m:'Revive, onward and caring navigation: coordinated progress toward recovery.'},
    {n:'Ravelume',p:'rah-veh-loom',s:3,m:'Route plus lumen: a clear path to the right hospital and treatment.'},
    {n:'Rioranexa',p:'ree-or-ah-nek-sah',s:5,m:'River plus nexus: a smooth connection across the healthcare ecosystem.'},
    {n:'Rovianelle',p:'roh-vee-ah-nel',s:4,m:'Route, via and a caring ending: guided international assistance with a premium tone.'},
    {n:'Relynova',p:'reh-lye-noh-vah',s:4,m:'Reliability plus new beginnings: trusted support for a new chapter.'},
    {n:'Rivenelle',p:'rih-veh-nel',s:3,m:'River plus well: a smooth pathway focused on wellbeing.'},
    {n:'Raventoria',p:'rah-ven-tor-ee-ah',s:5,m:'Route, venture and care: an organised international treatment journey.'},
    {n:'Revaliora',p:'reh-vah-lee-or-ah',s:5,m:'Renewal, value and light: accountable care coordination with clarity.'},

    {n:'Nuvacenta',p:'new-vah-sen-tah',s:4,m:'New plus centre: a modern central point for international patient support.'},
    {n:'Neovanta',p:'nee-oh-vahn-tah',s:4,m:'Neo plus avant: a progressive new model for healthcare access.'},
    {n:'Navilume',p:'nah-vee-loom',s:3,m:'Navigate plus lumen: lighting the way through care decisions.'},
    {n:'Nurenovia',p:'new-reh-noh-vee-ah',s:5,m:'Nurture plus a new pathway: compassionate coordination for a better journey.'},
    {n:'Novarenta',p:'noh-vah-ren-tah',s:4,m:'Nova plus orientation: a new and well-directed healthcare experience.'},
    {n:'Nexaviora',p:'nek-sah-vee-or-ah',s:5,m:'Nexus, via and aura: a connected care network delivered with confidence.'},
    {n:'Nivalenta',p:'nih-vah-len-tah',s:4,m:'New value plus forward movement: better access with accountable service.'},
    {n:'Neoravia',p:'nee-oh-rah-vee-ah',s:5,m:'Neo plus route and via: a new, clearly managed path to treatment.'},
    {n:'Nuveliora',p:'new-veh-lee-or-ah',s:5,m:'New plus light: clearer choices and renewed confidence.'},
    {n:'Navanexa',p:'nah-vah-nek-sah',s:4,m:'Navigation plus nexus: connecting patients to the right care ecosystem.'},
    {n:'Novirelle',p:'noh-vee-rel',s:3,m:'New plus vitality with a refined ending: contemporary support for wellbeing.'},
    {n:'Nurestara',p:'new-reh-stah-rah',s:4,m:'Nurture plus star: compassionate direction when patients need it most.'},
    {n:'Nevalume',p:'neh-vah-loom',s:3,m:'New value plus light: transparent, accountable healthcare guidance.'},
    {n:'Nuviantra',p:'new-vee-ahn-trah',s:4,m:'New, via and entry: a modern entry point to international care.'},
    {n:'Navorelia',p:'nah-voh-reh-lee-ah',s:5,m:'Navigation plus reliability: dependable guidance across every stage.'},
    {n:'Novacenta',p:'noh-vah-sen-tah',s:4,m:'Nova plus centre: a new central hub for international patient coordination.'},
    {n:'Nelyviora',p:'neh-lee-vee-or-ah',s:5,m:'New life plus light: a brighter, more reassuring care journey.'},
    {n:'Nurevanta',p:'new-reh-vahn-tah',s:4,m:'Nurture plus advance: compassionate support that keeps care moving forward.'},
    {n:'Nexalume',p:'nek-sah-loom',s:3,m:'Nexus plus lumen: a clearly connected healthcare network.'},
    {n:'Neovella',p:'nee-oh-vel-ah',s:4,m:'Neo plus well: a modern, approachable story of health and wellbeing.'},

    {n:'Solanovia',p:'soh-lah-noh-vee-ah',s:5,m:'Sol, sun, plus a new pathway: warm guidance toward better care.'},
    {n:'Serevanta',p:'seh-reh-vahn-tah',s:4,m:'Serenity plus advance: calm support that moves the patient journey forward.'},
    {n:'Selanexa',p:'seh-lah-nek-sah',s:4,m:'Service plus nexus: one connected service across hospitals, travel and recovery.'},
    {n:'Suvicentra',p:'soo-vee-sen-trah',s:4,m:'Support, via and centre: a central coordination point for the complete journey.'},
    {n:'Serenovia',p:'seh-reh-noh-vee-ah',s:5,m:'Serene plus a new route: a calmer way to navigate healthcare.'},
    {n:'Saluvanta',p:'sah-loo-vahn-tah',s:4,m:'Latin salus, health, plus advance: moving health and care forward.'},
    {n:'Sorianexa',p:'sor-ee-ah-nek-sah',s:5,m:'Solace plus nexus: compassionate connection to a trusted care network.'},
    {n:'Solivelle',p:'soh-lee-vel',s:3,m:'Sun, life and wellbeing: a warm, reassuring healthcare identity.'},
    {n:'Senaviora',p:'seh-nah-vee-or-ah',s:5,m:'Sense, navigation and aura: informed guidance delivered with confidence.'},
    {n:'Serecenta',p:'seh-reh-sen-tah',s:4,m:'Serenity plus centre: one calm centre for complex healthcare decisions.'},
    {n:'Sylavanta',p:'sye-lah-vahn-tah',s:4,m:'A nature-inspired softness plus forward movement: human care with progress.'},
    {n:'Soreliora',p:'soh-reh-lee-or-ah',s:5,m:'Solace, relief and light: compassionate reassurance supported by clarity.'},
    {n:'Suranovia',p:'soo-rah-noh-vee-ah',s:5,m:'Sure plus a new route: confident, well-managed international care.'},
    {n:'Solavienta',p:'soh-lah-vee-en-tah',s:5,m:'Solace, life and journey: whole-person support across the care pathway.'},
    {n:'Senorelle',p:'seh-noh-rel',s:3,m:'Sense plus a refined caring ending: thoughtful, premium coordination.'},
    {n:'Seralume',p:'seh-rah-loom',s:3,m:'Serenity plus lumen: calm support illuminated by clear information.'},
    {n:'Selaviora',p:'seh-lah-vee-or-ah',s:5,m:'Service, via and aura: guided assistance with a confident international tone.'},
    {n:'Suvenastra',p:'soo-veh-nah-strah',s:4,m:'Support plus astra, stars: dependable guidance toward a better future.'},
    {n:'Sorianelle',p:'sor-ee-ah-nel',s:4,m:'Solace with a refined caring cadence: compassionate premium assistance.'},
    {n:'Serenexa',p:'seh-reh-nek-sah',s:4,m:'Serene plus nexus: a calm connection to international healthcare.'}
  ];
  function buildThirdRoundCandidateData(){
    const families={
      L:[['Liora','lee-or-ah','light and guidance'],['Lumena','loo-meh-nah','illumination and clarity'],['Lucera','loo-seh-rah','clear light'],['Levora','leh-vor-ah','lifting and easing burdens'],['Livara','lee-vah-rah','life and valued choice'],['Lorena','loh-reh-nah','trusted knowledge'],['Lunera','loo-neh-rah','calm reassurance'],['Lusena','loo-seh-nah','light and serenity'],['Lavera','lah-veh-rah','truthful care'],['Lenora','leh-nor-ah','a guiding light'],['Lumira','loo-mee-rah','light and wonder'],['Livena','lee-veh-nah','life and forward movement']],
      V:[['Viora','vee-or-ah','a vital pathway'],['Velena','veh-leh-nah','swift and calm support'],['Valora','vah-lor-ah','value and courage'],['Verena','veh-reh-nah','truth and trust'],['Virela','vih-reh-lah','vital reliability'],['Vitora','vee-tor-ah','life and progress'],['Venara','veh-nah-rah','a caring connection'],['Vayora','vay-or-ah','a clear way forward'],['Virema','vih-reh-mah','vital renewal'],['Valena','vah-leh-nah','strength with compassion'],['Vesora','veh-sor-ah','ease and reassurance'],['Vionera','vee-oh-neh-rah','an onward care journey']],
      R:[['Reliora','reh-lee-or-ah','relief and light'],['Renova','reh-no-vah','renewal and a new beginning'],['Ravena','rah-veh-nah','warmth and connection'],['Riora','ree-or-ah','a flowing care pathway'],['Rovena','roh-veh-nah','route and dependable support'],['Revira','reh-vee-rah','revival and vitality'],['Relena','reh-leh-nah','reliable calm'],['Rosena','roh-seh-nah','compassion and serenity'],['Rivena','rih-veh-nah','a smooth continuous journey'],['Ravira','rah-vee-rah','sunlit guidance'],['Relyra','reh-lye-rah','dependability and reassurance'],['Renara','reh-nah-rah','renewed hope']],
      N:[['Nuvia','new-vee-ah','a new pathway'],['Neora','nee-or-ah','a new light'],['Navira','nah-vee-rah','navigation and vitality'],['Novena','noh-veh-nah','a new beginning'],['Nurela','new-reh-lah','nurturing reliability'],['Nivora','nih-vor-ah','new strength'],['Nexora','nek-sor-ah','connected care'],['Nuvera','new-veh-rah','new truth and transparency'],['Nelora','neh-lor-ah','calm guidance'],['Norena','noh-reh-nah','a dependable direction'],['Nuvora','new-vor-ah','new value and progress'],['Neriva','neh-ree-vah','renewed life']],
      S:[['Serena','seh-reh-nah','serenity and calm'],['Solena','soh-leh-nah','sunlit warmth'],['Suvera','soo-veh-rah','support and truth'],['Soria','sor-ee-ah','a reassuring pathway'],['Selora','seh-lor-ah','calm guidance'],['Savena','sah-veh-nah','safe connection'],['Sereva','seh-reh-vah','serene renewal'],['Sylora','sye-lor-ah','natural wellbeing'],['Sanora','sah-nor-ah','health and a clear direction'],['Solira','soh-lee-rah','sunlight and guidance'],['Suvia','soo-vee-ah','a supported pathway'],['Senara','seh-nah-rah','calm and care']]
    };
    const bridges=[['cen','sen','a coordinated centre'],['nav','nav','navigation'],['ven','ven','a connected journey'],['cal','kal','calm support'],['mir','meer','confidence and clarity'],['sol','sol','warmth and reassurance'],['rel','rel','reliability'],['via','vee-ah','a guided pathway'],['nur','noor','nurturing support'],['cor','kor','heart-led care'],['val','val','value and strength'],['ser','sehr','serenity']];
    const endings=[['dria','dree-ah','a premium international identity'],['toria','tor-ee-ah','progress and achievement'],['nexa','nek-sah','a connected network'],['centa','sen-tah','a central point of care'],['vanta','vahn-tah','forward movement'],['lume','loom','clarity and light'],['astra','as-trah','a guiding star'],['nelle','nel','a refined caring character'],['ravia','rah-vee-ah','a warm care route'],['mora','mor-ah','enduring reassurance'],['senta','sen-tah','thoughtful direction'],['via','vee-ah','a cross-border pathway']];
    const result=[];
    Object.entries(families).forEach(([letter,prefixes])=>{
      let familyIndex=0;
      for(let round=0;round<endings.length&&familyIndex<58;round++)for(let prefixIndex=0;prefixIndex<prefixes.length&&familyIndex<58;prefixIndex++){
        const prefix=prefixes[prefixIndex],bridge=bridges[(prefixIndex+round*5)%bridges.length],ending=endings[(prefixIndex*5+round*7)%endings.length];
        let raw=(prefix[0]+bridge[0]+ending[0]).replace(/([aeiou])\1/gi,'$1');
        const key=raw.toLowerCase();
        if(key.length<10||key.length>17)continue;
        result.push({n:raw[0].toUpperCase()+raw.slice(1).toLowerCase(),p:`${prefix[1]}-${bridge[1]}-${ending[1]}`,s:(key.match(/[aeiouy]+/g)||[]).length,m:`A coined international healthcare name combining ${prefix[2]}, ${bridge[2]}, and ${ending[2]}.`,o:'Invented / contemporary international healthcare naming',a:'',letter,familyIndex:familyIndex++});
      }
    });
    if(result.length!==290||new Set(result.map(item=>item.n.toLowerCase())).size!==290)throw new Error('Third-round candidate generation failed its uniqueness contract.');
    return result;
  }
  const expandedCandidateData3=buildThirdRoundCandidateData();
  const seedCandidates=[
    buildSeedCandidate({id:'VN-BR-0001',brandName:'Neovah',pronunciation:'nee-oh-vah',syllables:3,meaning:'A modern, internationally pronounceable working candidate with a sense of newness and forward care.',tagline:'Care beyond borders',commercialUsage:'Complete company, healthcare, app-store and broader public-web screening before advancement.',advantages:'Short, visually balanced and easy to convert into a corporate wordmark.',disadvantages:'Meaning is not self-evident and requires a clear brand story.',researcherScores:{memorability:4,pronunciation:4.2,spelling:3.8,premium:4,corporate:3.8,compassion:3.7,distinctiveness:4.1,scalability:4,healthcare:2.8}}),
    buildSeedCandidate({id:'VN-BR-0002',brandName:'Truaven',pronunciation:'troo-ay-ven',syllables:3,meaning:'A coined blend inspired by true and avenue: a reliable route to better healthcare.',tagline:'A trusted way forward.',commercialUsage:'A surname-variant listing surfaced in preliminary public-web screening; no obvious exact healthcare business was identified.',advantages:'Signals trust and a guided healthcare pathway with an institutional sound.',disadvantages:'Spelling may be heard as Trueaven and three-syllable recall needs testing.',researchNotes:'Prior screening source: namesdir.com/S_Turaven.'}),
    buildSeedCandidate({id:'VN-BR-0003',brandName:'Alluvay',pronunciation:'al-loo-vay',syllables:3,meaning:'An invented name with a flowing, inclusive sound; a brand story of access and dignity.',tagline:'Better health, within reach.',commercialUsage:'No clear exact healthcare match surfaced in limited preliminary public-web results.',advantages:'Warm, fluid and internationally styled with an inclusive care story.',disadvantages:'Spelling recall and first-heard transcription require testing.'}),
    buildSeedCandidate({id:'VN-BR-0004',brandName:'Amevell',pronunciation:'am-eh-vel',syllables:3,meaning:'A coined name inspired by amiable and well-being, with a soft institutional character.',tagline:'Your health. Our commitment.',commercialUsage:'Existing personal-name use surfaced in preliminary screening; no clearance conclusion has been made.',advantages:'Compassionate sound with credible wellness associations.',disadvantages:'Three syllables and the double L may reduce spelling recall.',researchNotes:'Prior screening source: gw.geneanet.org/amevell.'}),
    buildSeedCandidate({id:'VN-BR-0005',brandName:'Paxkind',pronunciation:'paks-kind',syllables:2,meaning:'Latin pax, meaning peace, combined with kind: calm and compassionate assistance.',tagline:'Peace of mind, wherever you are.',commercialUsage:'Pax is a widely used root and a software identifier surfaced; broader exact and phonetic healthcare screening is required.',advantages:'Immediately communicates peace, compassion and human support.',disadvantages:'The Pax root is crowded and may reduce trademark distinctiveness.',researchNotes:'Prior screening source: pax.readthedocs.io.'}),
    buildSeedCandidate({id:'VN-BR-0006',brandName:'Seravay',pronunciation:'seh-ra-vay',syllables:3,meaning:'A coined name inspired by serenity and forward movement.',tagline:'Confidence in every step.',commercialUsage:'Existing surname usage surfaced in preliminary public-web screening.',advantages:'Calm, premium sound suited to coordinated international care.',disadvantages:'Final spelling and three-syllable recall need testing.',researchNotes:'Prior screening source: forebears.io/surnames/seraviy.'}),
    buildSeedCandidate({id:'VN-BR-0007',brandName:'Merivow',pronunciation:'meh-ri-vow',syllables:3,meaning:'A coined blend inspired by merit and a commitment to patients.',tagline:'Committed to better care.',commercialUsage:'Limited preliminary web queries did not surface a clear exact healthcare match.',advantages:'Conveys merit, commitment and a formal service promise.',disadvantages:'The vow-based construction may feel artificial or less corporate to some audiences.'}),
    buildSeedCandidate({id:'VN-BR-0008',brandName:'Avowus',pronunciation:'a-vow-us',syllables:3,meaning:'Inspired by avow, meaning to declare openly; a creative story of transparent patient support.',tagline:'Care with conviction.',commercialUsage:'No clear exact healthcare business surfaced in limited preliminary public-web results.',advantages:'Strong transparency and accountability story.',disadvantages:'Pronunciation and word separation may be ambiguous.'}),
    buildSeedCandidate({id:'VN-BR-0009',brandName:'Ravaren',pronunciation:'ra-va-ren',syllables:3,meaning:'An invented institutional name with a calm, measured rhythm.',tagline:'Healthcare with humanity.',commercialUsage:'Exact fictional uses surfaced; no healthcare conflict was established, but distinctiveness needs further review.',advantages:'Balanced, formal and adaptable to a corporate identity.',disadvantages:'Fictional usage and three-syllable recall require testing.',researchNotes:'Prior screening source: worldanvil.com/w/raveran-jaydedeyes/a/ravaren-empire-article.'}),
    ...expandedCandidateData.map((item,index)=>{const key=item.n.toLowerCase(),com=EXPANDED_COM_AVAILABLE.has(key),india=EXPANDED_IN_AVAILABLE.has(key);return buildSeedCandidate({id:'VN-BR-'+String(index+10).padStart(4,'0'),brandName:item.n,pronunciation:item.p,syllables:item.s,meaning:item.m,acronym:item.a||'',origin:item.o||'Invented / contemporary',tagline:EXPANDED_TAGLINES[item.n[0]],domainStatus:com?'Available':'Unavailable',indiaDomainStatus:india?'Available':'Unavailable',commercialUsage:'Preliminary creative candidate. Exact-name company, healthcare, app-store and broader public-web usage screening remains pending.',advantages:'Purposeful international-healthcare story, corporate wordmark potential and a pronounceable structure for management testing.',disadvantages:com?'Consumer pronunciation, spelling and linguistic testing are still required before advancement.':'Exact .com was unavailable at the recorded check, so the candidate is retained as a creative reference but is excluded by the current eligibility gate.'})}),
    ...expandedCandidateData2.map((item,index)=>{const key=item.n.toLowerCase(),com=SECOND_COM_AVAILABLE.has(key),india=SECOND_IN_AVAILABLE.has(key);return buildSeedCandidate({id:'VN-BR-'+String(index+110).padStart(4,'0'),brandName:item.n,pronunciation:item.p,syllables:item.s,meaning:item.m,acronym:item.a||'',origin:item.o||'Invented / contemporary',tagline:EXPANDED_TAGLINES[item.n[0]],domainStatus:com?'Available':'Unavailable',indiaDomainStatus:india?'Available':'Unavailable',commercialUsage:'Second-round creative candidate. Exact-name company, healthcare, app-store and broader public-web usage screening remains pending.',advantages:'A more distinctive, longer construction intended to improve domain ownability while retaining an international healthcare story.',disadvantages:com?'Longer length requires management testing for memorability, pronunciation and spelling.':'Exact .com was unavailable at the recorded check, so the candidate is retained as a creative reference but is excluded by the current eligibility gate.'})}),
    ...expandedCandidateData3.map((item,index)=>buildSeedCandidate({id:'VN-BR-'+String(index+211).padStart(4,'0'),brandName:item.n,pronunciation:item.p,syllables:item.s,meaning:item.m,acronym:item.a||'',origin:item.o,tagline:EXPANDED_TAGLINES[item.letter],domainStatus:'Available',indiaDomainStatus:'Available',commercialUsage:'Third-round creative candidate. Both exact .com and exact .in were available in the recorded Namecheap check; company, healthcare, app-store and broader public-web usage screening remains pending.',advantages:'Distinctive international healthcare construction with both requested exact domains available at the recorded check.',disadvantages:'The longer coined construction requires management testing for pronunciation, spelling, memorability and cultural interpretation before advancement.',researchNotes:'Third-round dual-domain candidate; both requested extensions passed the real-time availability gate.'}))
  ];
  const seedCandidate=seedCandidates[0];

  const incoming=window.__VN_BRAND_DISCOVERY_PREVIEW_SEED__||{};
  const SEED_REVISION=5;
  const state={
    candidates:Array.isArray(incoming.candidates)&&incoming.candidates.length?incoming.candidates:[],seedRevision:Number(incoming.seedRevision)||0,
    view:incoming.view||'cards',search:'',status:'Active recommendations',initial:'All initials',domain:'All domain availability',sort:incoming.sort||'rank',activeId:incoming.activeId||'',
    previousRanks:incoming.previousRanks||{},selectedId:'',modal:'',rejectionAction:'',rejectionId:''
  };
  if(state.seedRevision<SEED_REVISION){
    const researchFields=['brandName','pronunciation','letters','syllables','meaning','acronym','origin','tagline','domain','domainStatus','registrar','price','currency','premiumDomain','domainVerificationDate','domainVerificationSource','indiaDomain','indiaDomainStatus','indiaRegistrar','indiaPrice','indiaCurrency','indiaPremiumDomain','indiaDomainVerificationDate','indiaDomainVerificationSource','commercialUsage','tmClasses','linguisticConcerns','advantages','disadvantages','researchNotes'];
    seedCandidates.forEach(seed=>{const existing=state.candidates.find(candidate=>candidate.id===seed.id||String(candidate.brandName).toLowerCase()===seed.brandName.toLowerCase());if(existing)researchFields.forEach(key=>existing[key]=seed[key]);else state.candidates.push(JSON.parse(JSON.stringify(seed)))});state.seedRevision=SEED_REVISION;
  }
  if(!state.candidates.length)state.candidates=seedCandidates.map(seed=>JSON.parse(JSON.stringify(seed)));
  state.candidates.forEach(normaliseCandidate);
  if(!state.activeId||!state.candidates.some(item=>item.id===state.activeId))state.activeId=state.candidates[0]?.id||'';

  function normaliseCandidate(candidate){
    candidate.scores=candidate.scores||{};candidate.scores.researcher=scoreSeed(candidate.scores.researcher);candidate.scores.management=scoreSeed(candidate.scores.management);
    candidate.comments=Array.isArray(candidate.comments)?candidate.comments:[];candidate.decisions=Array.isArray(candidate.decisions)?candidate.decisions:[];
    candidate.domainStatus=candidate.domainStatus||'Verification required';candidate.candidateStatus=candidate.candidateStatus||'Awaiting review';
    candidate.indiaDomain=candidate.indiaDomain||String(candidate.brandName||'').toLowerCase()+'.in';candidate.indiaDomainStatus=candidate.indiaDomainStatus||'Verification required';candidate.indiaCurrency=candidate.indiaCurrency||'USD';candidate.indiaPremiumDomain=candidate.indiaPremiumDomain||'Unknown';
    candidate.indianTm=candidate.indianTm||'Pending research';candidate.wipoTm=candidate.wipoTm||'Pending research';candidate.usptoTm=candidate.usptoTm||'Pending research';candidate.euipoTm=candidate.euipoTm||'Pending research';candidate.ukTm=candidate.ukTm||'Pending research';
    candidate.letters=Number(candidate.letters)||String(candidate.brandName||'').replace(/[^a-z]/gi,'').length;candidate.acceptablePrice=Boolean(candidate.acceptablePrice);
  }
  function ratingTotal(candidate,role){return criteria.reduce((sum,[key,,weight])=>sum+(Math.max(0,Math.min(5,Number(candidate.scores?.[role]?.[key])||0))/5)*weight,0)}
  function score(candidate){const research=ratingTotal(candidate,'researcher'),management=ratingTotal(candidate,'management'),hasManagement=criteria.some(([key])=>Number(candidate.scores.management[key])>0);return hasManagement?(research+management)/2:research}
  function trademarkValues(candidate){return [candidate.indianTm,candidate.wipoTm,candidate.usptoTm,candidate.euipoTm,candidate.ukTm]}
  function gate(candidate){
    if(trademarkValues(candidate).some(value=>value==='Conflict identified'))return{state:'fail',label:'Excluded · trademark conflict'};
    if(candidate.domainStatus==='Unavailable'||candidate.domainStatus==='Registered'||candidate.domainStatus==='Reserved')return{state:'fail',label:'Excluded · domain unavailable'};
    if(candidate.domainStatus!=='Available'||!candidate.acceptablePrice)return{state:'pending',label:'Pending · domain / price gate'};
    if(trademarkValues(candidate).some(value=>value==='Pending research'||value==='Potential similarity'))return{state:'pending',label:'Pending · trademark review'};
    return{state:'pass',label:'Eligible for final comparison'};
  }
  function persist(){
    const payload={candidates:state.candidates,seedRevision:state.seedRevision,view:state.view,sort:state.sort,activeId:state.activeId,previousRanks:state.previousRanks};
    parent.postMessage({type:'vn-brand-preview-state',value:JSON.stringify(payload)},'*');
  }
  function rankMap(){return Object.fromEntries([...state.candidates].sort((a,b)=>score(b)-score(a)||a.brandName.localeCompare(b.brandName)).map((item,index)=>[item.id,index+1]))}
  function captureRanks(){state.previousRanks=rankMap()}
  function formatMoney(value,currency){if(value===''||value==null)return'Price not recorded';const number=Number(value);return(Number.isFinite(number)?new Intl.NumberFormat('en-IN',{maximumFractionDigits:2}).format(number):esc(value))+' '+esc(currency||'')}
  function money(candidate){return formatMoney(candidate.price,candidate.currency)}
  function indiaMoney(candidate){return formatMoney(candidate.indiaPrice,candidate.indiaCurrency)}
  function activeCandidate(){return state.candidates.find(item=>item.id===state.activeId)||state.candidates[0]||null}
  function stampCandidate(candidate){candidate.lastUpdated=nowStamp();candidate.letters=String(candidate.brandName||'').replace(/[^a-z]/gi,'').length;candidate.brandScore=Number(score(candidate).toFixed(1))}
  function reviewed(candidate){return candidate.candidateStatus!=='Awaiting review'}
  function tmComplete(candidate){return trademarkValues(candidate).every(value=>['Screened — no conflict identified','Not applicable'].includes(value))}
  function tmPending(candidate){return trademarkValues(candidate).some(value=>['Pending research','Potential similarity'].includes(value))}
  function domainVerified(candidate){return Boolean(candidate.domainVerificationDate)&&Boolean(candidate.indiaDomainVerificationDate)&&!['Verification required','Unknown'].includes(candidate.domainStatus)&&!['Verification required','Unknown'].includes(candidate.indiaDomainStatus)}
  function domainAvailabilityMatch(candidate,filter){
    const comAvailable=candidate.domainStatus==='Available',indiaAvailable=candidate.indiaDomainStatus==='Available';
    if(filter==='.com available')return comAvailable;
    if(filter==='.in available')return indiaAvailable;
    if(filter==='Both .com and .in available')return comAvailable&&indiaAvailable;
    return true;
  }

  function shell(){return `
    <div class="bd-shell">
      <div class="bd-preview-banner"><div style="display:flex;align-items:center;gap:10px"><i class="bd-preview-dot"></i><div><b>Local implementation preview</b><span>Browser-local candidate data · no Supabase document or production record is being changed</span></div></div><button class="bd-btn subtle small" type="button" data-bd-action="reset-preview">Reset preview data</button></div>
      <div class="bd-dashboard" id="bdDashboard"></div>
      <div class="bd-toolbar">
        <input id="bdSearch" type="search" placeholder="Search name, meaning, domain, notes or candidate ID" aria-label="Search naming candidates">
        <select id="bdInitialFilter" aria-label="Filter by starting letter"><option>All initials</option><option>L</option><option>V</option><option>R</option><option>N</option><option>S</option><option>Other</option></select>
        <select id="bdStatusFilter" aria-label="Filter by candidate status"></select>
        <select id="bdDomainFilter" aria-label="Filter by domain status"></select>
        <select id="bdSort" aria-label="Sort naming candidates"><option value="rank">Highest score</option><option value="name">Brand name A–Z</option><option value="updated">Recently updated</option><option value="added">Recently added</option></select>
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
      ['Domain-verified candidates',c.filter(domainVerified).length,'Both .com and .in checked'],['Trademark research pending',c.filter(tmPending).length,'One or more registers open'],
      ['Trademark screening completed',c.filter(tmComplete).length,'All five registers screened'],['Final shortlist',c.filter(x=>x.candidateStatus==='Shortlisted').length,'Management shortlist'],
      ['Approved for visual identity',c.filter(x=>x.candidateStatus==='Visual identity requested').length,'Studio request active']
    ];
    document.getElementById('bdDashboard').innerHTML=metrics.map(([label,value,small])=>`<div class="bd-metric"><span>${label}</span><strong>${value}</strong><small>${small}</small></div>`).join('')+`<div class="bd-metric bd-progress-card"><span>Overall selection progress</span><strong>${progress}%</strong><small>${reviewedCount} of ${total} candidates reviewed</small><div class="bd-progress-track"><i style="width:${progress}%"></i></div></div>`;
  }
  function filteredCandidates(){
    const query=state.search.toLowerCase();let list=state.candidates.filter(candidate=>{
      const haystack=[candidate.id,candidate.brandName,candidate.pronunciation,candidate.meaning,candidate.domain,candidate.indiaDomain,candidate.researchNotes,candidate.managementFeedback,candidate.candidateStatus].join(' ').toLowerCase();
      const active=!['Not interested','Rejected permanently'].includes(candidate.candidateStatus);
      const initial=String(candidate.brandName||'').charAt(0).toUpperCase(),initialMatch=state.initial==='All initials'||(state.initial==='Other'?!['L','V','R','N','S'].includes(initial):initial===state.initial);
      return(!query||haystack.includes(query))&&initialMatch&&(state.status==='All statuses'||(state.status==='Active recommendations'&&active)||candidate.candidateStatus===state.status)&&domainAvailabilityMatch(candidate,state.domain);
    });
    list.sort((a,b)=>state.sort==='name'?a.brandName.localeCompare(b.brandName):state.sort==='updated'?String(b.lastUpdated).localeCompare(String(a.lastUpdated)):state.sort==='added'?String(b.dateAdded).localeCompare(String(a.dateAdded)):score(b)-score(a));
    return list;
  }
  function chip(label,tone=''){return`<span class="bd-chip ${tone}">${esc(label)}</span>`}
  function rankChange(candidate,currentRanks){const prior=Number(state.previousRanks[candidate.id]||currentRanks[candidate.id]),current=currentRanks[candidate.id],delta=prior-current;if(!delta)return'<span>No ranking change</span>';return`<span class="bd-rank-change ${delta>0?'up':'down'}">${delta>0?'▲':'▼'} ${Math.abs(delta)} place${Math.abs(delta)===1?'':'s'}</span>`}
  function actionButtons(candidate,compact=false,insideDetails=false){
    if(compact)return`<div class="actions"><button class="bd-btn subtle small" data-bd-action="details" data-id="${candidate.id}">Open</button><button class="bd-btn ghost small" data-bd-action="edit" data-id="${candidate.id}">Edit</button></div>`;
    return`<button class="bd-btn teal small" data-bd-decision="interested" data-id="${candidate.id}">Interested</button><button class="bd-btn subtle small" data-bd-decision="maybe" data-id="${candidate.id}">Maybe</button><button class="bd-btn ghost small" data-bd-decision="shortlist" data-id="${candidate.id}">Shortlist</button>${insideDetails?'':`<button class="bd-btn subtle small" data-bd-action="details" data-id="${candidate.id}">Review details</button>`}<button class="bd-btn subtle small" data-bd-decision="research" data-id="${candidate.id}">Further research</button><button class="bd-btn ghost small" data-bd-decision="visual" data-id="${candidate.id}">Visual identity</button><button class="bd-btn danger small" data-bd-decision="not_interested" data-id="${candidate.id}">Not interested</button><button class="bd-btn danger small" data-bd-decision="reject" data-id="${candidate.id}">Reject permanently</button>`;
  }
  function renderCard(candidate,ranks){const g=gate(candidate),s=score(candidate);return`<article class="bd-card" data-candidate="${candidate.id}">
    <div class="bd-card-head"><div><span class="bd-card-kicker">${esc(candidate.id)} · ${esc(candidate.candidateStatus)}</span><h3><button class="bd-name-link" type="button" data-bd-action="details" data-id="${candidate.id}" aria-label="Open ${esc(candidate.brandName||'candidate')} details">${esc(candidate.brandName||'Unnamed candidate')}</button></h3><span class="bd-card-pronunciation">${esc(candidate.pronunciation||'Pronunciation not recorded')} · ${candidate.letters||0} letters · ${candidate.syllables||0} syllables</span></div><div class="bd-score-orb">${s.toFixed(1)}<small>/ 100</small></div></div>
    <div class="bd-card-body"><p class="bd-story">${esc(candidate.meaning||'Brand story not recorded.')}</p><div class="bd-chip-row">${chip(candidate.origin||'Origin not recorded')}${chip(candidate.domainStatus,candidate.domainStatus==='Available'?'teal':'gold')}${chip(candidate.premiumDomain==='Yes'?'Premium domain':'Standard / unknown')}${tmComplete(candidate)?chip('Trademark screened','teal'):chip('Trademark open','gold')}</div>
    <div class="bd-domain-line"><div class="bd-domain-pair"><div><span>.COM</span><b>${esc(candidate.domain||'Exact .com not recorded')}</b><small>${esc(candidate.domainStatus)} · ${money(candidate)} · ${esc(candidate.registrar||'Registrar not recorded')}</small></div><div><span>.IN</span><b>${esc(candidate.indiaDomain||'Exact .in not recorded')}</b><small>${esc(candidate.indiaDomainStatus)} · ${indiaMoney(candidate)} · ${esc(candidate.indiaRegistrar||'Registrar not recorded')}</small></div></div><span class="bd-gate ${g.state}">${g.label}</span></div>
    <div class="bd-rank"><b>Rank ${ranks[candidate.id]} of ${state.candidates.length}</b>${rankChange(candidate,ranks)}</div></div><div class="bd-card-actions">${actionButtons(candidate)}</div></article>`}
  function renderTable(list,ranks){return`<div class="bd-table-wrap"><table class="bd-table"><thead><tr><th><button class="bd-sort" data-bd-sort="rank">Rank ↕</button></th><th><button class="bd-sort" data-bd-sort="name">Candidate ↕</button></th><th>Pronunciation</th><th>Domain</th><th>Domain status</th><th>Price</th><th>Trademark gate</th><th><button class="bd-sort" data-bd-sort="rank">Brand score ↕</button></th><th>Candidate status</th><th><button class="bd-sort" data-bd-sort="updated">Last updated ↕</button></th><th>Actions</th></tr></thead><tbody>${list.map(candidate=>{const g=gate(candidate);return`<tr><td><b>${ranks[candidate.id]}</b><br>${rankChange(candidate,ranks)}</td><td><span class="name">${esc(candidate.brandName)}</span><br><small>${esc(candidate.id)}</small></td><td>${esc(candidate.pronunciation||'—')}<br><small>${candidate.letters||0} letters · ${candidate.syllables||0} syllables</small></td><td>${esc(candidate.domain||'—')}<br><small>${esc(candidate.domainVerificationSource||'Source not recorded')}</small></td><td>${esc(candidate.domainStatus)}<br><span class="bd-gate ${g.state}">${g.label}</span></td><td>${money(candidate)}<br><small>${candidate.acceptablePrice?'Approved price':'Price gate open'}</small></td><td>${tmComplete(candidate)?'Completed':tmPending(candidate)?'Pending':'Review findings'}<br><small>${esc(candidate.tmClasses||'Classes not recorded')}</small></td><td><b>${score(candidate).toFixed(1)}</b> / 100</td><td>${esc(candidate.candidateStatus)}</td><td>${esc(String(candidate.lastUpdated||'').slice(0,10))}</td><td>${actionButtons(candidate,true)}</td></tr>`}).join('')}</tbody></table></div>`}
  function renderTable(list,ranks){return`<div class="bd-table-wrap"><table class="bd-table"><colgroup><col class="rank"><col class="candidate"><col class="domain"><col class="trademark"><col class="decision"><col class="actions"></colgroup><thead><tr><th><button class="bd-sort" data-bd-sort="rank">Rank ↕</button></th><th><button class="bd-sort" data-bd-sort="name">Candidate ↕</button></th><th>.com and .in availability</th><th>Trademark screening</th><th><button class="bd-sort" data-bd-sort="rank">Score and status ↕</button></th><th>Actions</th></tr></thead><tbody>${list.map(candidate=>{const g=gate(candidate),trademarkLabel=tmComplete(candidate)?'Screening completed':tmPending(candidate)?'Research pending':'Review findings';return`<tr><td><span class="cell-label">Rank</span><span class="table-score">${ranks[candidate.id]}</span>${rankChange(candidate,ranks)}</td><td><button class="name bd-name-link" type="button" data-bd-action="details" data-id="${candidate.id}" aria-label="Open ${esc(candidate.brandName)} details">${esc(candidate.brandName)}</button><span class="cell-strong">${esc(candidate.id)}</span><span class="cell-meta">${esc(candidate.pronunciation||'Pronunciation not recorded')}<br>${candidate.letters||0} letters · ${candidate.syllables||0} syllables<br>Updated ${esc(String(candidate.lastUpdated||'').slice(0,10))}</span></td><td><span class="cell-label">Exact .com</span><span class="cell-strong">${esc(candidate.domain||'Not recorded')}</span><span class="cell-meta">${esc(candidate.domainStatus)} · ${money(candidate)}<br>Checked ${esc(candidate.domainVerificationDate||'date not recorded')}</span><span class="cell-label domain-secondary">Exact .in</span><span class="cell-strong">${esc(candidate.indiaDomain||'Not recorded')}</span><span class="cell-meta">${esc(candidate.indiaDomainStatus)} · ${indiaMoney(candidate)}<br>Checked ${esc(candidate.indiaDomainVerificationDate||'date not recorded')}</span><span class="bd-gate ${g.state}">${g.label}</span></td><td><span class="cell-strong">${trademarkLabel}</span><span class="cell-meta">India: ${esc(candidate.indianTm)}<br>WIPO: ${esc(candidate.wipoTm)}<br>Classes: ${esc(candidate.tmClasses||'Not recorded')}</span></td><td><span class="cell-label">Weighted score</span><span class="table-score">${score(candidate).toFixed(1)}</span><span class="cell-meta">Researcher ${ratingTotal(candidate,'researcher').toFixed(1)} · Management ${ratingTotal(candidate,'management').toFixed(1)}</span><span class="cell-status">${esc(candidate.candidateStatus)}</span></td><td>${actionButtons(candidate,true)}</td></tr>`}).join('')}</tbody></table></div>`}
  function renderRegister(){
    const list=filteredCandidates(),ranks=rankMap(),container=document.getElementById('bdRegister');
    document.getElementById('bdResultSummary').textContent=`Showing ${list.length} of ${state.candidates.length} candidates · not-interested and permanently rejected names are excluded from active recommendations but remain available in history filters.`;
    container.innerHTML=!list.length?'<div class="bd-empty"><b>No candidates match these filters</b><p>Clear the search or change the status and domain filters.</p></div>':state.view==='table'?renderTable(list,ranks):`<div class="bd-cards">${list.map(candidate=>renderCard(candidate,ranks)).join('')}</div>`;
    document.querySelectorAll('[data-bd-view]').forEach(button=>button.classList.toggle('active',button.dataset.bdView===state.view));
    const hasUndo=state.candidates.some(candidate=>candidate.decisions?.length);document.getElementById('bdUndo').disabled=!hasUndo;
  }
  function scoreBars(candidate){const hasManagement=criteria.some(([key])=>Number(candidate.scores.management[key])>0);return criteria.map(([key,label])=>{const researcher=Number(candidate.scores.researcher[key])||0,management=Number(candidate.scores.management[key])||0,value=hasManagement?(researcher+management)/2:researcher;return`<div class="bd-bar" data-score-bar="${key}"><span>${esc(label)}</span><div class="bd-bar-track"><i style="width:${Math.max(0,Math.min(5,value))/5*100}%"></i></div><b>${value.toFixed(1)}</b></div>`}).join('')}
  function scoringMarkup(candidate){return`<div class="bd-section-head"><div><h3>Automatic candidate scoring</h3><p>Creative scores are subjective branding assessments, not measured consumer research. Domain availability and acceptable pricing are mandatory gates; trademark conflicts exclude a candidate regardless of score.</p></div></div>
      <div class="bd-score-layout"><div class="bd-score-panel"><div class="bd-score-head"><span>Criterion / weight</span><span>Researcher rating</span><span></span><span>Management rating</span><span></span></div>${criteria.map(([key,label,weight])=>`<div class="bd-score-row"><div class="bd-score-label"><b>${label}</b><small>${weight}% weight</small></div><input aria-label="${esc(label)} researcher rating" type="range" min="0" max="5" step="0.1" value="${candidate.scores.researcher[key]}" data-score-role="researcher" data-score-key="${key}"><output>${Number(candidate.scores.researcher[key]).toFixed(1)}</output><input aria-label="${esc(label)} management rating" type="range" min="0" max="5" step="0.1" value="${candidate.scores.management[key]}" data-score-role="management" data-score-key="${key}"><output>${Number(candidate.scores.management[key]).toFixed(1)}</output></div>`).join('')}</div>
      <aside class="bd-score-summary"><div class="bd-score-total"><span>Combined weighted score</span><strong data-live-score-total>${score(candidate).toFixed(1)}</strong><small>Researcher <span data-live-researcher>${ratingTotal(candidate,'researcher').toFixed(1)}</span> · Management <span data-live-management>${ratingTotal(candidate,'management').toFixed(1)}</span></small></div><div class="bd-domain-line"><div><b>Eligibility gate</b><small>Domain + price + trademark screening</small></div><span class="bd-gate ${gate(candidate).state}">${gate(candidate).label}</span></div><div class="bd-bars">${scoreBars(candidate)}</div></aside></div>`}
  function previewMarkup(candidate){const name=esc(candidate.brandName||'Candidate'),tagline=esc(candidate.tagline||'International healthcare, thoughtfully coordinated'),initials=esc(slug(candidate.brandName).toUpperCase());return`<div class="bd-section-head"><div><h3>Brand identity preview studio</h3><p>Conceptual previews help management compare tone and application. They are not finished identity assets, trademark opinions or consumer-test results.</p></div><button class="bd-btn ghost small" data-bd-decision="visual" data-id="${candidate.id}">Request visual identity</button></div>
      <div class="bd-preview-canvas">
        <div class="bd-mock"><span class="bd-mock-label">Uppercase corporate wordmark · light</span><div class="bd-wordmark">${name.toUpperCase()}</div><div class="bd-subline">${tagline}</div></div>
        <div class="bd-mock dark"><span class="bd-mock-label">Lowercase wordmark · dark</span><div class="bd-wordmark lower">${name.toLowerCase()}</div><div class="bd-subline">${tagline}</div></div>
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
    state.modal='form';state.selectedId=candidate?.id||'';const host=document.getElementById('bdModalHost');host.innerHTML=`<div class="bd-overlay"><section class="bd-modal" role="dialog" aria-modal="true"><div class="bd-modal-head"><div><span>${candidate?'Edit controlled record':'New naming candidate'}</span><h3>${candidate?esc(candidate.brandName):'Add candidate'}</h3></div><button class="bd-close" data-bd-action="close-modal" aria-label="Close">×</button></div><form class="bd-form" id="bdCandidateForm"><div class="bd-modal-body">${formGroups.map(group=>`<section class="bd-form-section"><h4>${group.title}</h4><div class="bd-form-grid">${group.fields.map(field=>inputFor(field,candidate||{})).join('')}</div></section>`).join('')}</div><div class="bd-modal-actions"><button class="bd-btn subtle" type="button" data-bd-action="close-modal">Cancel</button><button class="bd-btn" type="submit">${candidate?'Save changes':'Add candidate'}</button></div></form></section></div>`;
    const nameInput=host.querySelector('[name=brandName]'),lettersInput=host.querySelector('[name=letters]');nameInput?.addEventListener('input',()=>{lettersInput.value=nameInput.value.replace(/[^a-z]/gi,'').length});host.querySelector('input,select,textarea')?.focus();
  }
  function renderHistory(candidate){return(candidate.decisions||[]).slice().reverse().map(item=>`<div class="bd-history-item"><time>${esc(new Date(item.at).toLocaleString())}</time><div><b>${esc(item.from)} → ${esc(item.to)}</b>${item.reasons?.length?`<br>${esc(item.reasons.join(', '))}`:''}${item.note?`<br>${esc(item.note)}`:''}</div></div>`).join('')||'<p style="color:var(--bd-muted);font-size:10px">No decision history yet.</p>'}
  function openDetails(candidate){
    state.modal='details';state.selectedId=candidate.id;state.activeId=candidate.id;const host=document.getElementById('bdModalHost'),g=gate(candidate);host.innerHTML=`<div class="bd-overlay"><section class="bd-modal bd-candidate-modal" role="dialog" aria-modal="true" aria-labelledby="bdCandidateTitle"><div class="bd-modal-head"><div><span>${esc(candidate.id)} · controlled candidate record</span><h3 id="bdCandidateTitle">${esc(candidate.brandName)}</h3><small>${esc(candidate.pronunciation||'Pronunciation not recorded')} · ${candidate.letters||0} letters · ${candidate.syllables||0} syllables</small></div><button class="bd-close" data-bd-action="close-modal" aria-label="Close">×</button></div><div class="bd-modal-body"><div class="bd-candidate-summary"><div class="bd-domain-line"><div><b>Weighted score <span data-live-score-total>${score(candidate).toFixed(1)}</span> / 100</b><small>Subjective branding assessment · Researcher <span data-live-researcher>${ratingTotal(candidate,'researcher').toFixed(1)}</span> · Management <span data-live-management>${ratingTotal(candidate,'management').toFixed(1)}</span></small></div><span class="bd-gate ${g.state}">${g.label}</span></div><div class="bd-modal-decisions">${actionButtons(candidate,false,true)}</div></div><section class="bd-modal-section"><div class="bd-section-head"><div><h3>Candidate research record</h3><p>Complete naming, domain, trademark, linguistic and management evidence.</p></div></div><div class="bd-detail-grid">${detailFields.map(([key,label,cls])=>`<div class="bd-detail ${cls||''}"><span>${label}</span><p>${esc(key==='price'?money(candidate):key==='indiaPrice'?indiaMoney(candidate):candidate[key]||'Not recorded')}</p></div>`).join('')}</div></section><section class="bd-modal-section">${scoringMarkup(candidate)}</section><section class="bd-modal-section">${previewMarkup(candidate)}</section><section class="bd-form-section"><h4>Decision history</h4><div class="bd-history">${renderHistory(candidate)}</div></section><section class="bd-form-section"><h4>Management comments</h4><div class="bd-comment-list">${candidate.comments.map(comment=>`<div class="bd-comment">${esc(comment.text)}<small>${esc(new Date(comment.at).toLocaleString())}</small></div>`).join('')||'<p style="color:var(--bd-muted);font-size:10px">No comments recorded.</p>'}</div><div class="bd-comment-box"><textarea id="bdCommentText" placeholder="Add a detailed management or research comment"></textarea><button class="bd-btn" data-bd-action="add-comment" data-id="${candidate.id}">Add comment</button></div></section></div><div class="bd-modal-actions"><button class="bd-btn danger" data-bd-action="remove" data-id="${candidate.id}">Delete candidate</button><button class="bd-btn ghost" data-bd-action="edit" data-id="${candidate.id}">Edit record</button><button class="bd-btn" data-bd-action="close-modal">Done</button></div></section></div>`;
    host.querySelector('.bd-close')?.focus();
  }
  function openRejection(candidate,action){
    state.modal='rejection';state.rejectionId=candidate.id;state.rejectionAction=action;document.getElementById('bdModalHost').innerHTML=`<div class="bd-overlay"><section class="bd-modal" style="width:min(720px,100%)" role="dialog" aria-modal="true"><div class="bd-modal-head"><div><span>Decision rationale</span><h3>${action==='reject'?'Reject permanently':'Mark not interested'} · ${esc(candidate.brandName)}</h3></div><button class="bd-close" data-bd-action="close-modal" aria-label="Close">×</button></div><div class="bd-modal-body"><p style="color:var(--bd-muted);font-size:11px">Select one or more reasons. The candidate will remain in history but will be excluded from active recommendations when the active filter is used.</p><div class="bd-reason-grid">${rejectionReasons.map(reason=>`<label><input type="checkbox" name="bdReason" value="${esc(reason)}">${esc(reason)}</label>`).join('')}</div><div class="bd-form" style="margin-top:12px"><label><span>Decision note</span><textarea id="bdRejectionNote" placeholder="Add context for future naming research"></textarea></label></div></div><div class="bd-modal-actions"><button class="bd-btn subtle" data-bd-action="close-modal">Cancel</button><button class="bd-btn danger" data-bd-action="confirm-rejection">Record decision</button></div></section></div>`;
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
    const fields=detailFields.map(([key,label])=>[key,label]),rows=[fields.map(([,label])=>label),...state.candidates.map(candidate=>fields.map(([key])=>key==='price'?money(candidate):key==='indiaPrice'?indiaMoney(candidate):candidate[key]??''))];
    const csv=rows.map(row=>row.map(value=>'"'+String(value).replace(/"/g,'""')+'"').join(',')).join('\r\n'),url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'})),link=document.createElement('a');link.href=url;link.download='Varada_Nexus_Brand_Naming_Register_'+nowDate()+'.csv';link.click();setTimeout(()=>URL.revokeObjectURL(url),500);
  }
  function resetPreview(){if(!confirm('Reset all browser-local Brand Discovery preview data to the complete researched candidate bank?'))return;state.candidates=seedCandidates.map(candidate=>JSON.parse(JSON.stringify(candidate)));state.seedRevision=SEED_REVISION;state.activeId=state.candidates[0].id;state.previousRanks={};persist();renderAll()}

  root.innerHTML=shell();
  const initialFilter=document.getElementById('bdInitialFilter'),statusFilter=document.getElementById('bdStatusFilter'),domainFilter=document.getElementById('bdDomainFilter');
  initialFilter.value=state.initial;statusFilter.innerHTML='<option>Active recommendations</option><option>All statuses</option>'+candidateStatuses.map(value=>`<option>${value}</option>`).join('');statusFilter.value=state.status;domainFilter.setAttribute('aria-label','Filter by .com and .in availability');domainFilter.innerHTML='<option>All domain availability</option><option>.com available</option><option>.in available</option><option>Both .com and .in available</option>';domainFilter.value=state.domain;document.getElementById('bdSort').value=state.sort;
  document.getElementById('bdSearch').addEventListener('input',event=>{state.search=event.target.value.trim();renderRegister()});initialFilter.addEventListener('change',event=>{state.initial=event.target.value;renderRegister()});statusFilter.addEventListener('change',event=>{state.status=event.target.value;renderRegister()});domainFilter.addEventListener('change',event=>{state.domain=event.target.value;renderRegister()});document.getElementById('bdSort').addEventListener('change',event=>{state.sort=event.target.value;persist();renderRegister()});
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
