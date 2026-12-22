import { asUser, route } from '@forge/api';
import { normalizeIssue } from './normalize.js';
import { projectKey as validateProject, issueKey as validateIssue } from '../validation.js';

const FIELDS = 'summary,status,components,labels,parent,assignee,reporter,created,updated,resolutiondate,comment,security';
export const MAX_ISSUES = 300; // bounded live scan of the most recently updated work

async function asJson(res, what) {
  if (!res.ok) {
    const err = new Error(`${what} failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

export async function listProjects() {
  const res = await asUser().requestJira(route`/rest/api/3/project/search?maxResults=50&orderBy=name`);
  const body = await asJson(res, 'Loading projects');
  return body.values.map((p) => ({ key: p.key, name: p.name, avatarUrl: p.avatarUrls?.['48x48'] || null }));
}

// Throws 403/404 when the current user cannot browse the project.
export async function assertCanBrowse(projectKey) {
  const res = await asUser().requestJira(route`/rest/api/3/project/${projectKey}`);
  await asJson(res, `Opening project ${projectKey}`);
}

export async function fetchProjectIssues(projectKey) {
  const jql = `project = "${validateProject(projectKey)}" AND updated >= -365d AND (labels IS EMPTY OR labels != keystone-handover) ORDER BY updated DESC`;
  const issues = [];
  let nextPageToken;
  let pages = 0;
  do {
    const params = new URLSearchParams({ jql, fields: FIELDS, expand: 'changelog', maxResults: '100' });
    if (nextPageToken) params.set('nextPageToken', nextPageToken);
    const res = await asUser().requestJira(route`/rest/api/3/search/jql?${params}`);
    const body = await asJson(res, 'Searching issues');
    // Conservative: omit security-level issues even though Jira filters by viewer.
    issues.push(...body.issues.filter((i) => !i.fields?.security).map(normalizeIssue));
    nextPageToken = body.nextPageToken;
    pages++;
  } while (nextPageToken && issues.length < MAX_ISSUES && pages < 3);
  return { issues: issues.slice(0, MAX_ISSUES), truncated: Boolean(nextPageToken) || issues.length > MAX_ISSUES };
}

export async function getIssue(issueKey) {
  issueKey = validateIssue(issueKey);
  const params = new URLSearchParams({ fields: FIELDS, expand: 'changelog' });
  const res = await asUser().requestJira(route`/rest/api/3/issue/${issueKey}?${params}`);
  return normalizeIssue(await asJson(res, `Loading ${issueKey}`));
}

export async function isSiteAdmin() {
  const res = await asUser().requestJira(route`/rest/api/3/mypermissions?permissions=ADMINISTER`);
  const body = await asJson(res, 'Checking permissions');
  return Boolean(body.permissions?.ADMINISTER?.havePermission);
}

export async function assertCanCreate(projectKey) {
  const params = new URLSearchParams({ projectKey: validateProject(projectKey), permissions: 'CREATE_ISSUES' });
  const body = await asJson(await asUser().requestJira(route`/rest/api/3/mypermissions?${params}`), 'Checking issue creation permission');
  if (!body.permissions?.CREATE_ISSUES?.havePermission) throw new Error('Your Jira permissions do not allow creating issues in this project.');
}

// Historical source links are only returned if the actor still has access to the issues.
export async function visibleIssueKeys(keys) {
  const unique = [...new Set(keys)].slice(0, 500).map(validateIssue);
  const visible = new Set();
  for (let i = 0; i < unique.length; i += 50) {
    const batch = unique.slice(i, i + 50);
    const params = new URLSearchParams({ jql: `key in (${batch.map((key) => `"${key}"`).join(',')})`, fields: 'security', maxResults: '100' });
    try {
      const body = await asJson(await asUser().requestJira(route`/rest/api/3/search/jql?${params}`), 'Checking source access');
      for (const issue of body.issues || []) if (!issue.fields?.security) visible.add(issue.key);
    } catch { /* Fail closed: do not disclose historical references on an unavailable read. */ }
  }
  return visible;
}

export async function createIssue(fields) {
  const res = await asUser().requestJira(route`/rest/api/3/issue`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ fields }),
  });
  return asJson(res, 'Creating handover task');
}

export async function createdIssueAssignee(issueKey) {
  const key = validateIssue(issueKey);
  const params = new URLSearchParams({ fields: 'assignee,security' });
  const issue = await asJson(await asUser().requestJira(route`/rest/api/3/issue/${key}?${params}`), 'Verifying created issue assignment');
  if (!issue.fields || issue.fields.security || !Object.hasOwn(issue.fields, 'assignee')) throw new Error('Assignment unavailable');
  return issue.fields.assignee;
}

export async function issueTypes(projectKey) {
  const res = await asUser().requestJira(route`/rest/api/3/issue/createmeta/${projectKey}/issuetypes`);
  const body = await asJson(res, 'Loading issue types');
  return body.issueTypes || body.values || [];
}

export async function openHandoverSummaries(projectKey) {
  const jql = `project = "${validateProject(projectKey)}" AND labels = keystone-handover AND statusCategory != Done`;
  const params = new URLSearchParams({ jql, fields: 'summary', maxResults: '100' });
  const res = await asUser().requestJira(route`/rest/api/3/search/jql?${params}`);
  const body = await asJson(res, 'Checking existing handover tasks');
  return body.issues.map((i) => i.fields.summary || '');
}

export async function remoteLinks(issueKey) {
  const key = validateIssue(issueKey);
  return asJson(await asUser().requestJira(route`/rest/api/3/issue/${key}/remotelink`), 'Loading Jira links');
}

export async function siteOrigin() {
  const body = await asJson(await asUser().requestJira(route`/rest/api/3/serverInfo`), 'Checking site');
  return new URL(body.baseUrl).origin;
}

export async function confluencePage(pageId) {
  if (!/^\d{1,20}$/.test(pageId)) throw new Error('Invalid page ID');
  const params = new URLSearchParams({ 'body-format': 'storage' });
  return asJson(await asUser().requestConfluence(route`/wiki/api/v2/pages/${pageId}?${params}`), 'Reading linked Confluence page');
}
