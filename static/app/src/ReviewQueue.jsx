import { useCallback, useEffect, useState } from 'react';
import { router } from '@forge/bridge';
import { call, Icon } from './ui.jsx';

const names = { handover: 'Handover tasks', availability: 'Availability change', seed: 'Practice issue creation' };
const labels = { pending: 'Awaiting review', applied: 'Completed', simulated: 'Practice completed', rejected: 'Rejected', expired: 'Expired', processing: 'Processing', needs_attention: 'Needs verification' };
const time = (n) => new Date(n).toLocaleString();
function SourceKeys({ keys = [], sample }) {
  if (!keys.length) return null;
  return <div className="source-keys">{keys.map((k) => <button className="source-key" key={k} disabled={sample} onClick={() => router.open(`/browse/${k}`)}>{k}</button>)}</div>;
}
export function ReviewQueue({ initialId, onChange }) {
  const [rows, setRows] = useState([]);
  const [selected, setSelected] = useState(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    setLoading(true);
    try { setRows(await call('listProposals')); } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }, []);
  const open = useCallback(async (id) => {
    setSelected(null); setError(''); setBusy(true);
    try { setSelected(await call('reviewProposal', { id })); } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }, []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (initialId) open(initialId); }, [initialId, open]);
  async function decide(decision) {
    if (!selected || busy) return;
    setBusy(true); setError('');
    try {
      const result = await call('decideProposal', { id: selected.id, decision });
      setSelected(null); await load(); onChange?.(result);
    } catch (e) { setError(e.message); setSelected(null); await load(); }
    finally { setBusy(false); }
  }
  return <div className="fade-in review-layout">
    <section className="card review-heading"><div><h2>Review queue</h2><p className="muted">Proposals from Keystone, Rovo and MCP wait here. Nothing changes until you review and approve.</p></div><button className="btn" onClick={load} disabled={loading || busy}><Icon.refresh /> Refresh</button></section>
    {error && <div role="alert" className="callout" style={{ '--c': 'var(--critical)' }}>{error}</div>}
    {selected && <section className="card review-preview" aria-label="Review proposed changes">
      <div className="card-head"><h2>{names[selected.kind]}</h2><span className="badge">{selected.sample ? 'Fictional practice' : selected.projectKey}</span></div>
      <p className="faint">Expires {time(selected.expiresAt)} · Requested by you via {selected.source}</p>
      {selected.preview.kind === 'availability' ? <div className="review-item"><h3>{selected.preview.person}: {selected.preview.status}{selected.preview.date ? ' · ' + selected.preview.date : ''}</h3><p className="muted">{selected.preview.reason}</p></div> :
        selected.preview.tasks.map((t) => <div className="review-item" key={t.fields.labels[1]}><h3>{t.title}</h3><p className="muted">{t.reason}</p><p className="faint">Proposed assignee: {t.assignee}</p><SourceKeys keys={t.evidence} sample={selected.sample} /></div>)}
      <div className="review-bar"><p className="faint">{selected.sample ? 'Practice only. No Jira issues or real accounts change.' : 'Approval runs the exact reviewed proposal under your Jira permissions. Changed evidence invalidates the preview.'}</p><div className="controls"><button className="btn" disabled={busy} onClick={() => decide('reject')}>Reject</button><button className="btn primary" disabled={busy} onClick={() => decide('approve')}><Icon.check />{busy ? 'Working…' : selected.sample ? 'Approve practice' : 'Approve and execute'}</button></div></div>
    </section>}
    <section className="card">
      <div className="card-head"><h2>Decisions & activity</h2><span className="faint">Your history • 30 days</span></div>
      {loading && <p className="muted">Loading decisions…</p>}
      {!loading && rows.length === 0 && <div className="empty"><h3>No proposals yet</h3><p className="muted">Open a person’s handover plan or ask Keystone in Rovo to prepare a change.</p></div>}
      {rows.map((r) => <article key={r.id} className="audit-row">
        <div className="row"><div className="grow"><h3>{names[r.kind] || r.kind}</h3><p className="faint">{r.sample ? 'Practice workspace' : r.projectKey} · {r.source} · {time(r.createdAt)}</p></div><span className={'badge ' + (r.status === 'pending' ? 'sample' : '')}>{labels[r.status] || r.status}</span></div>
        {r.status === 'pending' && <button className="btn" disabled={busy} onClick={() => open(r.id)}>Review proposal</button>}
        {r.outcome && <><p>{r.outcome.message}</p><SourceKeys keys={r.outcome.citations} sample={r.sample} />{r.outcome.outcomes?.map((o, i) => <div className="review-item" key={i}><div className="row muted"><span className="grow">{o.title} · {o.state.replaceAll('_', ' ')}{o.reason ? ': ' + o.reason : ''}</span>{o.key && <SourceKeys keys={[o.key]} sample={r.sample} />}</div>{o.actualAssignee && <p className="faint">Jira assignee at creation: {o.actualAssignee}</p>}{o.rationale && <p className="faint">{o.rationale}</p>}<SourceKeys keys={o.evidence} sample={r.sample} /></div>)}</>}
      </article>)}
    </section>
  </div>;
}
