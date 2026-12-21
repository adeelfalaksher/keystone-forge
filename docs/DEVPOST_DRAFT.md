# Keystone upgraded project story (publish only after live validation)

## Inspiration
A sprint, release or incident can suddenly stall when the only person who holds the necessary context is unavailable. Git history misses the operational decisions, issue discussions and documentation that teams rely on. Keystone gives software teams early warning of knowledge concentration and a safe, measurable workflow for distributing it.

## What it does
Keystone analyses permission-visible Jira activity to flag areas with concentrated context. The risk map explains each scoring reason and points to source work. The absence simulator recalculates the blast radius. The evidence view checks linked, same-site Confluence pages when they are connected and accessible. A handover plan identifies proposed successors and source items.

The Rovo agent can retrieve context, explain risk and prepare real work. A user reviews the exact proposed tasks, assignees, reasons and sources in Jira's Review queue before creation. A server-enforced checkpoint binds the proposal to the initiator, expires it after 15 minutes, verifies that its evidence did not change and prevents duplicate approval. The decision history records creation, rejection and uncertain outcomes. An empty site has a fictional practice workspace, plus approved creation of three labelled practice issues in an empty live project.

## How we built it
Atlassian Forge (Node 22), Jira global page and issue panel, React/Vite, Jira REST as user, optional Confluence REST as user, eight actions reused in Rovo and MCP, and Forge KVS. The analysis engine uses 180-day time decay and deterministic concentration and risk scoring. Real source scans use current user permissions, with explicit bounded coverage and no shared issue snapshot. The approval layer keeps the LLM outside the write authority boundary.

## Challenges and accomplishments
- Reliable on both Jira-only and connected Confluence installations, with clear link-only fallback.
- Changed live evidence invalidates approval. No blind retry of uncertain writes.
- Ambiguous person matches fail closed. Multi-component issues count once in overall open-work exposure.
- Practice workspace can exercise the complete approval flow without changing real records.
- Real feedback and hard numbers should come from the documented benchmark and verified live test, not an invented claim about hours saved.

## Impact
Before: a lead manually correlates issue activity, context owners, linked documentation, absence effects and proposed handovers. After: Keystone gathers the observable sources, ranks the risk and creates a reviewable plan in one workflow. Track time from selecting a project to approving a useful handover; compare with the same task performed manually. The pure-engine benchmark is reproducible but excludes Forge/Rovo network latency and is not a human time-saving measurement.

## Category & technology
Apps for Software Teams. Selected bonus: Best Agents (Rovo/Assignable Agents). Keystone also exposes the same eight actions via Atlassian MCP; the Devpost form only allows one selected bonus. Jira is the required product; Confluence is optional, read-only. Teamwork Graph is not claimed.

## Judge setup
See the repository's Judge Testing guide. Install via the Devpost installation link, open Apps → Keystone, explore SAMPLE or a real project, exercise Rovo proposal → human approval, and inspect structured decision history.
