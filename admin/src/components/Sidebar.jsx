export default function Sidebar({ activeTab, onNav, admin, onLogout, isOpen }) {
  return (
    <aside className={`sidebar${isOpen ? ' open' : ''}`}>
      <div className="sidebar-logo">
        <svg className="admin-mark" width="34" height="34" viewBox="0 0 36 36" fill="none" aria-hidden="true">
          <rect x="1" y="1" width="34" height="34" rx="10" fill="currentColor" opacity=".13" />
          <path d="m14 12-6 6 6 6M22 12l6 6-6 6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="m20 10-4 16" stroke="var(--brand-cyan)" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="18" cy="18" r="16.5" stroke="currentColor" opacity=".55" />
        </svg>
        <span>CompileX<small>ADMIN CONSOLE</small></span>
      </div>
      <nav className="sidebar-nav">
        {[
          { key: 'problems',  label: 'Problems' },
          { key: 'users',     label: 'Users' },
          { key: 'stats',     label: 'Stats' },
        ].map(({ key,  label }) => (
          <button
            type="button"
            key={key}
            className={`nav-btn${activeTab === key ? ' active' : ''}`}
            onClick={() => onNav(key)}
          >
             {label}
          </button>
        ))}
      </nav>
      <div className="sidebar-bottom">
        <div className="admin-name">{admin?.name}</div>
        <button type="button" className="btn btn-ghost btn-sm w-full" onClick={onLogout}>
          Sign Out
        </button>
      </div>
    </aside>
  )
}
