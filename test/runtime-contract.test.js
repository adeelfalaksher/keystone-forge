// End-to-end handler contract tests, executed with fictional in-memory external APIs.
// Uses the actual Forge resolver, Rovo handlers, risk engine, and approval service.
// Does not authenticate to or modify a real Atlassian Cloud site.
import {registerHooks} from 'node:module';
import assert from 'node:assert/strict';
import {test} from 'node:test';
const mockMap={
  '@forge/api':new URL('./fixtures/forge-api.mjs',import.meta.url).href,
  '@forge/kvs':new URL('./fixtures/forge-kvs.mjs',import.meta.url).href
};
const hooks=registerHooks({resolve(specifier,context,next){
  if(mockMap[specifier])return {url:mockMap[specifier],shortCircuit:true};return next(specifier,context);
}});
const app=await import('../src/index.js');
const {state}=await import('./fixtures/forge-kvs.mjs');
const {setActor,setAssignmentOverride,calls,mutations,issues,people}=await import('./fixtures/forge-api.mjs');
hooks.deregister();
const alice='qa-alice', bob='qa-bob';
async function ui(actor,functionKey,payload={}) {
  setActor(actor);
  return app.handler({call:{functionKey,payload},context:{extension:{type:'jira:globalPage'}}},{principal:{accountId:actor}});
}
async function agent(actor,name,payload={}) {setActor(actor);return app[name](payload,{principal:{accountId:actor}});}
const get = (r)=>{ assert.equal(r.ok,true,r.error);return r.data; };
test('actual resolver and Rovo handler path: bootstrap and SAMPLE agent report',async()=>{
  assert.equal(get(await ui(alice,'bootstrap')).settings.defaultProject,'SAMPLE');
  const r=await agent(alice,'riskReport',{projectKey:'SAMPLE'});assert.match(r.note,/SAMPLE/);assert.equal(r.project,'SAMPLE');assert.ok(r.riskiestAreas.length);
  const denied=await app.riskReport({projectKey:'SAMPLE',context:{accountId:alice}},{});assert.match(denied.error,/Sign in/);
});
test('actual handler Jira scan: visible work, exclusion of security issue, risk and links',async()=>{
  const d=get(await ui(alice,'analysis',{projectKey:'QA'}));assert.equal(d.issueCount,5);assert.equal(d.sample,false);assert.equal(d.people.length,2);
  const r=await agent(alice,'riskReport',{projectKey:'QA'});assert.equal(r.project,'QA');assert.ok(r.riskiestAreas.every(a=>!a.evidence.some(e=>e.key==='QA-7')));
  const p=await ui('qa-outside','analysis',{projectKey:'QA'});assert.equal(p.ok,false);assert.equal(p.status,403);
});
test('mixed-product evidence path: readable page verified, inaccessible link only, offsite rejected',async()=>{
  const r=await agent(alice,'areaEvidence',{projectKey:'QA',area:'Payments Gateway'});
  assert.equal(r.status,'connected');assert.equal(r.pages.length,2);
  const page=r.pages.find(p=>p.id==='1000');assert.equal(page.status,'verified');assert.equal(page.version,2);assert.match(page.excerpt,/Deploy after approval/);assert.doesNotMatch(page.excerpt,/ignore me/);
  const privatePage=r.pages.find(p=>p.id==='9999');assert.equal(privatePage.status,'link-only');assert.equal(privatePage.excerpt,undefined);
  assert.ok(calls.some(c=>c.product==='confluence'));
});
test('Rovo proposal -> user-specific review -> exact Jira task creation -> replay denied',async()=>{
  const baseline=mutations.length;
  const r=await agent(alice,'createHandoverTasks',{projectKey:'QA',person:'Alice Test'});assert.equal(r.pendingApproval,true,r.error);assert.equal(mutations.length,baseline);
  assert.ok(r.preview.tasks.length);assert.equal(get(await ui(bob,'listProposals')).length,0);
  assert.equal((await ui(bob,'reviewProposal',{id:r.id})).ok,false);
  const p=get(await ui(alice,'reviewProposal',{id:r.id}));assert.deepEqual(p.preview,r.preview);
  const outcome=get(await ui(alice,'decideProposal',{id:r.id,decision:'approve'}));assert.equal(outcome.status,'applied');assert.ok(mutations.length>baseline);
  assert.deepEqual(mutations[baseline].fields,r.preview.tasks[0].fields);
  assert.ok(outcome.outcome.outcomes.every(x=>x.actualAssignee));
  assert.equal((await ui(alice,'decideProposal',{id:r.id,decision:'approve'})).ok,false);
  assert.ok(get(await ui(alice,'listProposals')).some(x=>x.id===r.id&&x.status==='applied'));
});
test('availability: cross-actor proposal forbidden; approval writes only KVS',async()=>{
  const before=mutations.length;
  const denied=await agent(alice,'setAvailability',{projectKey:'QA',person:'Bob Test',status:'leave'});assert.match(denied.error,/Only Jira admins/);
  const r=await agent(alice,'setAvailability',{projectKey:'QA',status:'leave'});assert.equal(r.pendingApproval,true,r.error);assert.ok(![...state.keys()].some(k=>k.startsWith('avail:v2:real:')));
  const outcome=get(await ui(alice,'decideProposal',{id:r.id,decision:'approve'}));assert.equal(outcome.status,'applied');
  assert.ok([...state.keys()].some(k=>k.startsWith('avail:v2:real:')));assert.equal(mutations.length,before);
});
test('seed workflow only for empty project: proposal not write, approved exactly three practice issues',async()=>{
  const before=mutations.length;
  assert.equal((await ui(alice,'proposeSeed',{projectKey:'QA'})).ok,false);
  const p=get(await ui(alice,'proposeSeed',{projectKey:'BLANK'}));assert.equal(p.preview.tasks.length,3);assert.equal(mutations.length,before);
  const r=get(await ui(alice,'decideProposal',{id:p.id,decision:'approve'}));assert.equal(r.status,'applied');assert.equal(mutations.length,before+3);
  assert.ok(mutations.slice(before).every(x=>x.fields.labels.includes('keystone-demo')));
});
test('sample practice approval does not mutate Jira and account-specific availability',async()=>{
  const before=mutations.length;
  const r=await agent(alice,'createHandoverTasks',{projectKey:'SAMPLE',person:'Omar Haddad'});assert.equal(r.pendingApproval,true,r.error);
  const p=get(await ui(alice,'decideProposal',{id:r.id,decision:'approve'}));assert.equal(p.status,'simulated');assert.equal(mutations.length,before);
  const a=get(await ui(alice,'proposeAvailability',{projectKey:'SAMPLE',accountId:'s-omar',status:'leave'}));assert.equal(get(await ui(alice,'decideProposal',{id:a.id,decision:'approve'})).status,'simulated');
  assert.equal(get(await ui(alice,'analysis',{projectKey:'SAMPLE'})).people.find(p=>p.accountId==='s-omar').away,true);
  assert.equal(get(await ui(bob,'analysis',{projectKey:'SAMPLE'})).people.find(p=>p.accountId==='s-omar').away,false);
});
test('issue panel canonical key and actionable area information',async()=>{
  const d=get(await ui(alice,'issueContext',{issueKey:'QA-1',projectKey:'BLANK'}));assert.equal(d.issue.key,'QA-1');assert.ok(d.areas.some(x=>x.name==='Payments Gateway'));
});
test('historical Jira references redacted when source becomes restricted',async()=>{
  const before=get(await ui(alice,'listProposals')).filter(r=>r.kind==='handover'&&!r.sample&&r.status==='applied');
  assert.ok(before.length);
  const citation=before.flatMap(r=>r.outcome.citations)[0];
  assert.ok(citation);
  const source=issues.find(i=>i.key===citation);
  source.fields.security={id:'newly-restricted'};
  try {
    const after=get(await ui(alice,'listProposals')).find(r=>r.id===before[0].id);
    assert.ok(after);assert.ok(!after.outcome.citations.includes(citation));
    assert.ok(after.outcome.outcomes.some(x=>x.title.startsWith('Task details hidden')));
  } finally { source.fields.security=null; }
});
test('changed source draft rejects and no Jira mutation follows',async()=>{
  const before=mutations.length;
  const p=await agent(alice,'createHandoverTasks',{projectKey:'QA',person:'Bob Test'});
  assert.equal(p.pendingApproval,true,p.error);
  const original=issues.filter(x=>x.key.startsWith('QA-')&&!x.fields.labels.includes('keystone-handover')&&!x.fields.security);
  const changed=original.filter(x=>x.fields.assignee?.accountId===bob);
  const saved=changed.map(x=>x.fields.comment);
  for(const x of changed){x.fields.assignee=people.alice;x.fields.comment={comments:[]};}
  try {
    const r=await ui(alice,'decideProposal',{id:p.id,decision:'approve'});
    assert.equal(r.ok,false);assert.equal(mutations.length,before);
  } finally { changed.forEach((x,i)=>{x.fields.assignee=people.bob;x.fields.comment=saved[i];}); }
});
test('Rovo exports no execution or approval operation; reject is no-op for Jira',async()=>{
  assert.equal(app.decideProposal,undefined);
  const before=mutations.length;
  const p=await agent(alice,'createHandoverTasks',{projectKey:'SAMPLE',person:'Maya Chen'});assert.equal(p.pendingApproval,true,p.error);
  assert.equal(get(await ui(alice,'decideProposal',{id:p.id,decision:'reject'})).status,'rejected');assert.equal(mutations.length,before);
});
test('post-write assignment mismatch retains created keys and prevents replay',async()=>{
  const baseline=mutations.length;
  const p=get(await ui(alice,'proposeSeed',{projectKey:'SECOND'}));
  setAssignmentOverride(people.bob);
  try {
    const r=get(await ui(alice,'decideProposal',{id:p.id,decision:'approve'}));
    assert.equal(r.status,'needs_attention');assert.equal(mutations.length,baseline+3);
    assert.ok(r.outcome.outcomes.every(x=>x.key&&x.state==='needs_attention'&&x.actualAssignee==='Bob Test'));
    assert.equal((await ui(alice,'decideProposal',{id:p.id,decision:'approve'})).ok,false);
    assert.equal(mutations.length,baseline+3);
  } finally { setAssignmentOverride(undefined); }
});
