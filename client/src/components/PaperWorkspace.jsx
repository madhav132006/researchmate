import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Copy,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { apiRequest } from '../api/client';

export default function PaperWorkspace({
  papers,
  selectedPaperId,
  onSelectPaper,
  onPaperUpdated,
  onPaperDeleted,
  onOpenUpload,
}) {
  const [paperDetail, setPaperDetail] = useState(null);
  const [subTab, setSubTab] = useState('summary');
  const [busyTask, setBusyTask] = useState('');
  const [copiedKey, setCopiedKey] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!selectedPaperId) {
      setPaperDetail(null);
      return;
    }
    let cancelled = false;
    apiRequest(`/api/papers/${selectedPaperId}`)
      .then(({ paper }) => {
        if (!cancelled) setPaperDetail(paper);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedPaperId]);

  async function runAnalysis(task) {
    if (!paperDetail) return;
    try {
      setBusyTask(task);
      setError('');
      const { paper } = await apiRequest(`/api/papers/${paperDetail._id}/analyze`, {
        method: 'POST',
        body: JSON.stringify({ task }),
      });
      setPaperDetail(paper);
      onPaperUpdated(paper);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyTask('');
    }
  }

  async function toggleVerify(section, current) {
    if (!paperDetail) return;
    try {
      const { paper } = await apiRequest(`/api/papers/${paperDetail._id}/verify`, {
        method: 'PATCH',
        body: JSON.stringify({ section, verified: !current }),
      });
      setPaperDetail(paper);
      onPaperUpdated(paper);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDelete(id) {
    if (!window.confirm('Delete this paper and its extracted analyses?')) return;
    await apiRequest(`/api/papers/${id}`, { method: 'DELETE' });
    onPaperDeleted(id);
  }

  function copyText(key, text) {
    navigator.clipboard.writeText(text || '');
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(''), 1500);
  }

  if (papers.length === 0) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: 48 }}>
        <h3 style={{ marginTop: 0 }}>No Research Papers Uploaded Yet</h3>
        <p style={{ color: 'var(--text-light)', maxWidth: 440, margin: '0 auto 18px' }}>
          Upload a PDF, TXT, or Markdown paper to trigger automated text preparation, summarization, keyword extraction, and gap analysis.
        </p>
        <button type="button" className="btn btn-primary" onClick={onOpenUpload}>
          Upload First Paper
        </button>
      </div>
    );
  }

  const filteredPapers = papers.filter((p) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      p.title?.toLowerCase().includes(q) ||
      p.authors?.some((a) => a.toLowerCase().includes(q)) ||
      p.insights?.keywords?.some((k) => k.toLowerCase().includes(q))
    );
  });

  return (
    <div className="paper-split">
      <div className="card" style={{ padding: 14, minWidth: 0 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <span className="field-label" style={{ margin: 0 }}>Project Papers ({papers.length})</span>
          <button type="button" className="btn btn-sm btn-primary" onClick={onOpenUpload}>
            + Upload
          </button>
        </div>
        <input
          className="input"
          style={{ marginBottom: 10, padding: '6px 9px', fontSize: 13 }}
          placeholder="Filter by title or keyword..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {filteredPapers.map((p) => {
            const active = p._id === selectedPaperId;
            return (
              <div
                key={p._id}
                onClick={() => onSelectPaper(p._id)}
                style={{
                  padding: '10px 12px',
                  borderRadius: 8,
                  border: `1px solid ${active ? 'var(--primary)' : 'var(--border)'}`,
                  background: active ? 'var(--primary-soft)' : 'var(--surface)',
                  cursor: 'pointer',
                }}
              >
                <div style={{ fontWeight: 600, fontSize: 13.5, marginBottom: 4 }}>{p.title}</div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, color: 'var(--text-light)' }}>
                  <span>{p.year || 'n.d.'} • {p.wordCount || 0} words</span>
                  {p.summary?.verified && <CheckCircle2 size={14} color="var(--success)" />}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div style={{ minWidth: 0 }}>
        {error && (
          <div className="alert alert-error" style={{ marginBottom: 14 }}>
            <span>{error}</span>
          </div>
        )}

        {paperDetail ? (
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, marginBottom: 14 }}>
              <div>
                <h2 style={{ margin: '0 0 6px', fontSize: 19 }}>{paperDetail.title}</h2>
                <div style={{ fontSize: 13, color: 'var(--text-muted)', display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                  <span>{paperDetail.authors?.length ? paperDetail.authors.join(', ') : 'Authors not specified'}</span>
                  <span>•</span>
                  <span>{paperDetail.venue || paperDetail.fileName} ({paperDetail.year || 'n.d.'})</span>
                </div>
                <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
                  <span className="badge">{paperDetail.pageCount} pages</span>
                  <span className="badge">{paperDetail.wordCount} words</span>
                  <span className="badge">{paperDetail.chunkCount} semantic chunks</span>
                  <span className="badge badge-primary">
                    <Clock size={12} /> Ingest {paperDetail.pipelineMetrics?.ingestionMs || 0} ms • AI {paperDetail.pipelineMetrics?.lastTaskMs || 0} ms
                  </span>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => runAnalysis('all')}
                  disabled={Boolean(busyTask)}
                >
                  <RefreshCw size={14} /> {busyTask === 'all' ? 'Running...' : 'Re-run All'}
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-danger"
                  onClick={() => handleDelete(paperDetail._id)}
                  title="Delete paper"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>

            <div className="tabs">
              {[
                ['summary', 'Abstractive Summary'],
                ['insights', 'Keywords & Insights'],
                ['gaps', 'Research Gaps'],
                ['citations', 'Citations'],
                ['source', 'Cleaned Source Text'],
              ].map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={`tab-btn ${subTab === id ? 'active' : ''}`}
                  onClick={() => setSubTab(id)}
                >
                  {label}
                </button>
              ))}
            </div>

            {subTab === 'summary' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                  <span className="badge">
                    <Sparkles size={12} /> Engine: {paperDetail.summary?.provider || 'pending'} ({paperDetail.summary?.processingMs || 0} ms)
                  </span>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      type="button"
                      className={`btn btn-sm ${paperDetail.summary?.verified ? 'badge-success' : ''}`}
                      onClick={() => toggleVerify('summary', paperDetail.summary?.verified)}
                    >
                      <ShieldCheck size={14} />
                      {paperDetail.summary?.verified ? 'Verified Against Source' : 'Mark as Verified'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => runAnalysis('summary')}
                      disabled={Boolean(busyTask)}
                    >
                      {busyTask === 'summary' ? 'Summarizing...' : 'Regenerate Summary'}
                    </button>
                  </div>
                </div>

                {[
                  ['Executive Overview', paperDetail.summary?.overview],
                  ['Research Objective', paperDetail.summary?.objective],
                  ['Methodology & Architecture', paperDetail.summary?.methodology],
                  ['Key Findings & Results', paperDetail.summary?.keyFindings],
                  ['Stated Limitations', paperDetail.summary?.limitations],
                  ['Conclusion', paperDetail.summary?.conclusion],
                ].map(([heading, content]) => (
                  <div key={heading} style={{ padding: 14, borderRadius: 8, background: 'var(--bg)', border: '1px solid var(--border)' }}>
                    <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--primary)', marginBottom: 4 }}>{heading}</div>
                    <div style={{ fontSize: 14, color: 'var(--text)' }}>{content || 'Not generated yet.'}</div>
                  </div>
                ))}
              </div>
            )}

            {subTab === 'insights' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="badge">Engine: {paperDetail.insights?.provider || 'pending'}</span>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => runAnalysis('insights')}
                    disabled={Boolean(busyTask)}
                  >
                    {busyTask === 'insights' ? 'Extracting...' : 'Refresh Insights'}
                  </button>
                </div>

                <div>
                  <div className="field-label">Extracted Keywords & Concepts</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {(paperDetail.insights?.keywords || []).map((kw) => (
                      <span key={kw} className="badge badge-primary">{kw}</span>
                    ))}
                  </div>
                </div>

                {paperDetail.insights?.datasetsOrMetrics?.length > 0 && (
                  <div>
                    <div className="field-label">Detected Acronyms / Metrics / Datasets</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                      {paperDetail.insights.datasetsOrMetrics.map((m) => (
                        <span key={m} className="badge">{m}</span>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <div className="field-label">Core Empirical Takeaways</div>
                  <ul style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {(paperDetail.insights?.takeaways || []).map((item, idx) => (
                      <li key={idx} style={{ fontSize: 14 }}>{item}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            {subTab === 'gaps' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div className="alert alert-warning">
                  <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>{paperDetail.researchGaps?.disclaimer}</span>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <button
                    type="button"
                    className={`btn btn-sm ${paperDetail.researchGaps?.verified ? 'badge-success' : ''}`}
                    onClick={() => toggleVerify('researchGaps', paperDetail.researchGaps?.verified)}
                  >
                    <ShieldCheck size={14} />
                    {paperDetail.researchGaps?.verified ? 'Reviewed by Researcher' : 'Mark Gaps Reviewed'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => runAnalysis('gaps')}
                    disabled={Boolean(busyTask)}
                  >
                    {busyTask === 'gaps' ? 'Analyzing...' : 'Re-analyze Gaps'}
                  </button>
                </div>

                {(paperDetail.researchGaps?.gaps || []).map((g, i) => (
                  <div key={i} className="card" style={{ padding: 14, background: 'var(--bg)' }}>
                    <h4 style={{ margin: '0 0 6px', fontSize: 14.5 }}>{g.title}</h4>
                    <p style={{ margin: '0 0 8px', fontSize: 13.5, color: 'var(--text-muted)' }}>{g.description}</p>
                    {g.evidenceFromPaper && (
                      <div style={{ fontSize: 12.5, color: 'var(--text-light)', marginBottom: 6 }}>
                        <strong>Source Evidence:</strong> "{g.evidenceFromPaper}"
                      </div>
                    )}
                    <div style={{ fontSize: 13, color: 'var(--primary)' }}>
                      <strong>Suggested Direction:</strong> {g.suggestedDirection}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {subTab === 'citations' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div className="alert alert-info">
                  <ShieldCheck size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>
                    Verify author names, venue, year, and DOI against the original publication before citing (Responsible AI Guardrail).
                  </span>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    className={`btn btn-sm ${paperDetail.citations?.verified ? 'badge-success' : ''}`}
                    onClick={() => toggleVerify('citations', paperDetail.citations?.verified)}
                  >
                    <ShieldCheck size={14} />
                    {paperDetail.citations?.verified ? 'Citation Verified' : 'Verify Citation Metadata'}
                  </button>
                </div>

                {['ieee', 'apa', 'mla', 'bibtex'].map((fmt) => (
                  <div key={fmt} style={{ padding: 12, borderRadius: 8, border: '1px solid var(--border)', background: 'var(--bg)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                      <strong style={{ fontSize: 12, textTransform: 'uppercase', color: 'var(--text-light)' }}>{fmt}</strong>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => copyText(fmt, paperDetail.citations?.[fmt])}
                      >
                        <Copy size={13} /> {copiedKey === fmt ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                    {fmt === 'bibtex' ? (
                      <pre className="code-block">{paperDetail.citations?.bibtex}</pre>
                    ) : (
                      <div style={{ fontSize: 13.5, overflowWrap: 'anywhere' }}>{paperDetail.citations?.[fmt]}</div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {subTab === 'source' && (
              <div>
                <p style={{ fontSize: 13, color: 'var(--text-light)', marginTop: 0 }}>
                  Normalized corpus prepared by Stage 2 of the ResearchMate pipeline for source-grounded cross-checking.
                </p>
                <pre
                  style={{
                    whiteSpace: 'pre-wrap',
                    background: 'var(--bg)',
                    border: '1px solid var(--border)',
                    borderRadius: 8,
                    padding: 14,
                    fontSize: 13,
                    maxHeight: 460,
                    overflowY: 'auto',
                  }}
                >
                  {paperDetail.cleanedText}
                </pre>
              </div>
            )}
          </div>
        ) : (
          <div className="card">Select a paper on the left to inspect its structured analysis.</div>
        )}
      </div>
    </div>
  );
}
