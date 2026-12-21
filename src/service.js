// Shared application logic. All Jira reads and mutations are executed as the signed-in user.
import { kvs, WhereConditions } from '@forge/kvs';
import { analyze, simulateAbsence, handoverPlan, findExperts, areasOf } from './engine/analyze.js';
import { sampleIssues, SAMPLE_PROJECT, SAMPLE_PEOPLE } from './engine/sample.js';
import * as jira from './jira/fetch.js';
import { actorKey, createApprovalService, digest } from './approval.js';
import { projectKey as validateProject, issueKey as validateIssue, dateOnly, uniquePerson } from './validation.js';
import { collectEvidence } from './evidence.js';

const SAMPLE = SAMPLE_PROJECT.key;
const STATUSES = ['available', 'leave', 'leaving'];
const SAMPLE_IDS = new Set(SAMPLE_PEOPLE.map((p) => p.accountId));
export const isSample = (key) => key === SAMPLE;
const ttl = (value, unit = 'DAYS') => ({ ttl: { value, unit } });

export async function getSettings(actor) {
  return (await kvs.get(`settings:${actorKey(actor)}`)) || (await kvs.get(`settings:${actor}`)) || { defaultProject: null };
}
export async function setDefaultProject(actor, input) {
  const projectKey = validateProject(input);
  if (!isSample(projectKey)) await jira.assertCanBrowse(projectKey);
  const settings = { defaultProject: projectKey };
  await kvs.set(`settings:${actorKey(actor)}`, settings);
  return settings;
}

async function listPrefix(prefix, max = 100) {
  let cursor, output = [];
  do {
    let q = kvs.query().where('key', WhereConditions.beginsWith(prefix)).limit(Math.min(100, max - output.length));
    if (cursor) q = q.cursor(cursor);
    const result = await q.getMany();
    output.push(...result.results.map((r) => r.value));
    cursor = result.nextCursor;
  } while (cursor && output.length < max);
  return output;
}
const availabilityPrefix = (project, actor) => isSample(project) ? `avail:v2:sample:${actorKey(actor)}:` : 'avail:v2:real:';
async function getAvailability(project, actor, issues) {
  const ids = new Set(issues.flatMap((i) => [i.assignee, i.reporter, ...i.comments.map((c) => c.author), ...i.transitions.map((t) => t.author)]).filter(Boolean).map((p) => p.accountId));
  const legacy = isSample(project) ? {} : (await kvs.get('availability')) || {};
  const rows = await listPrefix(availabilityPrefix(project, actor), 500);
  const entries = new Map(Object.entries(legacy).filter(([id]) => ids.has(id) && !SAMPLE_IDS.has(id)));
  for (const row of rows) if (ids.has(row.accountId)) entries.set(row.accountId, row);
  return Object.fromEntries([...entries].filter(([, row]) => row.status !== 'available').map(([id, row]) =>
    [id, { status: row.status, from: row.from || null, until: row.until || null }]));
}

// Never serve persisted issue snapshots: project membership is not an issue-level
// authorization decision, and source permissions can change between scans.
async function loadIssues(projectKey) {
  if (isSample(projectKey)) return { issues: sampleIssues(), truncated: false };
  await jira.assertCanBrowse(projectKey);
  const { issues, truncated } = await jira.fetchProjectIssues(projectKey);
  return { issues: issues.map((i) => ({ ...i, comments: i.comments.slice(-12), transitions: i.transitions.slice(-6) })), truncated };
}

export async function getAnalysis(input, { actor } = {}) {
  actorKey(actor);
  const projectKey = validateProject(input);
  const { issues, truncated } = await loadIssues(projectKey);
  const availability = await getAvailability(projectKey, actor, issues);
  const result = analyze(issues, { availability });
  return { ...result, projectKey, sample: isSample(projectKey), cachedAt: Date.now(), truncated };
}
export async function resolveProject(explicit, context, actor) {
  actorKey(actor);
  const key = explicit || context?.jira?.projectKey;
  return validateProject(key || (await getSettings(actor)).defaultProject || SAMPLE);
}
export const matchPerson = uniquePerson;
export { simulateAbsence, handoverPlan, findExperts };

export async function issueContext(input, _projectKey, actor) {
  const key = validateIssue(input);
  const issue = await jira.getIssue(key);
  const projectKey = validateIssue(issue.key).split('-')[0]; // canonical key even if an issue moved
  const result = await getAnalysis(projectKey, { actor });
  const ids = new Set(areasOf(issue).map((a) => a.id));
  const areas = result.areas.filter((a) => ids.has(a.id));
  const onIssue = [issue.assignee, issue.reporter, ...issue.comments.map((c) => c.author)].filter(Boolean);
  const people = [...new Map(onIssue.map((p) => [p.accountId, p])).values()];
  const holdersAway = [...new Map(areas.flatMap((a) => a.holders.slice(0, a.busFactor)).filter((h) => h.away).map((h) => [h.accountId, h])).values()];
  return { issue: { key: issue.key, summary: issue.summary }, areas, people, warning: holdersAway.length ? `${holdersAway.map((h) => h.displayName).join(', ')} ${holdersAway.length > 1 ? 'are' : 'is'} away. Line up a backup.` : null, generatedAt: result.generatedAt };
}

export async function areaEvidence(projectKey, areaId, actor) {
  const result = await getAnalysis(projectKey, { actor });
  const area = result.areas.find((a) => a.id === areaId || a.name.toLowerCase() === String(areaId).toLowerCase());
  if (!area) throw new Error('Choose an exact area name from the knowledge risk report.');
  return { project: result.projectKey, area: area.name, risk: area.risk, sample: result.sample,
    ...(await collectEvidence(area, jira, { sample: result.sample })) };
}

const doc = (lines) => ({ type: 'doc', version: 1, content: lines.map((text) => ({ type: 'paragraph', content: text ? [{ type: 'text', text }] : [] })) });
const requireTaskType = async (key) => {
  await jira.assertCanCreate(key);
  const types = await jira.issueTypes(key);
  const task = types.find((t) => /^task$/i.test(t.name) && !t.subtask) || types.find((t) => !t.subtask);
  if (!task) throw new Error('No standard Jira issue type available.');
  return String(task.id);
};
function taskDraft(key, typeId, { title, reason, evidence, assigneeId, assignee, tag, label }) {
  return { title: title.slice(0, 250), reason, evidence, assignee: assignee || 'Unassigned', fields: {
    project: { key }, issuetype: { id: typeId }, summary: title.slice(0, 250),
    labels: [label, tag], ...(assigneeId ? { assignee: { accountId: assigneeId } } : {}),
    description: doc([reason, evidence.length ? `Source work: ${evidence.join(', ')}.` : '', 'Created through Keystone’s approved handover workflow.']),
  } };
}

async function availabilityPreview(actor, intent) {
  const projectKey = intent.projectKey;
  const accountId = intent.accountId;
  if (!STATUSES.includes(intent.status) || typeof accountId !== 'string' || !accountId || accountId.length > 256) throw new Error('Choose a valid person and availability status.');
  const date = intent.status === 'available' ? null : dateOnly(intent.date);
  if (isSample(projectKey)) {
    if (!SAMPLE_IDS.has(accountId)) throw new Error('Select a fictional sample contributor.');
    return { kind: 'availability', projectKey, person: SAMPLE_PEOPLE.find((p) => p.accountId === accountId).displayName, status: intent.status, date,
      reason: 'Changes only your personal fictional workspace. No real user or Jira issue is modified.', sample: true };
  }
  if (SAMPLE_IDS.has(accountId)) throw new Error('Sample people cannot be changed in a live project.');
  await jira.assertCanBrowse(projectKey);
  let person = 'You';
  if (accountId !== actor) {
    if (!(await jira.isSiteAdmin())) throw new Error('Only Jira admins may change another person’s availability.');
    const r = await getAnalysis(projectKey, { actor });
    const target = r.people.find((p) => p.accountId === accountId);
    if (!target) throw new Error('The person is not a visible contributor in this project.');
    person = target.displayName;
  }
  return { kind: 'availability', projectKey, person, status: intent.status, date,
    reason: 'Change recorded availability for knowledge-risk analysis. This does not edit Jira user profiles.', sample: false };
}

async function handoverPreview(actor, intent) {
  const key = intent.projectKey;
  const r = await getAnalysis(key, { actor });
  const plan = handoverPlan(r, intent.accountId);
  if (!plan?.items.length) throw new Error('No major handover areas found for this person.');
  const type = r.sample ? 'sample' : await requireTaskType(key);
  const areas = Array.isArray(intent.areaIds) ? new Set(intent.areaIds) : null;
  const tasks = plan.items.filter((i) => !areas || areas.has(i.areaId)).slice(0, 10).map((item) => {
    const successor = item.successors[0];
    const evidence = [...new Set([...item.transferIssues, ...item.readingList].map((i) => i.key))].slice(0, 12);
    return taskDraft(key, type, {
      title: `Knowledge handover: ${item.area} (${plan.person.displayName} → ${successor?.displayName || 'new owner needed'})`,
      reason: `${plan.person.displayName} holds ${Math.round(item.share * 100)}% of the recorded Jira context for ${item.area} (${item.riskLevel} risk). Schedule a walkthrough and have the successor lead the next change.`,
      evidence, assigneeId: successor?.accountId, assignee: successor?.displayName,
      tag: `ks-${digest([key, intent.accountId, item.areaId]).slice(0, 20)}`, label: 'keystone-handover',
    });
  });
  if (!tasks.length) throw new Error('Select at least one handover area.');
  return { kind: 'handover', projectKey: key, person: plan.person.displayName, tasks, sample: r.sample };
}

async function seedPreview(actor, intent) {
  const key = intent.projectKey;
  if (isSample(key)) throw new Error('Choose a real, empty Jira project for seed tasks.');
  const r = await getAnalysis(key, { actor });
  if (r.issueCount) throw new Error('Seed tasks are only allowed in projects with no visible recent work.');
  const type = await requireTaskType(key);
  const tasks = ['Review fictional release checklist', 'Document fictional payments workflow', 'Pair on fictional incident runbook'].map((name, i) => taskDraft(key, type, {
    title: `[Keystone practice] ${name}`, reason: 'Fictional practice issue created with permission to demonstrate knowledge-risk analysis.',
    evidence: [], assigneeId: actor, assignee: 'You', tag: `ks-seed-${i + 1}`, label: 'keystone-demo',
  }));
  return { kind: 'seed', projectKey: key, person: 'Practice workspace', tasks, sample: false };
}

async function buildPreview(actor, intent) {
  actorKey(actor);
  if (intent.projectKey !== validateProject(intent.projectKey)) throw new Error('Invalid project.');
  if (intent.kind === 'availability') return availabilityPreview(actor, intent);
  if (intent.kind === 'handover') return handoverPreview(actor, intent);
  if (intent.kind === 'seed') return seedPreview(actor, intent);
  throw new Error('Unknown proposal type.');
}

async function execute(actor, intent, preview) {
  if (intent.kind === 'availability') {
    const row = { accountId: intent.accountId, status: preview.status, from: preview.status === 'leaving' ? preview.date : null,
      until: preview.status === 'leave' ? preview.date : null };
    await kvs.set(availabilityPrefix(intent.projectKey, actor) + digest(intent.accountId), row,
      isSample(intent.projectKey) ? ttl(30) : undefined);
    return { status: preview.sample ? 'simulated' : 'applied', message: `${preview.person}: ${preview.status}${preview.date ? ' (' + preview.date + ')' : ''}`, citations: [] };
  }
  const citations = [...new Set(preview.tasks.flatMap((t) => t.evidence))];
  const auditDetails = (task) => ({ title: task.title, rationale: task.reason, evidence: task.evidence });
  if (preview.sample) return { status: 'simulated', message: `Reviewed ${preview.tasks.length} fictional tasks. No Jira records were created.`, citations,
    outcomes: preview.tasks.map((task) => ({ ...auditDetails(task), state: 'simulated' })) };
  const existing = intent.kind === 'handover' ? await jira.openHandoverSummaries(intent.projectKey) : [];
  const outcomes = [];
  for (const task of preview.tasks) {
    const tag = task.fields.labels[1];
    const prefix = task.title.split(' → ')[0].toLowerCase();
    if (existing.some((s) => s.toLowerCase().startsWith(prefix))) {
      outcomes.push({ ...auditDetails(task), state: 'skipped', reason: 'Open handover already exists' });
      continue;
    }
    try {
      // This short lease also protects independent approvals while Jira search indexes new tasks.
      await kvs.set(`write:v2:${intent.projectKey}:${tag}`, { time: Date.now() }, { ...ttl(10, 'MINUTES'), keyPolicy: 'FAIL_IF_EXISTS' });
    } catch {
      outcomes.push({ ...auditDetails(task), state: 'skipped', reason: 'Similar task was recently submitted or storage is unavailable' });
      continue;
    }
    try {
      const created = await jira.createIssue(task.fields);
      outcomes.push({ ...auditDetails(task), state: 'created', key: created.key });
    } catch {
      // Never blindly retry a POST: a timeout can hide a successfully created issue.
      outcomes.push({ ...auditDetails(task), state: 'needs_attention', reason: 'Jira did not confirm creation. Verify the project before retrying.' });
    }
  }
  return { status: outcomes.some((o) => o.state === 'needs_attention') ? 'needs_attention' : 'applied',
    message: `${outcomes.filter((o) => o.state === 'created').length} created, ${outcomes.filter((o) => o.state === 'skipped').length} skipped, ${outcomes.filter((o) => o.state === 'needs_attention').length} need verification.`,
    outcomes, citations };
}

const approvals = createApprovalService({ store: kvs, findRecords: (prefix) => listPrefix(prefix, 100), buildPreview, execute });
export const proposeAvailability = (actor, p, source) => approvals.propose(actor, { kind: 'availability', projectKey: validateProject(p.projectKey), accountId: p.accountId, status: p.status, date: p.date || p.until || p.from || null }, source);
export const proposeHandover = (actor, p, source) => approvals.propose(actor, { kind: 'handover', projectKey: validateProject(p.projectKey), accountId: p.accountId,
  areaIds: Array.isArray(p.areaIds) ? p.areaIds.filter((x) => typeof x === 'string').slice(0, 10) : null }, source);
export const proposeSeed = (actor, p) => approvals.propose(actor, { kind: 'seed', projectKey: validateProject(p.projectKey) });
export const reviewProposal = approvals.review;
export const decideProposal = approvals.decide;
export async function listProposals(actor) {
  const list = await approvals.list(actor);
  const keys = [...new Set(list.filter((r) => !r.sample).map((r) => r.projectKey))];
  const allowed = new Set((await Promise.all(keys.map(async (key) => {
    try { await jira.assertCanBrowse(key); return key; } catch { return null; }
  }))).filter(Boolean));
  const accessible = list.filter((r) => r.sample || allowed.has(r.projectKey));
  const retainedKeys = accessible.filter((r) => !r.sample).flatMap((r) => [
    ...(r.outcome?.citations || []), ...(r.outcome?.outcomes || []).map((o) => o.key).filter(Boolean),
  ]);
  const visible = await jira.visibleIssueKeys(retainedKeys);
  return accessible.map((r) => {
    if (r.sample || !r.outcome) return r;
    const citations = (r.outcome.citations || []).filter((key) => visible.has(key));
    const outcomes = r.outcome.outcomes?.map((o) => {
      const evidence = (o.evidence || []).filter((key) => visible.has(key));
      const readable = (!o.key || visible.has(o.key)) && (o.evidence || []).length === evidence.length && (o.key || evidence.length);
      return readable ? { ...o, evidence } : { state: o.state, reason: o.reason, evidence, title: 'Task details hidden (current source access could not be verified)' };
    });
    return { ...r, outcome: { ...r.outcome, citations, ...(outcomes ? { outcomes } : {}) } };
  });
}
