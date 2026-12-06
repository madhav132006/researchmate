import React, { useState } from 'react';
import { CheckCircle2, Copy, Search, ShieldCheck } from 'lucide-react';
import { apiRequest } from '../api/client';

export default function CitationsView({ papers, onPaperUpdated }) {
  const [style, setStyle] = useState('ieee');
  const [copiedId, setCopiedId] = useState('');
  const [crossrefResults, setCrossrefResults] = useState({});
  const [checkingId, setCheckingId] = useState('');

  async function toggleVerify(paper) {
    const { paper: updated } = await apiRequest(`/api/papers/${paper._id}/verify`, {
      method: 'PATCH',
      body: JSON.stringify({ section: 'citations', verified: !paper.citations?.verified }),
    });
    onPaperUpdated(updated);
  }

  async function checkCrossref(paper) {
    try {
      setCheckingId(paper._id);
      const res = await apiRequest('/api/recommendations/verify-citation', {
        method: 'POST',
        body: JSON.stringify({ doi: paper.doi, title: paper.title }),
      });
      setCrossrefResults((prev) => ({ ...prev, [paper._id]: res }));
    } finally {
      setCheckingId('');
    }
  }

  function copyCitation(id, text) {
    navigator.clipboard.writeText(text || '');
    setCopiedId(id);
    setTimeout(() => setCopiedId(''), 1500);
  }

  function copyAll() {
    const all = papers.map((p, idx) => `[${idx + 1}] ${p.citations?.[style] || ''}`).join('\n\n');
    copyCitation('all', all);
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <h3 style={{ margin: 0 }}>Citation & Reference Manager</h3>
            <p style={{ margin: '2px 0 0', fontSize: 13.5, color: 'var(--text-light)' }}>
              Format references across all project papers and verify bibliographic records against Crossref.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <select className="select" style={{ width: 130 }} value={style} onChange={(e) => setStyle(e.target.value)}>
              <option value="ieee">IEEE</option>
              <option value="apa">APA</option>
              <option value="mla">MLA</option>
              <option value="bibtex">BibTeX</option>
            </select>
            <button type="button" className="btn btn-primary" onClick={copyAll} disabled={papers.length === 0}>
              <Copy size={14} /> {copiedId === 'all' ? 'Copied Bibliography' : 'Copy All'}
            </button>
          </div>
        </div>
      </div>

      {papers.map((paper) => {
        const cr = crossrefResults[paper._id];
        return (
          <div key={paper._id} className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, marginBottom: 10 }}>
              <div>
                <h4 style={{ margin: '0 0 4px' }}>{paper.title}</h4>
                <div style={{ fontSize: 12.5, color: 'var(--text-light)' }}>
                  {paper.authors?.join(', ') || 'Unknown Author'} • {paper.year || 'n.d.'} {paper.doi ? `• DOI: ${paper.doi}` : ''}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => checkCrossref(paper)}
                  disabled={checkingId === paper._id}
                >
                  <Search size={13} /> {checkingId === paper._id ? 'Checking...' : 'Check Crossref'}
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${paper.citations?.verified ? 'badge-success' : ''}`}
                  onClick={() => toggleVerify(paper)}
                >
                  <ShieldCheck size={14} /> {paper.citations?.verified ? 'Verified' : 'Mark Verified'}
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => copyCitation(paper._id, paper.citations?.[style])}
                >
                  <Copy size={13} /> {copiedId === paper._id ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>

            {style === 'bibtex' ? (
              <pre className="code-block">{paper.citations?.bibtex}</pre>
            ) : (
              <div style={{ padding: 12, background: 'var(--bg)', borderRadius: 8, border: '1px solid var(--border)', fontSize: 13.5 }}>
                {paper.citations?.[style]}
              </div>
            )}

            {cr && (
              <div className={`alert ${cr.matched ? 'alert-info' : 'alert-warning'}`} style={{ marginTop: 10 }}>
                <CheckCircle2 size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                {cr.matched ? (
                  <div>
                    <strong>Crossref Match:</strong> {cr.record.title} ({cr.record.year}) — {cr.record.venue || 'Indexed'} • DOI: {cr.record.doi}
                  </div>
                ) : (
                  <span>{cr.message}</span>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
