import React, { useState } from 'react';
import { Download, NotebookPen, Save, ShieldCheck, Sparkles, Trash2 } from 'lucide-react';
import { apiRequest } from '../api/client';
import MarkdownView from './MarkdownView';

export default function NotesDraftingView({ projectId, papers, notes, onCreated, onUpdated, onDeleted }) {
  const [kind, setKind] = useState('topic-note');
  const [topic, setTopic] = useState('');
  const [draftType, setDraftType] = useState('Background & Motivation');
  const [paperId, setPaperId] = useState('');
  const [instructions, setInstructions] = useState('');
  const [manualContent, setManualContent] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editBuffer, setEditBuffer] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(generate) {
    if (!topic.trim()) return;
    try {
      setLoading(true);
      const { note } = await apiRequest('/api/notes', {
        method: 'POST',
        body: JSON.stringify({
          projectId,
          paperId: paperId || null,
          topic: topic.trim(),
          kind,
          draftType: kind === 'academic-draft' ? draftType : '',
          instructions,
          content: generate ? '' : manualContent,
          generate,
        }),
      });
      onCreated(note);
      setTopic('');
      setInstructions('');
      setManualContent('');
    } finally {
      setLoading(false);
    }
  }

  async function saveEdit(id) {
    const { note } = await apiRequest(`/api/notes/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ content: editBuffer }),
    });
    onUpdated(note);
    setEditingId(null);
  }

  async function toggleVerify(item) {
    const { note } = await apiRequest(`/api/notes/${item._id}`, {
      method: 'PATCH',
      body: JSON.stringify({ verified: !item.verified }),
    });
    onUpdated(note);
  }

  async function handleDelete(id) {
    await apiRequest(`/api/notes/${id}`, { method: 'DELETE' });
    onDeleted(id);
  }

  function exportMarkdown(item) {
    const blob = new Blob([`# ${item.title}\nTopic: ${item.topic}\n\n${item.content}`], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${item.topic.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <div>
            <h3 style={{ margin: 0 }}>Topic-Wise Notes & Academic Drafting</h3>
            <p style={{ margin: '2px 0 0', fontSize: 13.5, color: 'var(--text-light)' }}>
              Organize research notes by topic or draft structured academic sections grounded in your uploaded papers.
            </p>
          </div>
          <div className="tabs" style={{ margin: 0, border: 'none' }}>
            <button
              type="button"
              className={`tab-btn ${kind === 'topic-note' ? 'active' : ''}`}
              onClick={() => setKind('topic-note')}
            >
              Topic Note
            </button>
            <button
              type="button"
              className={`tab-btn ${kind === 'academic-draft' ? 'active' : ''}`}
              onClick={() => setKind('academic-draft')}
            >
              Academic Draft
            </button>
          </div>
        </div>

        <div className="grid-2" style={{ gap: 12, marginBottom: 12 }}>
          <div>
            <label className="field-label">Topic / Concept</label>
            <input
              className="input"
              placeholder="e.g., Context Window Limits in Transformer Synthesis"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
            />
          </div>
          <div>
            <label className="field-label">Ground in Uploaded Paper (Optional)</label>
            <select className="select" value={paperId} onChange={(e) => setPaperId(e.target.value)}>
              <option value="">General Project Workspace</option>
              {papers.map((p) => (
                <option key={p._id} value={p._id}>{p.title}</option>
              ))}
            </select>
          </div>
        </div>

        {kind === 'academic-draft' && (
          <div style={{ marginBottom: 12 }}>
            <label className="field-label">Draft Section Type</label>
            <select className="select" value={draftType} onChange={(e) => setDraftType(e.target.value)}>
              <option value="Abstract Draft">Abstract Draft</option>
              <option value="Background & Motivation">Background & Motivation</option>
              <option value="Methodology Summary">Methodology Summary</option>
              <option value="Future Work & Conclusion">Future Work & Conclusion</option>
            </select>
          </div>
        )}

        <div style={{ marginBottom: 12 }}>
          <label className="field-label">Manual Text or AI Prompt Focus (optional)</label>
          <textarea
            className="textarea"
            rows={3}
            placeholder="Write your own note directly, or enter focus instructions and click AI Generate..."
            value={manualContent || instructions}
            onChange={(e) => {
              setManualContent(e.target.value);
              setInstructions(e.target.value);
            }}
          />
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-primary"
            disabled={loading || !topic.trim()}
            onClick={() => handleSubmit(true)}
          >
            <Sparkles size={15} />
            {loading ? 'Generating...' : `AI Generate ${kind === 'academic-draft' ? 'Draft' : 'Topic Note'}`}
          </button>
          {manualContent.trim() && (
            <button
              type="button"
              className="btn"
              disabled={loading || !topic.trim()}
              onClick={() => handleSubmit(false)}
            >
              <NotebookPen size={15} /> Save Manual Note
            </button>
          )}
        </div>
      </div>

      {notes.map((item) => (
        <div key={item._id} className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, marginBottom: 10 }}>
            <div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 4, flexWrap: 'wrap' }}>
                <span className="badge badge-primary">{item.topic}</span>
                <span className="badge">{item.kind === 'academic-draft' ? 'Academic Draft' : 'Topic Note'}</span>
                {item.provider && <span className="badge">{item.provider}</span>}
              </div>
              <h4 style={{ margin: 0, fontSize: 16 }}>{item.title}</h4>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className={`btn btn-sm ${item.verified ? 'badge-success' : ''}`}
                onClick={() => toggleVerify(item)}
              >
                <ShieldCheck size={14} /> {item.verified ? 'Verified' : 'Verify'}
              </button>
              <button type="button" className="btn btn-sm" onClick={() => exportMarkdown(item)}>
                <Download size={14} /> .md
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  setEditingId(item._id);
                  setEditBuffer(item.content);
                }}
              >
                Edit
              </button>
              <button type="button" className="btn btn-sm btn-danger" onClick={() => handleDelete(item._id)}>
                <Trash2 size={14} />
              </button>
            </div>
          </div>

          {editingId === item._id ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <textarea
                className="textarea"
                rows={7}
                value={editBuffer}
                onChange={(e) => setEditBuffer(e.target.value)}
              />
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="btn btn-sm btn-primary" onClick={() => saveEdit(item._id)}>
                  <Save size={14} /> Save Changes
                </button>
                <button type="button" className="btn btn-sm" onClick={() => setEditingId(null)}>
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div
              style={{
                background: 'var(--bg)',
                padding: 14,
                borderRadius: 9,
                border: '1px solid var(--border)',
              }}
            >
              <MarkdownView content={item.content} />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
