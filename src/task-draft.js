const doc = (lines) => ({ type: 'doc', version: 1, content: lines.map((text) => ({ type: 'paragraph', content: text ? [{ type: 'text', text }] : [] })) });

// Omission uses Jira's project assignment rules, which may select a default assignee.
// Never describe omission as unassigned, which is a different Jira setting.
export function taskDraft(key, typeId, { title, reason, evidence, assigneeId, assignee, tag, label }) {
  const sample = typeId === 'sample';
  const assignment = assigneeId ? (assignee || 'Selected Jira user') :
    sample ? 'No suggested successor (practice only)' : 'Jira project default (no suggested successor)';
  return { title: title.slice(0, 250), reason, evidence, assignee: assignment, fields: {
    project: { key }, issuetype: { id: typeId }, summary: title.slice(0, 250),
    labels: [label, tag], ...(assigneeId ? { assignee: { accountId: assigneeId } } : {}),
    description: doc([reason, evidence.length ? `Source work: ${evidence.join(', ')}.` : '', 'Created through Keystone’s approved handover workflow.']),
  } };
}

// A named assignee is part of the reviewed intent. If Jira/automation changes it,
// retain the created issue key and mark the result for review, never retry the POST.
export function assignmentObservation(task, actual) {
  const actualAssignee = actual?.displayName || (actual ? 'Assigned Jira user' : 'Unassigned');
  const intended = task.fields.assignee?.accountId;
  if (intended && intended !== actual?.accountId) return { state: 'needs_attention', actualAssignee,
    reason: 'Issue created, but Jira assigned a different user than the reviewed proposal. Inspect the issue.' };
  return { state: 'created', actualAssignee };
}
