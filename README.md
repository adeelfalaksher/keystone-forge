<div align="center">
<img src="static/icons/keystone.svg" width="80" alt="Keystone logo" />

# Keystone
**Knowledge-risk radar for Jira.** Identify concentration of working knowledge before an absence, prepare a handover, and review the exact changes before anything is written.

Codegeist 2026 · Apps for Software Teams · Best Agents (Rovo/Assignable Agents)

</div>

> Release status: production v3.0.0 deployed to Forge on December 21, 2026. The public distribution flow installed Jira and Confluence on an isolated demo site; the production Rovo agent proposed a handover, the human review executed it, and PLAT-33513 was created. A follow-up assignment-disclosure/readback fix passed local tests; its cloud deployment is not yet confirmed. See [verification](docs/VERIFICATION.md).

## Why Keystone

A service can depend on a single person long before a team notices. Git history alone misses Jira triage, decisions, support and incident work. Keystone estimates knowledge concentration from recorded work, makes the evidence inspectable, and turns it into an accountable handover. It measures team fragility, not individual performance or ability.

## How to use it

| Surface | Outcome |
|---|---|
| Overview and Areas | Ranked risk, concentration, reason codes, source work items |
| People | Recorded context, availability, editable selection of handover areas |
| What-if | Local recalculation from the visible scan; unique exposed issues, no duplicate counts |
| Jira issue panel | Relevant context holders and availability warning |
| Connected evidence | Live Jira remote links; read up to three same-site Confluence pages when connected and permitted. Clearly flags link-only/absent evidence |
| Review queue | Exact proposal, assigned successor, source keys, approve/reject, 30-day personal decision history |
| Rovo & MCP | Six read tools and two proposal tools; both reuse the same live services. Neither exposes approval/execution |
| Empty sites | A fictional workspace with a safe practice approval. Empty real projects can request three explicitly labelled, approved practice Jira tasks |

<img src="docs/images/03-overview.png" alt="Original Keystone overview" width="740" />

_Original submitted version screenshot. Live evidence is summarized in the verification report._

## Architecture

```mermaid
flowchart LR
  U[Jira Custom UI] --> S[Forge service]
  R[Rovo agent] --> A[8 actions]
  M[Rovo MCP] --> A
  A --> S
  S --> J[(Jira REST asUser)]
  S --> C[(Optional Confluence REST asUser)]
  S --> E[Deterministic risk engine]
  S --> P[Actor-bound proposal]
  P --> K[(Forge KVS)]
  U --> H[Review and approve]
  H --> V[Rebuild and compare fingerprint]
  V --> Q[Atomic one-time claim]
  Q --> J
  Q --> K
```

The Jira REST scan reads at most three pages / 300 recent issues. It does not serve a shared persisted source cache; all new scans use current user permissions. Jira security-level issues and restricted comments are conservatively omitted. Confluence reads are optional and do not affect the Jira fallback. No page text is persisted. Only same-origin numeric page identifiers from Jira remote links are accepted.

Analysis groups work by component, otherwise parent, otherwise first label. Assignee, reporter, status-transition and comment signals decay with a 180-day half-life. A bus factor counts the minimum contributors covering at least half the recorded share; a value of one is a concentration indicator, not proof that nobody else knows the work. Risk scores combine concentration, open work, idle context holders, and away status. The team-wide greedy metric is heuristic. Contributions, source coverage and scan limits are visible; no predictive HR decisions are supported.

## Human-approved actions

1. A person, Rovo, or an MCP client requests a proposal.
2. Backend builds a bounded draft from real sources and saves its fingerprint, initiator, action type, and a 15-minute expiration.
3. The signed-in initiator opens **Apps → Keystone → Review queue**. They can inspect the exact plan or reject it. In People, select the areas to include before requesting a review.
4. Approval rebuilds the draft with current permissions. Changed evidence expires the proposal. A conditional Forge KVS claim prevents concurrent or duplicate execution of the same review.
5. Real writes use Jira REST under the approving user. Each task reports created/skipped/uncertain; the follow-up patch accurately discloses Jira project-default assignment when no successor is selected, checks the actual assignee after creation, and flags mismatches for review; ambiguous POST failures are never blindly retried. The sample workspace simulates approval and never creates live Jira records.

## Security & privacy

- No external service or arbitrary URL fetch. User-level Jira and optional Confluence reads; the platform enforces source permissions.
- Authenticated actor taken from trusted Forge context, never from the model or UI input.
- Strict project/work-item keys, disambiguated people, real calendar dates, bounded queries.
- Read and proposal modules are reusable for Rovo and MCP; approval exists only as an authenticated Custom UI resolver.
- Sample availability is isolated to the current user. Real availability edits for others require Jira admin permission.
- Source content is labelled untrusted. Backend authorization and approval, rather than prompt text, guard writes.
- 30-day actor-scoped proposal/decision retention; 15-minute approval window; no raw page excerpts in storage.
- See [privacy](PRIVACY.md) for retained data and known limitations.

## Install and judge testing

See [Judge Testing](docs/JUDGE_TESTING.md) for exact prompts, permissions, installation, optional Confluence and MCP, live write and reset checks. The existing app ID remains unchanged. Use the distribution URL already present in the private Devpost form; never commit its signature. Do not run `forge register` for the existing app.

## Local development

Prerequisites: Node 22, npm, Forge CLI for live testing.

```bash
npm ci --ignore-scripts
npm --prefix static/app ci --ignore-scripts
npm test
npm run build:ui
node scripts/check-manifest.mjs
node scripts/benchmark.mjs
npm --prefix static/app run dev
```

The local dev server binds to loopback by default and uses the fictional data / mock Forge bridge only. Production build does not include the mock bridge. For authenticated testing, use the release checklist.

## Structure

```
manifest.yml              Jira UI, Rovo agent/actions/MCP, optional Confluence
agent/prompt.md           Evidence and authorization instructions
src/engine/               Pure deterministic engine and sample data
src/jira/                 REST client and normalizer
src/approval.js           Testable actor-bound review state machine
src/evidence.js           Same-site citation verification and bounded excerpts
src/validation.js         Strict boundary validation
src/service.js            Shared app service, proposal builders, execution
src/task-draft.js         Assignment-policy preview and outcome verification
src/index.js              Authenticated UI resolvers and Rovo/MCP tools
static/app/src/           React UI and isolated local bridge
test/                     Engine, approval abuse cases, evidence fallback
scripts/                  Vendor manifest and pure engine benchmark
docs/                     Judge guide, release checklist, Devpost draft
```

## Limitations

Live search is bounded to 300 items/three pages and Jira search may return partial comment/changelog expansions. Area scores reflect only observed activity; a contributor's name or share is not a performance score. Confluence is supplementary evidence, not input to the numeric Jira score. Page access requires a connected Confluence installation and user permission. Teamwork Graph and Bitbucket are not required or claimed. Live Rovo, Jira, linked Confluence, and owner-admin production distribution installation were verified. Independent non-owner admin installation and external MCP invocation remain unverified. A local mock is not proof of cloud deployment.

MIT · [License](LICENSE)
