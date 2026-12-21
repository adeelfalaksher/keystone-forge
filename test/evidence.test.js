import { test } from 'node:test';
import assert from 'node:assert/strict';
import { confluenceReference, collectEvidence, pageSnippet } from '../src/evidence.js';

const origin = 'https://example.atlassian.net';
const area = { openIssues:[{key:'PAY-1',summary:'Open work'}], recentIssues:[{key:'PAY-2',summary:'Prior decision'}] };
test('only same-site https Confluence page IDs are allowed', () => {
  assert.equal(confluenceReference(origin + '/wiki/spaces/ENG/pages/123/Runbook', origin).id, '123');
  assert.equal(confluenceReference(origin + '/wiki/pages/viewpage.action?pageId=123', origin).id, '123');
  for (const u of ['http://example.atlassian.net/wiki/spaces/ENG/pages/123', 'https://evil.invalid/wiki/pages/123', 'https://example.atlassian.net.evil.invalid/wiki/pages/123', origin + '/wiki/pages/abc', 'https://a@example.atlassian.net/wiki/pages/123']) assert.equal(confluenceReference(u, origin), null);
});
test('linked page verification uses authenticated page IDs, deduplication and sanitized excerpts', async () => {
  let calls = 0;
  const fake = { siteOrigin: async () => origin, remoteLinks: async () => [{object:{url:origin+'/wiki/spaces/ENG/pages/123/Runbook'}},{object:{url:'https://evil.invalid/wiki/pages/456'}}],
    confluencePage: async (id) => { calls++; assert.equal(id, '123'); return {title:'Runbook', version:{number:3},body:{storage:{value:'<p>Procedure</p><script>bad()</script>'}}}; } };
  const result = await collectEvidence(area, fake);
  assert.equal(calls, 1); assert.equal(result.pages[0].excerpt, 'Procedure'); assert.equal(result.status, 'connected'); assert.equal(result.pages[0].sourceIssue, 'PAY-1');
});
test('unavailable Confluence degrades to link-only, no invented content', async () => {
  const fake = {siteOrigin:async()=>origin,remoteLinks:async()=>[{object:{url:origin+'/wiki/pages/123'}}],confluencePage:async()=>{throw Error('403');}};
  const result = await collectEvidence(area,fake);
  assert.equal(result.status,'confluence-not-connected-or-not-permitted'); assert.equal(result.pages[0].status,'link-only'); assert.equal(result.pages[0].excerpt,undefined);
});
test('fictional workspace makes no network calls', async () => {
  const result = await collectEvidence(area,{}, {sample:true});
  assert.equal(result.status,'sample'); assert.equal(result.issues[0].url,null); assert.equal(result.pages.length,0);
});
test('page excerpts are bounded', () => assert.equal(pageSnippet('x'.repeat(900)).length,420));
