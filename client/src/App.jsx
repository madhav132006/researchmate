import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  FileText,
  Layers,
  NotebookPen,
  Plus,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { apiRequest, getStoredAiConfig, setStoredAiConfig } from './api/client';
import Sidebar from './components/Sidebar';
import UploadModal from './components/UploadModal';
import PaperWorkspace from './components/PaperWorkspace';
import LiteratureReviewView from './components/LiteratureReviewView';
import NotesDraftingView from './components/NotesDraftingView';
import CitationsView from './components/CitationsView';
import RecommendationsView from './components/RecommendationsView';

export default function App() {
  const [user, setUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [authMode, setAuthMode] = useState('login');
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '', institution: '' });
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [papers, setPapers] = useState([]);
  const [selectedPaperId, setSelectedPaperId] = useState('');
  const [notes, setNotes] = useState([]);
  const [syntheses, setSyntheses] = useState([]);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [aiStatus, setAiStatus] = useState({ provider: 'nlp-extractive', model: 'local-nlp-v1' });

  const [showUpload, setShowUpload] = useState(false);
  const [showNewProject, setShowNewProject] = useState(false);
  const [newProjectForm, setNewProjectForm] = useState({ title: '', domain: 'Computer Science', description: '' });
  const [showSettings, setShowSettings] = useState(false);
  const [aiCfg, setAiCfg] = useState(getStoredAiConfig);
  const [theme, setTheme] = useState(() => localStorage.getItem('researchmate_theme') || 'light');
  const [toast, setToast] = useState('');

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('researchmate_theme', theme);
  }, [theme]);

  function notify(msg) {
    setToast(msg);
    setTimeout(() => setToast(''), 2800);
  }

  async function refreshHealth() {
    try {
      const h = await apiRequest('/api/health');
      if (h.ai) setAiStatus(h.ai);
    } catch {
      // ignore initial health check failure
    }
  }

  async function loadWorkspaceData(projectIdOverride) {
    const { projects: projList } = await apiRequest('/api/projects');
    setProjects(projList);
    const activeProjId = projectIdOverride || selectedProjectId || projList[0]?._id || '';
    setSelectedProjectId(activeProjId);

    if (activeProjId) {
      const [pRes, nRes, sRes] = await Promise.all([
        apiRequest(`/api/papers?projectId=${activeProjId}`),
        apiRequest(`/api/notes?projectId=${activeProjId}`),
        apiRequest(`/api/synthesis?projectId=${activeProjId}`),
      ]);
      setPapers(pRes.papers);
      setNotes(nRes.notes);
      setSyntheses(sRes.syntheses);
      setSelectedPaperId((prev) =>
        pRes.papers.some((p) => p._id === prev) ? prev : pRes.papers[0]?._id || ''
      );
    } else {
      setPapers([]);
      setNotes([]);
      setSyntheses([]);
      setSelectedPaperId('');
    }
  }

  useEffect(() => {
    refreshHealth();
    const token = localStorage.getItem('researchmate_token');
    if (!token) {
      setAuthChecked(true);
      return;
    }
    apiRequest('/api/auth/me')
      .then(({ user: u }) => {
        setUser(u);
        return loadWorkspaceData();
      })
      .catch(() => localStorage.removeItem('researchmate_token'))
      .finally(() => setAuthChecked(true));
  }, []);

  async function handleAuthSubmit(e) {
    e.preventDefault();
    setAuthError('');
    try {
      setAuthLoading(true);
      const endpoint = authMode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const data = await apiRequest(endpoint, {
        method: 'POST',
        body: JSON.stringify(authForm),
      });
      localStorage.setItem('researchmate_token', data.token);
      setUser(data.user);
      await loadWorkspaceData();
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleDemoLogin() {
    setAuthError('');
    try {
      setAuthLoading(true);
      const data = await apiRequest('/api/auth/demo', { method: 'POST' });
      localStorage.setItem('researchmate_token', data.token);
      setUser(data.user);
      await loadWorkspaceData();
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setAuthLoading(false);
    }
  }

  function handleLogout() {
    localStorage.removeItem('researchmate_token');
    setUser(null);
    setProjects([]);
    setPapers([]);
    setNotes([]);
    setSyntheses([]);
  }

  async function handleProjectChange(projectId) {
    setSelectedProjectId(projectId);
    await loadWorkspaceData(projectId);
  }

  async function handleCreateProject(e) {
    e.preventDefault();
    if (!newProjectForm.title.trim()) return;
    const { project } = await apiRequest('/api/projects', {
      method: 'POST',
      body: JSON.stringify(newProjectForm),
    });
    setShowNewProject(false);
    setNewProjectForm({ title: '', domain: 'Computer Science', description: '' });
    await loadWorkspaceData(project._id);
  }

  function handleSaveSettings(e) {
    e.preventDefault();
    setStoredAiConfig(aiCfg);
    setShowSettings(false);
    refreshHealth();
    notify('AI inference settings saved.');
  }

  if (!authChecked) {
    return <div style={{ padding: 48, textAlign: 'center', color: 'var(--text-light)' }}>Loading ResearchMate...</div>;
  }

  if (!user) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
        <div className="card" style={{ maxWidth: 440, width: '100%', padding: 28 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
            <div className="brand-icon">
              <BookOpen size={18} />
            </div>
            <div>
              <h1 style={{ margin: 0, fontSize: 20 }}>ResearchMate</h1>
              <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-light)' }}>
                AI-Powered Academic Literature Synthesis Platform
              </p>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-primary"
            style={{ width: '100%', padding: '10px 14px', marginBottom: 16 }}
            onClick={handleDemoLogin}
            disabled={authLoading}
          >
            <Sparkles size={16} />
            {authLoading ? 'Preparing Workspace...' : 'Launch Demo Researcher Workspace'}
          </button>

          <div style={{ textAlign: 'center', fontSize: 12, color: 'var(--text-light)', marginBottom: 14 }}>
            — or sign in with your researcher account —
          </div>

          <div className="tabs">
            <button
              type="button"
              className={`tab-btn ${authMode === 'login' ? 'active' : ''}`}
              onClick={() => setAuthMode('login')}
            >
              Sign In
            </button>
            <button
              type="button"
              className={`tab-btn ${authMode === 'register' ? 'active' : ''}`}
              onClick={() => setAuthMode('register')}
            >
              Create Account
            </button>
          </div>

          {authError && <div className="alert alert-error" style={{ marginBottom: 12 }}>{authError}</div>}

          <form onSubmit={handleAuthSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {authMode === 'register' && (
              <>
                <input
                  className="input"
                  placeholder="Full Name"
                  required
                  value={authForm.name}
                  onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })}
                />
                <input
                  className="input"
                  placeholder="Institution / University (optional)"
                  value={authForm.institution}
                  onChange={(e) => setAuthForm({ ...authForm, institution: e.target.value })}
                />
              </>
            )}
            <input
              className="input"
              type="email"
              placeholder="Academic Email"
              required
              value={authForm.email}
              onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
            />
            <input
              className="input"
              type="password"
              placeholder="Password (min 6 characters)"
              required
              value={authForm.password}
              onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
            />
            <button type="submit" className="btn" disabled={authLoading}>
              {authMode === 'register' ? 'Register Account' : 'Sign In'}
            </button>
          </form>

          <p style={{ fontSize: 11.5, color: 'var(--text-light)', textAlign: 'center', margin: '18px 0 0' }}>
            Team 66 • Dept. of CSE, Chitkara University, Punjab
          </p>
        </div>
      </div>
    );
  }

  const activeProject = projects.find((p) => p._id === selectedProjectId);
  const verifiedCount = papers.filter((p) => p.summary?.verified).length;

  return (
    <div className="app-shell">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        projects={projects}
        selectedProjectId={selectedProjectId}
        onSelectProject={handleProjectChange}
        onNewProject={() => setShowNewProject(true)}
        onOpenSettings={() => setShowSettings(true)}
        onLogout={handleLogout}
        user={user}
        theme={theme}
        onChangeTheme={setTheme}
      />

      <main className="main-area">
        <header className="topbar">
          <div>
            <div style={{ fontSize: 16, fontWeight: 700 }}>{activeProject?.title || 'Workspace'}</div>
            <div style={{ fontSize: 12.5, color: 'var(--text-light)', display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span>{activeProject?.domain || 'Academic Research'}</span>
              <span>•</span>
              <span className={`badge ${aiStatus.externalLlmEnabled ? 'badge-success' : 'badge-primary'}`}>
                <Sparkles size={11} /> {aiStatus.provider} ({aiStatus.model})
              </span>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setShowUpload(true)}
              disabled={!selectedProjectId}
            >
              <Upload size={15} /> Upload Paper
            </button>
          </div>
        </header>

        <div className="content">
          {activeTab === 'dashboard' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <div className="hero-banner">
                <div>
                  <div style={{ fontSize: 12, opacity: 0.9, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4 }}>
                    Centralized Academic Workspace
                  </div>
                  <h2 style={{ margin: '0 0 4px', fontSize: 21 }}>
                    {activeProject?.title || 'ResearchMate Workspace'}
                  </h2>
                  <p style={{ margin: 0, fontSize: 13.5, opacity: 0.92, maxWidth: 620 }}>
                    Upload manuscripts to extract section-aware summaries, keywords, exploratory gaps, verified citations, and comparative literature reviews.
                  </p>
                </div>
                <div style={{ display: 'flex', gap: 10 }}>
                  <button
                    type="button"
                    className="btn"
                    style={{ background: '#ffffff', color: '#1e3a8a', border: 'none', fontWeight: 600 }}
                    onClick={() => setShowUpload(true)}
                  >
                    <Upload size={15} /> Upload Paper
                  </button>
                  <button
                    type="button"
                    className="btn"
                    style={{ background: 'rgba(255,255,255,0.16)', color: '#ffffff', border: '1px solid rgba(255,255,255,0.3)' }}
                    onClick={() => setActiveTab('lit-review')}
                  >
                    <Layers size={15} /> Synthesize Review
                  </button>
                </div>
              </div>

              <div className="grid-4">
                <div className="stat-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-light)', fontSize: 13 }}>
                    <span>Uploaded Papers</span>
                    <FileText size={16} color="var(--primary)" />
                  </div>
                  <div style={{ fontSize: 28, fontWeight: 700, marginTop: 6 }}>{papers.length}</div>
                </div>
                <div className="stat-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-light)', fontSize: 13 }}>
                    <span>Verified Summaries</span>
                    <CheckCircle2 size={16} color="var(--success)" />
                  </div>
                  <div style={{ fontSize: 28, fontWeight: 700, marginTop: 6 }}>{verifiedCount}</div>
                </div>
                <div className="stat-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-light)', fontSize: 13 }}>
                    <span>Literature Reviews</span>
                    <Layers size={16} color="var(--primary)" />
                  </div>
                  <div style={{ fontSize: 28, fontWeight: 700, marginTop: 6 }}>{syntheses.length}</div>
                </div>
                <div className="stat-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-light)', fontSize: 13 }}>
                    <span>Notes & Drafts</span>
                    <NotebookPen size={16} color="var(--primary)" />
                  </div>
                  <div style={{ fontSize: 28, fontWeight: 700, marginTop: 6 }}>{notes.length}</div>
                </div>
              </div>

              <div className="card">
                <h3 style={{ margin: '0 0 8px', fontSize: 16 }}>Six-Stage Research Processing Pipeline</h3>
                <p style={{ margin: '0 0 12px', fontSize: 13.5, color: 'var(--text-light)' }}>
                  Every uploaded manuscript passes through deterministic preprocessing and task-conditioned AI/NLP inference with human verification guardrails.
                </p>
                <div className="pipeline-steps">
                  {[
                    ['1. Input Ingestion', 'PDF, TXT & MD validation'],
                    ['2. Normalization', 'Noise strip & sectioning'],
                    ['3. Task Conditioning', 'Scholarly prompt pipelines'],
                    ['4. LLM / NLP Analysis', 'Gemini or local fallback'],
                    ['5. Output Cards', 'Structured tables & notes'],
                    ['6. Human Check', 'Source & Crossref verify'],
                  ].map(([title, desc]) => (
                    <div key={title} className="pipeline-step">
                      <strong>{title}</strong>
                      <span style={{ color: 'var(--text-light)' }}>{desc}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                  <h3 style={{ margin: 0, fontSize: 16 }}>Papers in This Project</h3>
                  <button type="button" className="btn btn-sm" onClick={() => setShowUpload(true)}>
                    <Plus size={14} /> Add Paper
                  </button>
                </div>

                {papers.length === 0 ? (
                  <div style={{ fontSize: 13.5, color: 'var(--text-light)' }}>
                    No papers uploaded yet. Click <strong>Upload Paper</strong> to analyze your first PDF or text manuscript.
                  </div>
                ) : (
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Title</th>
                          <th>Keywords</th>
                          <th>Processing Time</th>
                          <th>Verification</th>
                          <th></th>
                        </tr>
                      </thead>
                      <tbody>
                        {papers.map((p) => (
                          <tr key={p._id}>
                            <td>
                              <div style={{ fontWeight: 600 }}>{p.title}</div>
                              <div style={{ fontSize: 12, color: 'var(--text-light)' }}>
                                {p.authors?.join(', ') || 'Authors unlisted'} • {p.year || 'n.d.'}
                              </div>
                            </td>
                            <td>
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                                {(p.insights?.keywords || []).slice(0, 3).map((kw) => (
                                  <span key={kw} className="badge">{kw}</span>
                                ))}
                              </div>
                            </td>
                            <td style={{ fontSize: 12.5 }}>
                              {(p.pipelineMetrics?.ingestionMs || 0) + (p.pipelineMetrics?.lastTaskMs || 0)} ms
                            </td>
                            <td>
                              <span className={`badge ${p.summary?.verified ? 'badge-success' : 'badge-warning'}`}>
                                {p.summary?.verified ? 'Verified' : 'Pending Review'}
                              </span>
                            </td>
                            <td>
                              <button
                                type="button"
                                className="btn btn-sm"
                                onClick={() => {
                                  setSelectedPaperId(p._id);
                                  setActiveTab('papers');
                                }}
                              >
                                Open
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'papers' && (
            <PaperWorkspace
              papers={papers}
              selectedPaperId={selectedPaperId}
              onSelectPaper={setSelectedPaperId}
              onPaperUpdated={(updated) =>
                setPapers((prev) => prev.map((p) => (p._id === updated._id ? updated : p)))
              }
              onPaperDeleted={(id) => {
                const next = papers.filter((p) => p._id !== id);
                setPapers(next);
                setSelectedPaperId(next[0]?._id || '');
              }}
              onOpenUpload={() => setShowUpload(true)}
            />
          )}

          {activeTab === 'lit-review' && (
            <LiteratureReviewView
              projectId={selectedProjectId}
              papers={papers}
              syntheses={syntheses}
              onCreated={(s) => setSyntheses((prev) => [s, ...prev])}
              onUpdated={(s) => setSyntheses((prev) => prev.map((x) => (x._id === s._id ? s : x)))}
              onDeleted={(id) => setSyntheses((prev) => prev.filter((x) => x._id !== id))}
            />
          )}

          {activeTab === 'notes' && (
            <NotesDraftingView
              projectId={selectedProjectId}
              papers={papers}
              notes={notes}
              onCreated={(n) => setNotes((prev) => [n, ...prev])}
              onUpdated={(n) => setNotes((prev) => prev.map((x) => (x._id === n._id ? n : x)))}
              onDeleted={(id) => setNotes((prev) => prev.filter((x) => x._id !== id))}
            />
          )}

          {activeTab === 'citations' && (
            <CitationsView
              papers={papers}
              onPaperUpdated={(updated) =>
                setPapers((prev) => prev.map((p) => (p._id === updated._id ? updated : p)))
              }
            />
          )}

          {activeTab === 'recommendations' && <RecommendationsView papers={papers} />}
        </div>
      </main>

      {showUpload && (
        <UploadModal
          projectId={selectedProjectId}
          onClose={() => setShowUpload(false)}
          onUploaded={(paper) => {
            setPapers((prev) => [paper, ...prev]);
            setSelectedPaperId(paper._id);
            setShowUpload(false);
            setActiveTab('papers');
            notify(`Analyzed "${paper.title.slice(0, 40)}"`);
          }}
        />
      )}

      {showNewProject && (
        <div className="modal-backdrop">
          <div className="modal" style={{ maxWidth: 440 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ margin: 0 }}>New Research Project</h3>
              <button type="button" className="btn btn-sm" onClick={() => setShowNewProject(false)}>
                <X size={15} />
              </button>
            </div>
            <form onSubmit={handleCreateProject} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <label className="field-label">Project Title</label>
                <input
                  className="input"
                  required
                  placeholder="e.g., Multimodal RAG Survey"
                  value={newProjectForm.title}
                  onChange={(e) => setNewProjectForm({ ...newProjectForm, title: e.target.value })}
                />
              </div>
              <div>
                <label className="field-label">Domain</label>
                <input
                  className="input"
                  value={newProjectForm.domain}
                  onChange={(e) => setNewProjectForm({ ...newProjectForm, domain: e.target.value })}
                />
              </div>
              <div>
                <label className="field-label">Description (optional)</label>
                <textarea
                  className="textarea"
                  rows={3}
                  value={newProjectForm.description}
                  onChange={(e) => setNewProjectForm({ ...newProjectForm, description: e.target.value })}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn" onClick={() => setShowNewProject(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Create Project</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showSettings && (
        <div className="modal-backdrop">
          <div className="modal" style={{ maxWidth: 460 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ margin: 0 }}>AI Inference Settings</h3>
              <button type="button" className="btn btn-sm" onClick={() => setShowSettings(false)}>
                <X size={15} />
              </button>
            </div>
            <p style={{ fontSize: 13, color: 'var(--text-light)', marginTop: 0 }}>
              ResearchMate works out-of-the-box with its built-in NLP engine, or you can connect a Gemini or OpenAI API key for generative LLM synthesis.
            </p>
            <form onSubmit={handleSaveSettings} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <label className="field-label">Provider</label>
                <select
                  className="select"
                  value={aiCfg.provider || 'auto'}
                  onChange={(e) => setAiCfg({ ...aiCfg, provider: e.target.value })}
                >
                  <option value="auto">Auto (Server Env or Local NLP Fallback)</option>
                  <option value="gemini">Google Gemini API</option>
                  <option value="openai">OpenAI / Compatible API</option>
                </select>
              </div>
              <div>
                <label className="field-label">Model Name (optional)</label>
                <input
                  className="input"
                  placeholder="gemini-3.5-flash-lite or gpt-4o-mini"
                  value={aiCfg.model || ''}
                  onChange={(e) => setAiCfg({ ...aiCfg, model: e.target.value })}
                />
              </div>
              <div>
                <label className="field-label">API Key (stored locally in browser)</label>
                <input
                  className="input"
                  type="password"
                  placeholder="Optional — leave blank to use server env or local NLP"
                  value={aiCfg.apiKey || ''}
                  onChange={(e) => setAiCfg({ ...aiCfg, apiKey: e.target.value })}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn" onClick={() => setShowSettings(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Save Settings</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {toast && (
        <div className="toast">
          <CheckCircle2 size={16} color="var(--success)" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
