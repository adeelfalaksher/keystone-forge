# Release checklist

The currently submitted installation link points to the existing production app. These changes are a release candidate, not a verified Forge cloud release.

## Owner steps, authenticated
1. Use the existing Atlassian app owner account; do not register a different app ID. In a terminal, sign into Forge yourself using the official login flow. Do not share API tokens in chat or commit them.
2. Check out this upgrade branch. Use Node 22, run both frozen installs, npm test, npm run build:ui and forge lint.
3. Deploy to a development/staging environment and install to a developer Jira site. If already installed, upgrade the app. Confirm scope/compatibility migration prompts, keeping Jira required and optional Confluence. Verify that existing Jira-only installation works without Confluence.
4. Execute docs/JUDGE_TESTING.md with a fresh or authorized test site and a real project. Test two users (cross-user proposal denial; restricted issue and Confluence page denied), create tasks after approval, repeated approve, reject, stale data, and MCP/Rovo with the same signed-in actor.
5. Check logs for failed calls, Forge timeouts and Runs on Atlassian eligibility. Verify no source text or installation signature is printed. Test mobile/narrow UI and dark theme.
6. Once passed, merge the tested revision, build using production dependencies, run `forge deploy -e production`. In the developer console, go to Distribution and validate sharing for outside organizations. Copy the production Jira installation link into Devpost only if regenerated; verify it with an independent test admin. Optional Confluence is connected separately.
7. Replace old screenshots/demo only using actual deployed workflow. Record the first 5 minutes with risk → evidence → Rovo proposal → Review queue → real approved Jira records → audit. Keep the sample route clearly fictional. Update Devpost story and judge instructions from the draft AFTER deployment, retain Best Agents as the selected bonus prize.

## Verification boundary
Local vendor manifest validation is distinct from authenticated `forge lint`; the latter is required before deployment. The app installation URL reaches Atlassian login, but an independent install and newly deployed runtime have not yet been verified. The existing published submission is preserved.
