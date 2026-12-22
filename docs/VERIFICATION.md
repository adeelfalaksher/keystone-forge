# Release verification (December 21, 2026)

| Check | Result |
| --- | --- |
| Node unit tests | 28 passed, 0 failed (25 before the assignment patch; previous baseline: 10) |
| Production Custom UI build | Passed, Vite 7.3.8 |
| Fictional/mock Custom UI build | Passed |
| Local Atlassian manifest schema and semantic validation | Passed; app.rovo validated separately for documented vendor schema lag |
| Root and frontend npm audit after non-forced dependency updates | 0 known vulnerabilities reported in each |
| Pure risk engine, 221 fictional issues, 100 iterations | 3.45 ms median; 16.16 ms p95 on this local run |
| Authenticated Forge CLI 16.2.0 lint | No issues found during staging deploy |
| Cloud staging deployment | 2.0.0 deployed successfully; Runs on Atlassian eligible |
| GitHub Actions for Rovo metadata revision a6d4d41 | Passed |
| Additional resolver contract checks using mocked Atlassian endpoints | 11/11 passed |
| Local real-browser UI practice walkthrough | Passed; explicit fictional data, no console errors |
| Live Jira + Confluence staging install | Passed on a freshly provisioned Atlassian demo site |
| Live Jira human-approved write | Three labelled fictional practice issues created: PLAT-33510, PLAT-33511, PLAT-33512; audit reports 3 created, 0 skipped, 0 need verification |
| Live risk analysis | Three visible items, risk 71/100, bus factor 1, 100% concentrated open work |
| Live cross-product evidence retrieval | Linked Confluence page 2687139 (Getting started in Confluence from Jira), source PLAT-33512; page content verified |
| Authenticated production Forge deployment | v3.0.0, no lint issues, Runs on Atlassian eligible; deployed Dec 21, 17:07:54 UTC |
| Production share-link consent page | Opened successfully; latest Jira, storage and optional Confluence scopes shown |
| Production installation via shared link | Owner-admin installed Jira and Confluence successfully on the isolated demo site after removing staging |
| Live production Rovo risk action | Keystone discovered after indexing; report returned risk 71, bus factor 1, and cited PLAT-33510/33511/33512 |
| Live production Rovo handover | Chat confirmed the proposal action; no issue created until human review; pending proposal appeared in Review queue |
| Live production approved Jira write | PLAT-33513 created; audit reported 1 created, 0 skipped, 0 need verification; actual Jira record had original source keys |
| Assignment-disclosure follow-up patch | Found Jira's default assignee applied despite old preview saying Unassigned; patch labels project default and verifies recorded assignment; 3 new tests passed, production build passed. Deployment attempted; cloud completion not confirmed |

The benchmark excludes REST requests, storage and Rovo response time. It is not a measure of human time saved. Re-run with `node scripts/benchmark.mjs`.

The tests cover actor isolation, pending review before mutation, replay protection, stale preview rejection, expiry, rejection, uncertain outcomes, strict inputs, source access fallback, bounded page excerpts, sample separation, risk and overlapping work-item counts.

## Verification boundary
- The existing production link successfully installed both products on the demo site using the app owner admin account. An independent external-account installation and remote MCP invocation remain unverified.
- Live access denial by a second user has not been tested; the actor isolation and restricted-source fallback were exercised in local contract tests.
- Live Jira writes used approved fictional practice tasks in an isolated demo site; the results are actual Jira issue records, not fabricated sample responses.
- Local browser interaction used the explicitly fictional sample mode and mocked endpoints, not real Atlassian cloud operations.
- NPM reported existing React peer-dependency warnings during installation; both UI builds succeeded. No audit result establishes the absence of all security risks.

The v3.0.0 deployment and verified Rovo, Jira, and Confluence outcomes above are separate from the locally tested assignment-disclosure patch, unverified remote MCP and external-admin installation. The demo site is temporary; judge testing should use an authorized independent site.
