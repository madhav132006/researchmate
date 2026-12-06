import React, { useState } from 'react';
import { Upload, X, FileText, AlertCircle } from 'lucide-react';
import { apiRequest } from '../api/client';

export default function UploadModal({ projectId, onClose, onUploaded }) {
  const [mode, setMode] = useState('file'); // 'file' | 'text'
  const [file, setFile] = useState(null);
  const [rawText, setRawText] = useState('');
  const [title, setTitle] = useState('');
  const [authors, setAuthors] = useState('');
  const [year, setYear] = useState('');
  const [venue, setVenue] = useState('');
  const [doi, setDoi] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (mode === 'file' && !file) {
      setError('Please select a PDF, TXT, or Markdown file.');
      return;
    }
    if (mode === 'text' && rawText.trim().length < 40) {
      setError('Please paste at least 40 characters of paper text.');
      return;
    }

    try {
      setLoading(true);
      const form = new FormData();
      form.append('projectId', projectId);
      if (mode === 'file') form.append('file', file);
      else form.append('rawText', rawText);

      if (title.trim()) form.append('title', title.trim());
      if (authors.trim()) form.append('authors', authors.trim());
      if (year.trim()) form.append('year', year.trim());
      if (venue.trim()) form.append('venue', venue.trim());
      if (doi.trim()) form.append('doi', doi.trim());

      const { paper } = await apiRequest('/api/papers/upload', {
        method: 'POST',
        body: form,
      });
      onUploaded(paper);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="modal-backdrop">
      <div className="modal">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 18 }}>Upload Research Paper</h2>
            <p style={{ margin: '2px 0 0', fontSize: 13, color: 'var(--text-light)' }}>
              Runs 6-stage ingestion, section segmentation, summary, keywords & gap analysis.
            </p>
          </div>
          <button type="button" className="btn btn-sm" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="tabs" style={{ marginBottom: 14 }}>
          <button
            type="button"
            className={`tab-btn ${mode === 'file' ? 'active' : ''}`}
            onClick={() => setMode('file')}
          >
            Upload File (.pdf, .txt, .md)
          </button>
          <button
            type="button"
            className={`tab-btn ${mode === 'text' ? 'active' : ''}`}
            onClick={() => setMode('text')}
          >
            Paste Paper Text
          </button>
        </div>

        {error && (
          <div className="alert alert-error" style={{ marginBottom: 14 }}>
            <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {mode === 'file' ? (
            <label
              style={{
                border: '2px dashed var(--border)',
                borderRadius: 10,
                padding: 22,
                textAlign: 'center',
                cursor: 'pointer',
                background: 'var(--bg)',
              }}
            >
              <input
                type="file"
                accept=".pdf,.txt,.md"
                style={{ display: 'none' }}
                onChange={(e) => setFile(e.target.files?.[0] || null)}
              />
              <Upload size={22} style={{ color: 'var(--primary)', marginBottom: 6 }} />
              <div style={{ fontSize: 14, fontWeight: 500 }}>
                {file ? file.name : 'Click to choose a PDF, TXT, or MD research file'}
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-light)', marginTop: 3 }}>
                Max 15 MB • Automated layout cleaning & section segmentation
              </div>
            </label>
          ) : (
            <div>
              <label className="field-label">Manuscript Text / Abstract & Sections</label>
              <textarea
                className="textarea"
                rows={6}
                placeholder="Paste research paper content (Abstract, Methodology, Results, Limitations...)"
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
              />
            </div>
          )}

          <div className="grid-2" style={{ gap: 10 }}>
            <div>
              <label className="field-label">Paper Title (optional — auto-detected)</label>
              <input
                className="input"
                placeholder="e.g., Attention Is All You Need"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <div>
              <label className="field-label">Authors (comma-separated)</label>
              <input
                className="input"
                placeholder="e.g., A. Vaswani, N. Shazeer"
                value={authors}
                onChange={(e) => setAuthors(e.target.value)}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '100px 1fr 1fr', gap: 10 }}>
            <div>
              <label className="field-label">Year</label>
              <input className="input" placeholder="2024" value={year} onChange={(e) => setYear(e.target.value)} />
            </div>
            <div>
              <label className="field-label">Venue / Journal</label>
              <input className="input" placeholder="IEEE / NeurIPS" value={venue} onChange={(e) => setVenue(e.target.value)} />
            </div>
            <div>
              <label className="field-label">DOI (optional)</label>
              <input className="input" placeholder="10.xxxx/..." value={doi} onChange={(e) => setDoi(e.target.value)} />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
            <button type="button" className="btn" onClick={onClose} disabled={loading}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              <FileText size={15} />
              {loading ? 'Ingesting & Analyzing...' : 'Upload & Analyze Paper'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
