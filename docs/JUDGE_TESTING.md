# Judge testing guide (Forge production v3.0.0)

## Before installation
Production v3.0.0 was deployed on December 21, 2026. The existing Devpost production installation link is private to the judges. Use a Jira Cloud test site on which you are authorized to install apps. Rovo activation is required only for Rovo tests; Confluence and MCP are optional. No external account, API token, Teamwork Graph EAP access or paid backend is required from judges.

## 60-second safe walkthrough
1. Open the installation URL supplied in the Devpost Additional Info form, sign into Atlassian and select your Jira site. An administrator approves the requested permissions. Open Apps → Keystone.
2. On a fresh site, the fictional SAMPLE workspace initially displays a payments team. Inspect the Overview and an area. The UI explicitly labels sample data.
3. Open People → Omar Haddad. Select one or more handover areas. Press **Review practice tasks**. Inspect proposed task title, successor and exact source references in Review queue. Approve practice or reject. Decisions & activity records the result. No real Jira task is created.
4. Open What-if and select Omar and Maya. Observe distinct affected work-item count and affected areas. Select Availability for a sample person, review the change, then reject or approve practice. This affects only your own sample workspace.

## Real Jira execution
1. Choose a real project you can browse. If it has no visible recent work, press **Prepare 3 practice issues**, inspect the exact proposal and approve it. The three tasks are visibly labelled `keystone-demo` and contain fictional titles. You need Create Issues permission and a standard issue type with no additional mandatory fields. Scan the project again.
2. On a project with real contributors, choose a person in People, select handover areas, then Review handover tasks. Inspect proposed fields, assignee and evidence before approving. If no successor is selected, Jira may use its project default; the assignment-disclosure patch labels this explicitly and records the actual assignment when readable. Created tasks have the `keystone-handover` label.
3. Check the resulting keys in Decisions & activity and open them. Verify duplicate approvals are rejected. On an uncertain outcome, inspect Jira before preparing a fresh proposal.
4. Open a Jira ticket, expand **Keystone · context holders**. The panel derives its project from the actual issue key.
5. Practice cleanup: delete the clearly labelled practice issues only if you have permission. Keystone has no automatic deletion action.

## Rovo
Enable Rovo for the test site. Open Rovo Chat → Change agent → search Keystone. If the agent does not appear, verify the installation and Rovo access, allow indexing time, then use the equivalent UI flow below. Production agent discovery succeeded after indexing. The risk report and preparation of a real handover proposal were verified live. Try:
- "Where is our knowledge risk in SAMPLE?"
- "Show the evidence for Fraud Rules Engine in SAMPLE."
- "What happens if Omar Haddad is away in SAMPLE?"
- "Draft a handover plan for Omar Haddad in SAMPLE."
- "Prepare handover tasks for Omar Haddad in SAMPLE."

Rovo may first ask you to Confirm selected. This invokes the proposal action, not a Jira mutation. The final action creates a pending proposal. Open Apps → Keystone → Review queue. Approve practice. For a live project, replace SAMPLE with its Jira project key and use a visible contributor. A chat message saying approve cannot commit a proposal; the user must review in the Jira UI.

## Optional connected Confluence
Site admin connects Confluence to the existing app through Atlassian Administration. Jira remains required. On a Jira issue, select Add → Add web link and paste the address of a readable same-site Confluence page. This path was verified live. Open the issue's area → Verify source links. The agent's **Verify area evidence** action does the same. A verified result includes the page link, version, source Jira issue, and bounded excerpt. Link-only means the page was not retrieved; the Jira report still works. Try a restricted page from a user without access and verify no excerpt appears.

## Optional MCP
A site/org admin enables the Keystone tools for external Rovo MCP clients in Atlassian Administration. Authenticate the client using Atlassian's documented MCP connection flow. List Keystone's eight action tools. Call risk report or evidence; then request a handover proposal. Confirm that approval/execution is not exposed as an MCP tool. Review in Jira UI using the same account.

## Scopes
- `read:jira-work`, `read:jira-user`: current caller's visible Jira work and contributor metadata
- `write:jira-work`: reviewed Jira task creation
- `storage:app`: availability, settings, proposals, atomic claims and audit
- `read:page:confluence`: optional same-site linked page evidence

## Expected limits
300 recent items/three pages, at most four source issues/three linked pages per evidence request, 10 tasks per proposal, 15-minute proposal window. Scoring is a recorded-activity heuristic. No Teamwork Graph dependency, no external API key.
