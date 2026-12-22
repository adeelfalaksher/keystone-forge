// Resolve only same-site Confluence page IDs. Never fetch arbitrary remote link URLs.
export function confluenceReference(raw, origin) {
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:' || u.origin !== origin || u.username || u.password) return null;
    const id = u.pathname.match(/\/wiki\/(?:spaces\/[^/]+\/)?pages\/(\d{1,20})(?:\/|$)/)?.[1]
      || (u.pathname === '/wiki/pages/viewpage.action' ? u.searchParams.get('pageId') : null);
    if (!id || !/^\d{1,20}$/.test(id)) return null;
    return { id, url: `${origin}/wiki/pages/viewpage.action?pageId=${id}` };
  } catch { return null; }
}

export function pageSnippet(html) {
  return String(html || '').slice(0, 40000)
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&amp;|&lt;|&gt;|&quot;|&#39;/g, (m) =>
      ({ '&nbsp;': ' ', '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" }[m]))
    .replace(/\s+/g, ' ').trim().slice(0, 420);
}

export async function collectEvidence(area, jira, { sample = false } = {}) {
  const issues = [...new Map([...area.openIssues, ...area.recentIssues].map((i) => [i.key, i])).values()].slice(0, 4)
    .map(({ key, summary }) => ({ key, summary: String(summary).slice(0, 200), url: sample ? null : `/browse/${key}` }));
  if (sample || !issues.length) return { issues, pages: [], status: sample ? 'sample' : 'no-issues' };
  let origin;
  try { origin = await jira.siteOrigin(); } catch { return { issues, pages: [], status: 'links-unavailable' }; }
  const linked = await Promise.allSettled(issues.map((i) => jira.remoteLinks(i.key)));
  const found = new Map();
  for (let i = 0; i < linked.length; i++) {
    if (linked[i].status !== 'fulfilled' || !Array.isArray(linked[i].value)) continue;
    for (const remote of linked[i].value) {
      const ref = confluenceReference(remote.object?.url, origin);
      if (ref && !found.has(ref.id)) found.set(ref.id, { ...ref, sourceIssue: issues[i].key });
    }
  }
  const pages = await Promise.all([...found.values()].slice(0, 3).map(async (ref) => {
    try {
      const page = await jira.confluencePage(ref.id);
      return { ...ref, status: 'verified', title: String(page.title || 'Confluence page').slice(0, 200),
        version: page.version?.number ?? null, excerpt: pageSnippet(page.body?.storage?.value) };
    } catch { return { ...ref, status: 'link-only' }; }
  }));
  return { issues, pages, status: pages.some((p) => p.status === 'verified') ? 'connected' :
    pages.length ? 'confluence-not-connected-or-not-permitted' : linked.some((r) => r.status === 'rejected') ? 'links-unavailable' : 'no-linked-pages' };
}
