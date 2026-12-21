import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApprovalService } from '../src/approval.js';
import { dateOnly, projectKey, issueKey, uniquePerson } from '../src/validation.js';

function fixture() {
  const records = new Map();
  let time = 1800000000000, rev = 1, calls = 0, fail = false;
  const store = { get: async (k) => records.get(k), set: async (k, v, opts) => {
    if (opts?.keyPolicy === 'FAIL_IF_EXISTS' && records.has(k)) throw Error('Conflict');
    records.set(k, structuredClone(v));
  }};
  const app = createApprovalService({ store, now: () => time, findRecords: async (prefix) =>
    [...records].filter(([k]) => k.startsWith(prefix)).map(([,v]) => v),
  buildPreview: async (_actor, intent) => ({ kind: intent.kind, sourceVersion: rev, exact: 'approved draft' }),
  execute: async () => { calls++; if(fail) throw Error('connection lost'); return { status: 'applied', message: 'done' }; } });
  return { app, intent: { kind: 'handover', projectKey: 'PAY' }, advance: () => { time += 16 * 60000; },
    change: () => { rev++; }, fail: () => { fail = true; }, calls: () => calls };
}
test('Rovo proposal alone performs no writes and must be approved in review', async () => {
  const f = fixture(), p = await f.app.propose('alice', f.intent, 'agent/mcp');
  assert.equal(f.calls(), 0); assert.equal(p.status, 'pending');
  assert.equal((await f.app.review('alice', p.id)).preview.exact, 'approved draft');
  assert.equal((await f.app.decide('alice', p.id, 'approve')).status, 'applied');
  assert.equal(f.calls(), 1);
  await assert.rejects(f.app.decide('alice', p.id, 'approve'));
  assert.equal(f.calls(), 1);
});
test('review and execution are scoped to the trusted actor, not proposal ID alone', async () => {
  const f = fixture(), p = await f.app.propose('alice', f.intent);
  await assert.rejects(f.app.review('bob', p.id));
  await assert.rejects(f.app.decide('bob', p.id, 'approve'));
  assert.equal((await f.app.list('bob')).length, 0);
  assert.equal(f.calls(), 0);
});
test('simultaneous approvals execute exactly once', async () => {
  const f = fixture(), p = await f.app.propose('alice', f.intent);
  const results = await Promise.allSettled([f.app.decide('alice', p.id, 'approve'), f.app.decide('alice', p.id, 'approve')]);
  assert.equal(results.filter(r => r.status === 'fulfilled').length, 1);
  assert.equal(f.calls(), 1);
});
test('expiry and changed data both fail closed', async () => {
  const f = fixture(), p = await f.app.propose('alice', f.intent);
  f.change();
  await assert.rejects(f.app.decide('alice', p.id, 'approve'), /source data changed/);
  const p2 = await f.app.propose('alice', f.intent);
  f.advance();
  await assert.rejects(f.app.decide('alice', p2.id, 'approve'), /expired/);
  assert.equal(f.calls(), 0);
});
test('rejection does not execute and is retained in decision history', async () => {
  const f = fixture(), p = await f.app.propose('alice', f.intent);
  assert.equal((await f.app.decide('alice', p.id, 'reject')).status, 'rejected');
  assert.equal((await f.app.list('alice'))[0].status, 'rejected');
  assert.equal(f.calls(), 0);
});
test('uncertain write outcome is visible and cannot be replayed', async () => {
  const f = fixture(), p = await f.app.propose('alice', f.intent);
  f.fail(); const outcome = await f.app.decide('alice', p.id, 'approve');
  assert.equal(outcome.status, 'needs_attention');
  await assert.rejects(f.app.decide('alice', p.id, 'approve'));
  assert.equal(f.calls(), 1);
});
test('strict keys and calendar dates reject malformed input', () => {
  assert.equal(projectKey('pay'), 'PAY'); assert.equal(issueKey('pay-93'), 'PAY-93');
  assert.throws(() => projectKey('PAY" OR 1=1')); assert.throws(() => issueKey('PAY-0'));
  assert.throws(() => dateOnly('2026-02-31')); assert.equal(dateOnly('2028-02-29'), '2028-02-29');
});
test('ambiguous contributor matches must not silently select someone', () => {
  const r = { people: [{accountId:'a',displayName:'Maya One'},{accountId:'b',displayName:'Maya Two'}] };
  assert.throws(() => uniquePerson(r, 'Maya'), /More than one/);
  assert.equal(uniquePerson(r, 'Maya Two').accountId, 'b');
});
