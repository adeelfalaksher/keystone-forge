import { test } from 'node:test';
import assert from 'node:assert/strict';
import { taskDraft, assignmentObservation } from '../src/task-draft.js';
const base = {title:'Knowledge handover',reason:'Knowledge risk',evidence:['PLAT-1'],tag:'ks-test',label:'keystone-handover'};
test('no named successor transparently uses the project default, never promises unassigned', () => {
  const draft = taskDraft('PLAT','10001',base);
  assert.equal(draft.assignee, 'Jira project default (no suggested successor)');
  assert.equal(Object.hasOwn(draft.fields, 'assignee'), false);
  assert.deepEqual(assignmentObservation(draft,{accountId:'default',displayName:'Project default user'}),{state:'created',actualAssignee:'Project default user'});
});
test('named Jira assignee is sent exactly and mismatches are flagged with no retry', () => {
  const draft=taskDraft('PLAT','10001',{...base,assigneeId:'named',assignee:'Named User'});
  assert.deepEqual(draft.fields.assignee,{accountId:'named'});
  assert.equal(assignmentObservation(draft,{accountId:'named',displayName:'Named User'}).state,'created');
  assert.equal(assignmentObservation(draft,{accountId:'other',displayName:'Other User'}).state,'needs_attention');
  assert.equal(assignmentObservation(draft,null).state,'needs_attention');
});
test('sample with no successor remains explicitly fictional', () => {
  assert.equal(taskDraft('SAMPLE','sample',base).assignee,'No suggested successor (practice only)');
});
