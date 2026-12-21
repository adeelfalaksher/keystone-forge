// A UI-only, actor-bound write checkpoint. Agent/MCP tools can propose, never approve.
import { createHash, randomUUID } from 'node:crypto';

export const digest = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
export const actorKey = (actor) => {
  if (typeof actor !== 'string' || !actor || actor.length > 256) throw new Error('Sign in to review changes.');
  return digest(actor);
};
const ttl = (days) => ({ ttl: { value: days, unit: 'DAYS' } });
const WINDOW = 15 * 60 * 1000;
const keyPrefix = (actor) => `review:v2:${actorKey(actor)}:`;
const recordKey = (actor, id) => {
  if (typeof id !== 'string' || !/^\d{13}-[a-f0-9-]{36}$/.test(id)) throw new Error('Invalid review ID.');
  return keyPrefix(actor) + id;
};
const publicRecord = ({ intent, fingerprint, ...record }) => ({
  ...record, kind: intent.kind, projectKey: intent.projectKey, sample: intent.projectKey === 'SAMPLE',
});

// buildPreview must use current permissions and return only JSON serializable data.
// execute receives the exact freshly rebuilt, fingerprint-matched preview.
export function createApprovalService({ store, findRecords, buildPreview, execute, now = Date.now }) {
  async function read(actor, id) {
    const key = recordKey(actor, id);
    const record = await store.get(key);
    if (!record) throw new Error('Review not found or expired.');
    return { key, record };
  }
  async function propose(actor, intent, source = 'ui') {
    actorKey(actor);
    const preview = await buildPreview(actor, intent);
    const createdAt = now();
    const id = `${9999999999999 - createdAt}-${randomUUID()}`;
    const record = { id, intent, fingerprint: digest(preview), source, status: 'pending', createdAt,
      expiresAt: createdAt + WINDOW };
    await store.set(recordKey(actor, id), record, ttl(30));
    return { ...publicRecord(record), preview };
  }
  async function review(actor, id) {
    const { record } = await read(actor, id);
    if (record.status !== 'pending' || record.expiresAt <= now()) throw new Error('Review is closed or expired. Request a fresh proposal.');
    const preview = await buildPreview(actor, record.intent);
    if (digest(preview) !== record.fingerprint) throw new Error('The source data changed. Request a fresh proposal before approving.');
    return { ...publicRecord(record), preview };
  }
  async function decide(actor, id, decision) {
    if (!['approve', 'reject'].includes(decision)) throw new Error('Choose approve or reject.');
    const { key, record } = await read(actor, id);
    if (record.status !== 'pending' || record.expiresAt <= now()) throw new Error('Review is closed or expired.');
    const preview = decision === 'approve' ? (await review(actor, id)).preview : null;
    // Atomic conditional insert: concurrent calls, retries and old clients cannot execute twice.
    try {
      await store.set(`claim:${actorKey(actor)}:${id}`, { decision }, { ...ttl(31), keyPolicy: 'FAIL_IF_EXISTS' });
    } catch {
      throw new Error('Review already claimed or storage unavailable. No new change was attempted.');
    }
    const started = { ...record, status: decision === 'reject' ? 'rejected' : 'processing', decidedAt: now() };
    await store.set(key, started, ttl(30));
    if (decision === 'reject') return publicRecord(started);
    let finished;
    try {
      const outcome = await execute(actor, record.intent, preview);
      finished = { ...started, status: outcome.status || 'applied', outcome, completedAt: now() };
    } catch {
      // Do not retry a write with uncertain outcome; expose the uncertainty rather than imply rollback.
      finished = { ...started, status: 'needs_attention', outcome: { message: 'Execution interrupted. Inspect Jira before creating a new proposal.' }, completedAt: now() };
    }
    await store.set(key, finished, ttl(30));
    return publicRecord(finished);
  }
  async function list(actor) {
    const records = await findRecords(keyPrefix(actor));
    return records.map((r) => publicRecord({ ...r, status: r.status === 'pending' && r.expiresAt <= now() ? 'expired' : r.status }))
      .sort((a, b) => b.createdAt - a.createdAt).slice(0, 30);
  }
  return { propose, review, decide, list };
}
