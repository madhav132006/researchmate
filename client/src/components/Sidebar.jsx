import React from 'react';
import {
  BookOpen,
  Compass,
  FileText,
  FolderPlus,
  Layers,
  LayoutDashboard,
  Moon,
  NotebookPen,
  Quote,
  ScrollText,
  Settings,
  Sun,
  LogOut,
} from 'lucide-react';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'papers', label: 'Papers & Analysis', icon: FileText },
  { id: 'lit-review', label: 'Literature Review', icon: Layers },
  { id: 'notes', label: 'Notes & Drafting', icon: NotebookPen },
  { id: 'citations', label: 'Citations', icon: Quote },
  { id: 'recommendations', label: 'Recommendations', icon: Compass },
];

const THEMES = [
  { id: 'light', label: 'Light', icon: Sun },
  { id: 'dark', label: 'Dark', icon: Moon },
  { id: 'sepia', label: 'Sepia', icon: ScrollText },
];

export default function Sidebar({
  activeTab,
  onSelectTab,
  projects,
  selectedProjectId,
  onSelectProject,
  onNewProject,
  onOpenSettings,
  onLogout,
  user,
  theme,
  onChangeTheme,
}) {
  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-icon">
          <BookOpen size={18} />
        </div>
        <div>
          <h1 className="brand-title">ResearchMate</h1>
          <p className="brand-sub">AI Research Assistant</p>
        </div>
      </div>

      <div className="project-box">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
          <span className="field-label" style={{ margin: 0 }}>Research Project</span>
          <button
            type="button"
            className="btn btn-sm"
            style={{ padding: '2px 7px' }}
            onClick={onNewProject}
            title="New Research Project"
          >
            <FolderPlus size={13} /> New
          </button>
        </div>
        <select
          className="select"
          value={selectedProjectId || ''}
          onChange={(e) => onSelectProject(e.target.value)}
        >
          {projects.map((p) => (
            <option key={p._id} value={p._id}>
              {p.title}
            </option>
          ))}
        </select>
      </div>

      <nav className="nav-list">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            className={`nav-item ${activeTab === id ? 'active' : ''}`}
            onClick={() => onSelectTab(id)}
          >
            <Icon size={17} />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12, display: 'flex', flexDirection: 'column', gap: 6 }}>
        <span className="field-label" style={{ margin: '0 0 2px' }}>Reading Theme</span>
        <div className="theme-pills" role="group" aria-label="Theme Switcher">
          {THEMES.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              className={`theme-pill ${theme === id ? 'active' : ''}`}
              onClick={() => onChangeTheme(id)}
            >
              <Icon size={12} /> {label}
            </button>
          ))}
        </div>

        <div style={{ fontSize: 12, color: 'var(--text-light)', padding: '2px 6px' }}>
          Signed in as <strong style={{ color: 'var(--text)' }}>{user?.name}</strong>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button type="button" className="btn btn-sm" style={{ flex: 1 }} onClick={onOpenSettings}>
            <Settings size={14} /> AI Settings
          </button>
          <button type="button" className="btn btn-sm" onClick={onLogout} title="Sign Out">
            <LogOut size={14} />
          </button>
        </div>
      </div>
    </aside>
  );
}
