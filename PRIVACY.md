# Keystone privacy policy

Keystone is a Forge app. It uses Atlassian APIs and Forge KVS; it does not send Jira/Confluence source content to external services.

**Read:** visible Jira work-item metadata, comment authors, and status transitions under the user's own permissions. Restricted comments and security-level issues are omitted from project analytics. Optional connected Confluence pages are read as the caller, with bounded excerpts shown only in the evidence result. Source text is not stored by the upgraded source scanner; existing earlier-version caches are no longer served.

**Store:** default project settings; minimal recorded availability (account ID, status, dates); separate per-user sample availability; proposal intent, fingerprint and timestamps; one-time claim; outcome metadata including approved task titles, resulting keys and evidence keys, and the observed assignee display name when available after task creation. Proposals expire for approval after 15 minutes; proposal/decision storage has a 30-day TTL, claim storage 31 days, task write leases ten minutes. Availability settings persist until changed. Old availability entries from the prior version are read during migration without exposing private notes.

**Access:** proposals and decision history are actor-bound. A current project access check gates live project history. Jira/Confluence enforce permissions on content retrieval. No approval tool is exposed to Rovo or MCP. Availability for another real user requires Jira admin permission. Practice data is fictional and isolated.

**Writes:** Jira practice tasks or handover tasks are created only after the initiating user approves in the Jira UI. An uncertain outcome is recorded rather than automatically retried. The app provides no destructive Jira action.

**Intent:** estimate risk to teams, not assess employee performance. Do not use these signals for hiring, discipline or performance decisions.

**Removal:** previous-version data remains subject to Forge retention until removed; no new issue snapshots are written. Users can set availability back to Available. Uninstallation follows Atlassian's storage retention rules.
