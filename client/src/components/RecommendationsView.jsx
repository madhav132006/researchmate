import React, { useEffect, useState } from 'react';
import { Compass, ExternalLink, Search } from 'lucide-react';
import { apiRequest } from '../api/client';

export default function RecommendationsView({ papers }) {
  const [query, setQuery] = useState('');
  const [selectedPaperId, setSelectedPaperId] = useState(papers[0]?._id || '');
  const [results, setResults] = useState([]);
  const [source, setSource] = useState('');
  const [warning, setWarning] = useState('');
  const [loading, setLoading] = useState(false);

  async function fetchRecommendations(params) {
    try {
      setLoading(true);
      setWarning('');
      const qs = new URLSearchParams(params).toString();
      const data = await apiRequest(`/api/recommendations?${qs}`);
      setResults(data.results || []);
      setSource(data.source || '');
      setWarning(data.warning || '');
      if (data.query && !query) setQuery(data.query);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (selectedPaperId) {
      fetchRecommendations({ paperId: selectedPaperId });
    }
  }, [selectedPaperId]);

  function handleSearch(e) {
    e.preventDefault();
    if (!query.trim()) return;
    fetchRecommendations({ query: query.trim() });
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="card">
        <h3 style={{ margin: '0 0 6px' }}>Related Research Paper Recommendations</h3>
        <p style={{ margin: '0 0 14px', fontSize: 13.5, color: 'var(--text-light)' }}>
          Discovers related peer-reviewed studies via OpenAlex using extracted paper keywords or custom topic queries.
        </p>

        <form onSubmit={handleSearch} style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {papers.length > 0 && (
            <select
              className="select"
              style={{ width: 250 }}
              value={selectedPaperId}
              onChange={(e) => {
                setSelectedPaperId(e.target.value);
                setQuery('');
              }}
            >
              {papers.map((p) => (
                <option key={p._id} value={p._id}>Seed: {p.title.slice(0, 42)}...</option>
              ))}
            </select>
          )}
          <input
            className="input"
            style={{ flex: 1, minWidth: 220 }}
            placeholder="Search topic keywords (e.g., LLM literature review synthesis)"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button type="submit" className="btn btn-primary" disabled={loading}>
            <Search size={15} /> {loading ? 'Searching...' : 'Find Papers'}
          </button>
        </form>

        {source && (
          <div style={{ marginTop: 10, display: 'flex', gap: 8, alignItems: 'center' }}>
            <span className="badge badge-primary"><Compass size={12} /> Source: {source}</span>
            {warning && <span style={{ fontSize: 12, color: 'var(--warning)' }}>{warning}</span>}
          </div>
        )}
      </div>

      <div className="grid-2">
        {results.map((item) => (
          <div key={item.id} className="card" style={{ margin: 0, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 10 }}>
            <div>
              <h4 style={{ margin: '0 0 6px', fontSize: 15 }}>{item.title}</h4>
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginBottom: 8 }}>
                {item.authors?.join(', ') || 'Authors unlisted'} • {item.year || 'n.d.'} • {item.venue}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                <span className="badge">Citations: {item.citedByCount || 0}</span>
                {(item.concepts || []).map((c) => (
                  <span key={c} className="badge">{c}</span>
                ))}
              </div>
            </div>

            {item.openAccessUrl && (
              <div>
                <a
                  href={item.openAccessUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-sm"
                  style={{ textDecoration: 'none' }}
                >
                  <ExternalLink size={13} /> View Publication
                </a>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
