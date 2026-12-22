import { analyze, simulateAbsence, handoverPlan } from '../../../../src/engine/analyze.js';
import { sampleIssues, SAMPLE_PROJECT } from '../../../../src/engine/sample.js';
const params = new URLSearchParams(location.search);
const moduleKey = params.get('panel') ? 'keystone-issue-panel' : 'keystone-home';
let availability = {}, records = [];
const result = () => ({ ...analyze(sampleIssues(), { availability }), projectKey: 'SAMPLE', sample: true, cachedAt: Date.now() });
const delay = (ms) => new Promise((r) => setTimeout(r, ms));
function propose(kind, payload) {
  const r = result();
  const person = r.people.find(p => p.accountId === payload.accountId);
  if(!person) throw Error('No sample contributor found');
  const preview = kind === 'availability'
    ? {kind,person:person.displayName,status:payload.status,date:payload.date||null,reason:'Practice only; sample availability is local.'}
    : {kind,tasks:handoverPlan(r,payload.accountId).items.filter(i=>!payload.areaIds||payload.areaIds.includes(i.areaId)).slice(0,10).map(i=>({
      title:`Knowledge handover: ${i.area} (${person.displayName} → ${i.successors[0]?.displayName||'new owner needed'})`,
      reason:`${person.displayName} holds ${Math.round(i.share*100)}% of recorded context.`,
      assignee:i.successors[0]?.displayName||'No suggested successor (practice only)', evidence:[...new Set([...i.transferIssues,...i.readingList].map(t=>t.key))],
      fields:{labels:['keystone-handover',i.areaId]}}))};
  const record = {id:crypto.randomUUID(),kind,projectKey:'SAMPLE',sample:true,source:'ui (local mock)',status:'pending',createdAt:Date.now(),expiresAt:Date.now()+900000,preview,payload};
  records.unshift(record); return record;
}
const handlers = {
  bootstrap: () => ({ projects: [SAMPLE_PROJECT], settings: { defaultProject: 'SAMPLE' }, accountId: 's-lena', extension: {} }),
  analysis: () => result(),
  setDefaultProject: ({ projectKey }) => ({ defaultProject: projectKey }),
  simulate: ({ accountIds }) => simulateAbsence(result(), accountIds),
  handover: ({ accountId }) => handoverPlan(result(), accountId),
  proposeHandover: (p) => propose('handover',p),
  proposeAvailability: (p) => propose('availability',p),
  listProposals: () => records.map(({preview,payload,...r})=>r),
  reviewProposal: ({id}) => {const r=records.find(r=>r.id===id&&r.status==='pending');if(!r)throw Error('Review closed');return r;},
  decideProposal: ({id,decision}) => {
    const r=handlers.reviewProposal({id});
    if(decision==='reject') {r.status='rejected';return r;}
    if(r.kind==='availability') {const p=r.payload;if(p.status==='available')delete availability[p.accountId];else availability[p.accountId]={status:p.status,until:p.status==='leave'?p.date:null,from:p.status==='leaving'?p.date:null};}
    r.status='simulated';r.outcome={message:'Practice review completed. No real Jira records changed.',citations:r.preview.tasks?.flatMap(t=>t.evidence)||[]};return r;
  },
  areaEvidence: ({areaId}) => {const a=result().areas.find(x=>x.id===areaId);return {status:'sample',issues:[...a.openIssues,...a.recentIssues].slice(0,4),pages:[]};},
  issueContext: () => { const r = result(); const a = r.areas.find((x) => x.name === 'Payments Ledger'); return { issue: { key: 'PAY-104', summary: 'Fix settlement batch' }, areas: [a], people: a.holders.slice(0, 2), warning: null, generatedAt: r.generatedAt }; },
};
export const invoke = async (name, payload = {}) => {
  await delay(150);
  try { return { ok: true, data: handlers[name](payload) }; } catch (e) { return { ok: false, error: e.message }; }
};
export const view = { getContext: async () => ({ moduleKey, extension: { type: params.get('panel') ? 'jira:issuePanel' : 'jira:globalPage', issue: { key: 'PAY-104' }, project: { key: 'SAMPLE' } } }), theme: { enable: async () => {} } };
export const router = { open: (u) => console.log('open', u), navigate: (u) => console.log('navigate', u) };
