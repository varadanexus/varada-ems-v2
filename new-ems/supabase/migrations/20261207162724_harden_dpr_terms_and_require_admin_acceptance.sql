-- Harden the DPR access agreements, establish company ownership of contributor
-- work product, and require Prudhvi to complete the same acceptance workflow.

begin;

update public.international_healthcare_dpr_agreement_versions
set is_active = false
where is_active;

with new_versions(agreement_kind, version, title, body_text) as (
  values
  (
    'confidentiality',
    '2026-12-07-v2',
    'Confidentiality, Work Product and DPR Access Agreement',
    $confidentiality$
1. Parties, consideration and protected purpose
This agreement is between Varada Nexus Private Limited (the “Company”) and the individual user identified in the access invitation (the “User”). In consideration of the User’s authorised access to the International Healthcare Detailed Project Report and related systems, the User’s engagement or continued engagement where applicable, compensation paid or payable under any separate engagement, and other good and valuable consideration, receipt and sufficiency of which are acknowledged, the User accepts this agreement. Access is personal, limited, revocable and granted only to perform duties expressly assigned by the Company (the “Permitted Purpose”). This agreement supplements, and does not replace, any employment, consultancy, vendor, data-processing, intellectual-property or other agreement with the Company.

2. Confidential Information and exclusions
“Confidential Information” means all non-public information disclosed, observed, accessed, generated or derived in connection with the Company, the DPR or the International Healthcare project, in any form and whether or not marked confidential. It includes strategies, business plans, market and country analysis, financial models, budgets, pricing, margins, forecasts, hospital and vendor information, negotiations, terms, patient and prospect information, leads, partner and employee information, operating procedures, templates, source material, software, credentials, security design, databases, prompts, AI-assisted outputs, research, notes, communications, screenshots, downloads, analytics, audit records, trade secrets, know-how, and all copies, extracts, summaries and derivatives.

Confidential Information does not include information that the User proves by contemporaneous written records: (a) was lawfully known without confidentiality duty before disclosure by the Company; (b) becomes public without breach by the User or another person owing a duty; (c) is received lawfully from a third party without confidentiality duty; or (d) is independently developed without use of or reference to Company information. A combination is not excluded merely because individual elements are public.

3. Permitted use and minimum access
The User shall use Confidential Information solely for the Permitted Purpose, only for the period and role authorised, and only through Company-approved systems, devices, accounts and channels. The User shall follow least-privilege and need-to-know handling, protect credentials and devices, prevent access by household members or other third parties, maintain accurate project records, and comply with all assigned view, edit, print, download, export and sharing restrictions. No access right is transferable, sublicensable or shared.

4. Prohibited handling and security duties
Unless the Company gives specific prior written approval, the User shall not disclose, forward, publish, sell, license, exploit, scrape, bulk-export, print, download, photograph, screen-record, screenshot, copy, transcribe, translate, reverse engineer, decompile, remove watermarks from, bypass controls for, or create an external repository of Confidential Information. The User shall not upload Company information to personal email, consumer cloud storage, public or unapproved AI systems, messaging services, source-code repositories or removable media. The User shall not share an account, reuse credentials, evade monitoring, introduce malicious code, conceal activity, or assist another person to do any prohibited act.

The User shall immediately notify the Company of suspected loss, compromise, unauthorised access, mistaken disclosure, legal demand or security incident; preserve relevant evidence; cooperate with containment and investigation; and take no action that destroys or alters evidence.

5. Legally compelled disclosure
If disclosure is required by law, court or competent authority, the User shall, to the extent legally permitted, give the Company prompt written notice before disclosure, cooperate in seeking confidential treatment or protective relief, and disclose only the minimum legally required portion. No disclosure to an adviser is permitted unless the adviser is bound by an adequate confidentiality duty and the disclosure is necessary for independent advice concerning this agreement.

6. Personal, medical and regulated information
Patient, prospect, employee, hospital, partner and other personal information may be processed only for a documented authorised purpose, in accordance with Company instructions and applicable privacy, medical-confidentiality and security requirements. The User shall not make an independent decision to collect, disclose, transfer, retain or repurpose such information. The DPR is a planning and project-control system and is not a substitute for clinical, legal, tax, regulatory, hospital or data-protection advice.

7. Company Work Product and present assignment
“Work Product” means every contribution, deliverable, edit, comment, correction, annotation, research item, market analysis, financial model, formula, calculation, dataset, taxonomy, workflow, SOP, checklist, template, presentation, text, translation, design, graphic, brand element, database structure, software, source code, configuration, prompt, AI-assisted output, invention, discovery, improvement, concept reduced to material form, documentation and derivative work that the User, alone or with others, creates, develops, selects, arranges, records or contributes specifically for the DPR or International Healthcare project, within assigned duties, using Company resources or Confidential Information, or at the Company’s request.

The User agrees that all Work Product shall be exclusively owned by the Company from creation. To the extent any right does not vest automatically, the User hereby irrevocably assigns to the Company, by present assignment of existing rights and present assignment of rights in future Work Product effective immediately upon creation, all worldwide right, title and interest in and to the Work Product, including all copyright and neighbouring rights, database rights, design rights, patent and invention rights, rights in know-how and confidential information, and all rights to apply for, register, prosecute, maintain, enforce, license, commercialise, reproduce, adapt, translate, modify, combine, distribute, communicate, publish, display, perform and otherwise exploit the Work Product in every medium and mode now known or later developed.

The assignment is worldwide, exclusive, transferable and sublicensable, continues for the complete duration of each assigned right including renewals, revivals and extensions, and does not lapse through non-use; the Company may exercise the assigned rights at any time. The consideration for the assignment is the access, engagement compensation where applicable, and other consideration identified in section 1. No additional royalty is payable except a royalty that applicable law does not permit the User to waive. The User shall promptly disclose Work Product, deliver editable source materials, and sign reasonable further documents required to evidence, perfect, register or enforce Company ownership.

To the maximum extent permitted by law, the User waives and agrees not to assert moral rights or similar rights in the Work Product and consents to Company editing, adaptation, combination, completion, publication or non-publication and decisions concerning attribution. Where a right cannot be assigned or waived, the User grants the Company an exclusive, irrevocable, perpetual, worldwide, transferable, sublicensable, fully paid licence to exercise that right to the maximum lawful extent.

8. Background materials and third-party rights
The User shall not incorporate pre-existing or third-party material into Work Product without prior written approval and a written record of the applicable licence. Any User-owned background material must be specifically identified to the Company in writing before incorporation. If approved background material is incorporated, the User grants the Company a perpetual, irrevocable, worldwide, transferable, sublicensable, fully paid licence to use, modify, reproduce, distribute and exploit it as part of or in connection with the Work Product. The User represents that contributions are authorised, do not knowingly infringe third-party rights, and do not include confidential information belonging to another person. Use of AI or automated tools requires prior approval and compliance with Company instructions; the User remains responsible for provenance, accuracy, confidentiality and rights clearance.

9. No residual licence; return, deletion and certification
Except for the limited revocable access needed for the Permitted Purpose, no licence or ownership is granted to the User. On request, role change, suspension or termination, the User shall immediately stop access and use; return Company property; permanently delete all Company information and Work Product from locations under the User’s control, including caches and synchronised copies, except where law requires retention; and, if requested, certify completion in writing. Lawfully retained material remains protected and may not be used for another purpose.

10. Monitoring, electronic acceptance and evidence
The User understands that authentication, invitation activity, entries, views, edits, saves, exports, downloads, printing, administrative actions and agreement events may be logged for access control, compliance, investigation and audit. A separate notice and affirmative consent govern the collection of the live face-presence image, device location, server-observed IP address, browser details and related signing evidence. Face presence is not facial recognition and is not matched against an identity database.

The User intends the typed full name, separately drawn signature, affirmative checkbox, authenticated session, server timestamp, agreement version and cryptographic hashes to form an electronic record of acceptance. This record is evidence of assent; the system does not represent that the drawn signature is a government-issued digital-signature certificate or Aadhaar eSign. The Company may preserve and produce the agreement and associated records as permitted by law.

11. Duration and survival
These duties apply from first access or disclosure. Confidentiality and non-use duties continue while information remains non-public or protected as a trade secret, and for any longer period required by law or a separate agreement. Work Product ownership, assignment, return/deletion, evidence, remedies and provisions intended by their nature to survive remain effective after access or engagement ends.

12. Breach, remedies and responsibility
The Company may suspend or terminate access immediately on suspected breach. The User acknowledges that unauthorised disclosure, copying, diversion or misuse may cause harm not adequately repairable by money alone. Subject to applicable law, the Company may seek preservation and return of information, injunction or protective relief, specific performance, compensation for proven loss, recovery of improperly obtained benefit, and other available remedies. The User is responsible, to the extent permitted by law, for direct loss, third-party claims and reasonable enforcement costs caused by the User’s fraud, wilful misconduct, knowing infringement or material unauthorised disclosure. Remedies are cumulative and delay in enforcement is not a waiver.

13. Law, severability, entire terms and informed acceptance
Indian law governs. Courts of competent jurisdiction at Rajamahendravaram, Andhra Pradesh shall have jurisdiction, subject to mandatory law. If any provision is invalid or unenforceable, it shall be limited or severed only to the minimum extent required and the remainder shall continue. No term prevents lawful reporting to a regulator or law-enforcement authority, protected whistleblowing, exercise of a non-waivable right, or obtaining independent legal advice. Changes must be recorded in a later agreement version accepted by the User; continued access alone does not replace required re-acceptance. The User confirms that the complete agreement was displayed, could be reviewed before signing, was understood, and was accepted voluntarily after an opportunity to ask questions and obtain independent advice.
$confidentiality$
  ),
  (
    'restricted_use',
    '2026-12-07-v2',
    'Restricted Use, Conflict, Non-Diversion and Relationship Protection Agreement',
    $restricted$
1. Purpose and lawful construction
This agreement protects Varada Nexus Private Limited (the “Company”) against misuse of its confidential information, Work Product, opportunities, systems and project relationships. It is not intended to impose a blanket post-engagement prohibition on the User’s lawful profession, employment, trade or business. Every restriction must be read only to the maximum extent permitted by applicable law, including section 27 of the Indian Contract Act, 1872. The enforceability of one restriction does not determine the enforceability of the Company’s separate confidentiality, intellectual-property, conflict, non-diversion or return-of-property rights.

2. Definitions
“Project” means the Varada Nexus International Healthcare DPR and all related planning, validation, hospital, patient, partner, vendor, marketing, technology, finance and operating activity. “Protected Relationship” means a patient, prospect, hospital, clinic, clinician, employee, consultant, vendor, investor, referrer, channel partner or other counterparty first introduced to the User through the Project or with whom the User had material Project contact or obtained material non-public information. “Project Opportunity” means a transaction, lead, collaboration, mandate or commercial opportunity identified, developed, funded, negotiated or pursued by the Company through the Project. “Competitive Activity” means medical-tourism, international-patient facilitation or a materially similar service directed to the same Project opportunity or Protected Relationship.

3. Strict in-engagement conflict and competitive-use restriction
While the User has access to the DPR or is assigned, employed, retained or otherwise engaged on the Project, the User shall not, directly or indirectly, without the Company’s prior written approval: (a) establish, own, operate, finance, advise, assist or provide services to a Competitive Activity that conflicts with assigned duties; (b) use Company time, systems, funds, Work Product, Confidential Information or relationships for another venture; (c) divert or attempt to divert a Project Opportunity or Protected Relationship; (d) receive an undisclosed personal benefit, referral fee, commission, kickback or side payment connected with the Project; (e) conceal an actual, potential or perceived conflict; or (f) cause another person to do any of those acts. The User shall promptly disclose conflicts in writing and comply with the Company’s written mitigation decision.

4. Continuing prohibition on misuse
After access or engagement ends, the User remains prohibited from using, disclosing or relying on Company trade secrets, confidential know-how, Work Product, patient or prospect data, hospital or partner terms, pricing, strategy, software, workflows, templates, unpublished research or other protected information to compete, solicit, divert, circumvent or benefit any person. This is a continuing confidentiality, ownership and misuse restriction, not a restraint on work performed without Company information or relationships.

5. Targeted non-solicitation, non-interference and non-circumvention
During Project access and, only to the extent enforceable under applicable law, for twelve months after access or engagement ends, the User shall not use Company Confidential Information or Project-derived influence to: (a) knowingly solicit or divert a Protected Relationship for a Competitive Activity; (b) induce a Protected Relationship to terminate, reduce, breach or materially alter an existing or actively negotiated relationship with the Company; (c) bypass or circumvent the Company in a Project Opportunity introduced, developed or negotiated through the Company; (d) redirect a Company lead, patient journey, hospital pathway, referral channel or vendor arrangement; or (e) assist another person to do so.

This section does not prohibit general advertising not targeted through Company information, accepting unsolicited lawful employment, conducting business independently sourced without Company information, or maintaining a relationship documented as pre-existing before Project access. The Company bears the burden of establishing the protected information, relationship or opportunity relied upon.

6. No cloning or unauthorised reuse
The User shall not reproduce, adapt or deploy the DPR’s protected expression, Work Product, non-public structure, calculations, SOPs, access design, templates, brand assets, software, data organisation or confidential operating system for another person or venture. Nothing in this section claims ownership of general skill, experience, public information or an abstract idea that is not legally protectable; it prohibits copying or use of Company-owned or confidential material.

7. Duty to disclose, preserve and cooperate
The User shall promptly disclose any approach, request, offer or activity that could create a conflict, diversion or circumvention risk; shall not delete, conceal or alter relevant records; and shall reasonably cooperate with an investigation, containment step, transition or lawful preservation request. The User shall provide an accurate handover of Project contacts, status, records and Company property when access or engagement changes.

8. No authority or holding out
Unless separately authorised in writing, the User may not bind the Company, quote final terms, promise clinical outcomes, make regulatory or investment representations, accept money for the Company, appoint sub-agents, or present a personal venture as affiliated with or endorsed by the Company. All goodwill arising from authorised use of Company names, marks and relationships belongs to the Company.

9. Duration and access consequences
The in-engagement restrictions apply for the entire period of DPR access or Project engagement. The continuing misuse, ownership, confidentiality, return, evidence and remedy provisions survive as stated in the Confidentiality, Work Product and DPR Access Agreement. The Company may immediately restrict or suspend access while investigating a reasonable concern and may revoke access for breach or risk.

10. Remedies
The User acknowledges that diversion, circumvention and misuse of confidential information or Work Product may cause difficult-to-measure harm. Subject to applicable law, the Company may seek preservation and return of information, injunction or protective relief, specific performance of confidentiality and ownership duties, an account or recovery of improperly obtained benefit, compensation for proven loss, and other available relief. No clause predetermines a penalty or waives a court’s authority to determine lawful relief.

11. Severability and no unlawful restraint
Each obligation is separate. If a court finds a duration, activity, relationship or other part invalid or unenforceable, that part shall be severed or limited only where the law permits, without expanding any restriction or invalidating lawful confidentiality, Work Product, conflict, non-diversion, non-interference, non-circumvention or property-protection duties. Nothing prevents lawful competition based solely on the User’s general skill, experience and public information, protected whistleblowing, regulatory reporting or exercise of a non-waivable right.

12. Law, complete record and informed acceptance
Indian law governs. Courts of competent jurisdiction at Rajamahendravaram, Andhra Pradesh shall have jurisdiction, subject to mandatory law. This agreement is displayed and signed separately from the confidentiality and Work Product agreement. The User intends the typed full name, drawn signature, affirmative confirmation, authenticated session, server timestamp, version and cryptographic hashes to evidence voluntary acceptance. The User confirms adequate opportunity to read the complete agreement, ask questions and obtain independent advice before signing.
$restricted$
  )
)
insert into public.international_healthcare_dpr_agreement_versions
  (agreement_kind, version, title, body_text, body_sha256, is_active)
select agreement_kind, version, title, body_text,
  encode(extensions.digest(convert_to(body_text, 'UTF8'), 'sha256'), 'hex'),
  true
from new_versions;

-- A pending invitation must take precedence over protected-administrator bypass.
-- Keep the existing, narrowly validated RPC, but change the two exact clauses
-- needed for administrator re-acceptance and a non-duplicated access list.
do $migration$
declare
  function_ddl text;
  status_bypass text := '    if is_admin then return jsonb_build_object(''onboarding_required'',false); end if;';
  protected_admin_select text := 'from public.app_users au where lower(trim(au.email)) in (''prudhvi@varadanexus.com'',''admin@varadanexus.com'') and au.deleted_at is null';
begin
  select pg_get_functiondef('public.international_healthcare_dpr_signed_api(text,text,jsonb)'::regprocedure)
  into function_ddl;

  if strpos(function_ddl, status_bypass) = 0 then
    raise exception 'Expected administrator status bypass was not found';
  end if;
  function_ddl := replace(
    function_ddl,
    status_bypass,
    '    -- Pending agreement invitations also apply to protected administrators.'
  );

  if strpos(function_ddl, protected_admin_select) = 0 then
    raise exception 'Expected protected-administrator access-list clause was not found';
  end if;
  function_ddl := replace(
    function_ddl,
    protected_admin_select,
    protected_admin_select || ' and not exists (select 1 from public.international_healthcare_dpr_invitations pi where pi.user_id=au.id and pi.status<>''superseded'')'
  );

  execute function_ddl;
end;
$migration$;

revoke all on function public.international_healthcare_dpr_signed_api(text,text,jsonb) from public;
grant execute on function public.international_healthcare_dpr_signed_api(text,text,jsonb) to anon, authenticated, service_role;

-- Require Prudhvi to personally accept v2 on the next authenticated DPR entry.
update public.international_healthcare_dpr_invitations i
set status='superseded', updated_at=clock_timestamp()
from public.app_users u
where i.user_id=u.id
  and lower(trim(u.email))='prudhvi@varadanexus.com'
  and i.status in ('pending','opened');

with prudhvi as (
  select id, display_name, phone, lower(trim(email)) email
  from public.app_users
  where lower(trim(email))='prudhvi@varadanexus.com'
    and status='active'
    and coalesce(is_locked,false)=false
    and deleted_at is null
  limit 1
), created as (
  insert into public.international_healthcare_dpr_invitations
    (user_id,full_name,mobile,email,designation,access_level,can_print,can_download,
     access_expires_at,invite_token_hash,invited_by,status)
  select id, trim(display_name), trim(phone), email, 'Founder & Chairman', 'admin', true, true,
    null, encode(extensions.digest(extensions.gen_random_bytes(32),'sha256'),'hex'), null, 'pending'
  from prudhvi
  returning id,user_id,email,designation,access_level
)
insert into public.international_healthcare_dpr_audit_events
  (invitation_id,actor_user_id,event_type,event_detail)
select id,null,'agreement_reacceptance_required',
  jsonb_build_object('email',email,'designation',designation,'access_level',access_level,
    'agreement_version','2026-12-07-v2','source','terms_hardening_rollout')
from created;

comment on table public.international_healthcare_dpr_agreement_versions is
  'Versioned DPR confidentiality, company Work Product assignment and lawful restricted-use terms. Only explicitly active versions are presented for acceptance.';

notify pgrst,'reload schema';
commit;
