# Keystone project story (production v3.0.0)

## Inspiration
A sprint, release or incident can suddenly stall when the only person who holds the necessary context is unavailable. Git history misses the operational decisions, issue discussions and documentation that teams rely on. Keystone gives software teams early warning of knowledge concentration and a safe, measurable workflow for distributing it.

## What it does
Keystone analyses permission-visible Jira activity to flag areas with concentrated context. The risk map explains each scoring reason and points to source work. The absence simulator recalculates the blast radius. The evidence view checks linked, same-site Confluence pages when they are connected and accessible. A handover plan identifies proposed successors and source items.

The Forge Rovo agent is configured with eight actions for retrieving context, explaining risk and preparing real work. The production agent was discovered and invoked successfully after indexing. It returned live risk 71/100 citing the three practice issue keys, staged a proposal, and after human approval created PLAT-33513. A user reviews the exact proposed tasks, assignees, reasons and sources in Jira's Review queue before creation. A server-enforced checkpoint binds the proposal to the initiator, expires it after 15 minutes, verifies that its evidence did not change and prevents duplicate approval. The decision history records creation, rejection and uncertain outcomes. An empty site has a fictional practice workspace, plus approved creation of three labelled practice issues in an empty live project.

## How we built it
Atlassian Forge (Node 22), Jira global page and issue panel, React/Vite, Jira REST as user, optional Confluence REST as user, eight actions reused in Rovo and MCP, and Forge KVS. The analysis engine uses 180-day time decay and deterministic concentration and risk scoring. Real source scans use current user permissions, with explicit bounded coverage and no shared issue snapshot. The approval layer keeps the LLM outside the write authority boundary.

## Challenges and accomplishments
- Live Jira and linked Confluence read verified on an isolated demo site; Jira-only fallback is covered by contract tests.
- Changed live evidence invalidates approval. No blind retry of uncertain writes.
- Ambiguous person matches fail closed. Multi-component issues count once in overall open-work exposure.
- Practice workspace can exercise the complete approval flow without changing real records.
- Live test: after explicit approval, Keystone created three real, labelled practice issues (PLAT-33510, PLAT-33511, PLAT-33512). A fresh scan reported risk 71/100, bus factor 1, and 100% of open work concentrated. Keystone retrieved a linked Confluence page and showed the originating Jira issue. Authenticated Forge lint and production v3.0.0 deployment succeeded; the existing production installation link installed both products under the app owner admin. External-admin installation and remote MCP invocation were not tested. The assignment-disclosure patch is locally tested and cloud deployment is not confirmed. No measured human time savings are claimed.

## Impact
Before: a lead manually correlates issue activity, context owners, linked documentation, absence effects and proposed handovers. After: Keystone gathers the observable sources, ranks the risk and creates a reviewable plan in one workflow. Track time from selecting a project to approving a useful handover; compare with the same task performed manually. The pure-engine benchmark is reproducible but excludes Forge/Rovo network latency and is not a human time-saving measurement.

## Category & technology
Apps for Software Teams. Selected bonus: Best Agents (Rovo/Assignable Agents). Keystone also exposes the same eight actions via Atlassian MCP; the Devpost form only allows one selected bonus. Jira is the required product; Confluence is optional, read-only. Teamwork Graph is not claimed.

## Judge setup
See the repository's Judge Testing guide. Install via the Devpost installation link, open Apps → Keystone, explore SAMPLE or a real project, exercise Rovo proposal → human approval, and inspect structured decision history.
