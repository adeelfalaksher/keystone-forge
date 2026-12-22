export function projectKey(input) {
  const key = String(input || '').trim().toUpperCase();
  if (!/^[A-Z][A-Z0-9_]{0,31}$/.test(key)) throw new Error('Use a valid Jira project key.');
  return key;
}
export function issueKey(input) {
  const key = String(input || '').trim().toUpperCase();
  if (!/^[A-Z][A-Z0-9_]{0,31}-[1-9][0-9]{0,14}$/.test(key)) throw new Error('Use a valid Jira work item key.');
  return key;
}
export function dateOnly(input) {
  if (input == null || input === '') return null;
  if (typeof input !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(input)) throw new Error('Use a valid date (YYYY-MM-DD).');
  const date = new Date(input + 'T00:00:00Z');
  if (!Number.isFinite(date.valueOf()) || date.toISOString().slice(0, 10) !== input) throw new Error('Use a valid calendar date.');
  return input;
}
export function uniquePerson(result, value) {
  const q = String(value || '').trim().toLowerCase().slice(0, 256);
  if (!q) return null;
  const exactId = result.people.find((p) => p.accountId.toLowerCase() === q);
  if (exactId) return exactId;
  const exact = result.people.filter((p) => p.displayName.toLowerCase() === q);
  const matches = exact.length ? exact : result.people.filter((p) => p.displayName.toLowerCase().includes(q));
  if (matches.length > 1) throw new Error('More than one person matches. Provide their exact display name or account ID.');
  return matches[0] || null;
}
