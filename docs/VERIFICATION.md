# Local verification (December 21, 2026)

| Check | Result |
| --- | --- |
| Node unit tests | 25 passed, 0 failed (previous baseline: 10) |
| Production Custom UI build | Passed, Vite 7.3.8 |
| Fictional/mock Custom UI build | Passed |
| Local Atlassian manifest schema and semantic validation | Passed |
| Root and frontend npm audit after non-forced dependency updates | 0 known vulnerabilities reported in each |
| Pure risk engine, 221 fictional issues, 100 iterations | 3.45 ms median; 16.16 ms p95 on this local run |

The benchmark excludes REST requests, storage and Rovo response time. It is not a measure of human time saved. Re-run with `node scripts/benchmark.mjs`.

The tests cover actor isolation, pending review before mutation, replay protection, stale preview rejection, expiry, rejection, uncertain outcomes, strict inputs, source access fallback, bounded page excerpts, sample separation, risk and overlapping work-item counts.

## Not yet verified
- Authenticated `forge lint` was blocked by missing Forge login. The vendor manifest check is not a replacement.
- The private judge installation link reached Atlassian login; an independent fresh-site installation has not been completed.
- Live Jira permissions, actual Jira issue creation, optional Confluence migration and retrieval, Rovo invocation, MCP invocation, and the production deployment require owner-authenticated cloud tests.
- The local mock UI compiled, but automated browser interaction could not run because the available Chromium executable was missing. Perform the visual walkthrough in the judge guide.
- NPM reported existing React peer-dependency warnings during installation; both UI builds succeeded. No audit result establishes the absence of all security risks.

This is a candidate revision. Use the release checklist before merging/deploying or changing the submitted project story and video.
