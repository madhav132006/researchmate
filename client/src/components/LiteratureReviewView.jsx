import React, { useState } from 'react';
import { Download, Layers, ShieldCheck, Trash2 } from 'lucide-react';
import { apiRequest } from '../api/client';
import MarkdownView from './MarkdownView';

export default function LiteratureReviewView({ projectId, papers, syntheses, onCreated, onUpdated, onDeleted }) {
  const [selectedIds, setSelectedIds] = useState(() => papers.map((p) => p._id));
  const [title, setTitle] = useState('Comparative Literature Review');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  function togglePaper(id) {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  async function handleGenerate(e) {
    e.preventDefault();
    if (selectedIds.length === 0) {
      setError('Select at least one paper to synthesize a literature review.');
      return;
    }
    try {
      setLoading(true);
      setError('');
      const { synthesis } = await apiRequest('/api/synthesis/literature-review', {
        method: 'POST',
        body: JSON.stringify({ projectId, paperIds: selectedIds, title }),
      });
      onCreated(synthesis);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function toggleVerify(item) {
    const { synthesis } = await apiRequest(`/api/synthesis/${item._id}/verify`, {
      method: 'PATCH',
      body: JSON.stringify({ verified: !item.verified }),
    });
    onUpdated(synthesis);
  }

  async function handleDelete(id) {
    await apiRequest(`/api/synthesis/${id}`, { method: 'DELETE' });
    onDeleted(id);
  }

  function downloadMarkdown(item) {
    const blob = new Blob([`# ${item.title}\n\n${item.narrative}`], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${item.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="card">
        <h3 style={{ margin: '0 0 6px' }}>Multi-Paper Literature Review Synthesis</h3>
        <p style={{ margin: '0 0 14px', fontSize: 13.5, color: 'var(--text-light)' }}>
          Select uploaded studies to generate a structured thematic narrative, comparative methodology matrix, and cross-paper gaps.
        </p>

        {error && <div className="alert alert-error" style={{ marginBottom: 12 }}>{error}</div>}

        <form onSubmit={handleGenerate} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div>
            <label className="field-label">Review Title</label>
            <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>

          <div>
            <label className="field-label">Included Papers ({selectedIds.length} selected)</label>
            {papers.length === 0 ? (
              <div style={{ fontSize: 13.5, color: 'var(--text-light)' }}>Upload at least one paper first.</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {papers.map((p) => (
                  <label
                    key={p._id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      padding: '8px 10px',
                      borderRadius: 8,
                      border: '1px solid var(--border)',
                      cursor: 'pointer',
                      fontSize: 13.5,
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(p._id)}
                      onChange={() => togglePaper(p._id)}
                    />
                    <span style={{ fontWeight: 500 }}>{p.title}</span>
                    <span style={{ color: 'var(--text-light)', marginLeft: 'auto', fontSize: 12 }}>
                      {p.year || 'n.d.'}
                    </span>
                  </label>
                ))}
              </div>
            )}
          </div>

          <div>
            <button type="submit" className="btn btn-primary" disabled={loading || papers.length === 0}>
              <Layers size={15} />
              {loading ? 'Synthesizing Literature Review...' : 'Generate Literature Review'}
            </button>
          </div>
        </form>
      </div>

      {syntheses.map((item) => (
        <div key={item._id} className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 12 }}>
            <div>
              <h3 style={{ margin: '0 0 6px' }}>{item.title}</h3>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <span className="badge">{item.paperIds?.length || 0} papers synthesized</span>
                <span className="badge badge-primary">{item.provider} • {item.processingMs} ms</span>
                {(item.thematicClusters || []).map((t) => (
                  <span key={t} className="badge">{t}</span>
                ))}
              </div>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className={`btn btn-sm ${item.verified ? 'badge-success' : ''}`}
                onClick={() => toggleVerify(item)}
              >
                <ShieldCheck size={14} /> {item.verified ? 'Verified' : 'Verify'}
              </button>
              <button type="button" className="btn btn-sm" onClick={() => downloadMarkdown(item)}>
                <Download size={14} /> Export .md
              </button>
              <button type="button" className="btn btn-sm btn-danger" onClick={() => handleDelete(item._id)}>
                <Trash2 size={14} />
              </button>
            </div>
          </div>

          <div
            style={{
              background: 'var(--bg)',
              padding: 16,
              borderRadius: 9,
              border: '1px solid var(--border)',
              marginBottom: 16,
            }}
          >
            <MarkdownView content={item.narrative} />
          </div>

          {item.comparisonMatrix?.length > 0 && (
            <div className="table-wrap" style={{ marginBottom: 14 }}>
              <table>
                <thead>
                  <tr>
                    <th>Study</th>
                    <th>Focus</th>
                    <th>Methodology</th>
                    <th>Key Outcome</th>
                    <th>Limitations</th>
                  </tr>
                </thead>
                <tbody>
                  {item.comparisonMatrix.map((row, idx) => (
                    <tr key={idx}>
                      <td style={{ fontWeight: 600 }}>{row.paperTitle}</td>
                      <td>{row.focus}</td>
                      <td>{row.methodology}</td>
                      <td>{row.keyOutcome}</td>
                      <td>{row.limitations}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {item.crossPaperGaps?.length > 0 && (
            <div>
              <div className="field-label">Cross-Paper Research Gaps</div>
              <ul style={{ margin: 0, paddingLeft: 20, fontSize: 13.5 }}>
                {item.crossPaperGaps.map((g, idx) => (
                  <li key={idx}>{g}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
