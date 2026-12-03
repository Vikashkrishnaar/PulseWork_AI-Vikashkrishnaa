import {
  Bot,
  BriefcaseBusiness,
  ChartPie,
  CheckSquare2,
  ChevronLeft,
  FileText,
  LayoutDashboard,
  ShieldCheck,
  Settings2,
  UsersRound,
} from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { useTasks } from '../../hooks/useTasks'
import { useAuth } from '../../context/AuthContext'

const navigation = [
  { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
  { label: 'Tasks', to: '/tasks', icon: CheckSquare2 },
  { label: 'Analytics', to: '/analytics', icon: ChartPie },
  { label: 'Projects', to: '/projects', icon: BriefcaseBusiness },
  { label: 'Team', to: '/team', icon: UsersRound },
  { label: 'Documents', to: '/documents', icon: FileText },
  { label: 'AI assistant', to: '/assistant', icon: Bot },
]

export function Sidebar({ open, onClose }) {
  const { tasks } = useTasks()
  const { user } = useAuth()
  const openTaskCount = tasks.filter((task) => task.status !== 'Completed').length
  const initials = user?.name?.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase() || 'U'

  return (
    <>
      {open && <button className="sidebar-backdrop" onClick={onClose} aria-label="Close navigation" />}
      <aside className={`sidebar ${open ? 'sidebar-open' : ''}`}>
        <div className="sidebar-workspace">
          <div className="workspace-mark">P</div>
          <div className="workspace-copy">
            <strong>Acme Studio</strong>
            <span>Workspace</span>
          </div>
          <button className="icon-button workspace-toggle" aria-label="Collapse sidebar" onClick={onClose}>
            <ChevronLeft size={17} />
          </button>
        </div>

        <div className="nav-section-label">Workspace</div>
        <nav className="side-nav" aria-label="Main navigation">
          {navigation.map(({ label, to, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              onClick={onClose}
              className={({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : ''}`}
            >
              <Icon size={18} strokeWidth={1.8} />
              <span>{label}</span>
              {label === 'Tasks' && <span className="nav-count">{openTaskCount}</span>}
            </NavLink>
          ))}
          {user?.role === 'Admin' && (
            <NavLink
              to="/admin"
              onClick={onClose}
              className={({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : ''}`}
            >
              <ShieldCheck size={18} strokeWidth={1.8} />
              <span>Admin Dashboard</span>
            </NavLink>
          )}
        </nav>

        <div className="sidebar-bottom">
          <NavLink
            to="/settings"
            onClick={onClose}
            className={({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : ''}`}
          >
            <Settings2 size={18} strokeWidth={1.8} />
            <span>Settings</span>
          </NavLink>
          <div className="sidebar-profile">
            <div className="avatar avatar-small">{initials}</div>
            <div className="profile-copy"><strong>{user?.name || 'User'}</strong><span>{user?.role || 'Member'}</span></div>
            <span className="online-dot" />
          </div>
        </div>
      </aside>
    </>
  )
}
