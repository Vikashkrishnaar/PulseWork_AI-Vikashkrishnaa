import { Bell, CheckCheck, ChevronDown, ClipboardList, Menu, MessageCircle, Search } from 'lucide-react'
import { format } from 'date-fns'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTasks } from '../../hooks/useTasks'
import { useAuth } from '../../context/AuthContext'
import { useWorkspaceRealtime } from '../../context/WorkspaceRealtimeContext'

export function Navbar({ onMenuClick }) {
  const { search, setSearch } = useTasks()
  const { user, logout } = useAuth()
  const {
    notifications,
    unreadNotificationCount,
    markNotificationRead,
    markAllNotificationsRead,
  } = useWorkspaceRealtime()
  const [profileOpen, setProfileOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const navigate = useNavigate()

  function submitSearch(event) {
    event.preventDefault()
    navigate('/tasks')
  }

  async function handleLogout() {
    await logout()
    setProfileOpen(false)
    navigate('/login', { replace: true })
  }

  function openNotification(notification) {
    markNotificationRead(notification.id)
    setNotificationsOpen(false)
    navigate('/dashboard')
  }

  const initials = user?.name?.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase() || 'U'

  return (
    <header className="topbar">
      <button className="icon-button mobile-menu" type="button" aria-label="Open navigation" onClick={onMenuClick}>
        <Menu size={20} />
      </button>
      <form className="global-search" role="search" onSubmit={submitSearch}>
        <Search size={17} />
        <input
          aria-label="Search tasks"
          placeholder="Search anything..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <kbd>⌘ K</kbd>
      </form>
      <div className="topbar-actions">
        <div className="popover-wrap">
          <button
            className="icon-button notification-button"
            type="button"
            aria-label={unreadNotificationCount ? `Notifications, ${unreadNotificationCount} unread` : 'Notifications'}
            aria-expanded={notificationsOpen}
            onClick={() => setNotificationsOpen((open) => !open)}
          >
            <Bell size={19} />
            {unreadNotificationCount > 0 && (
              <span className="notification-count">
                {unreadNotificationCount > 9 ? '9+' : unreadNotificationCount}
              </span>
            )}
          </button>
          {notificationsOpen && (
            <div className="popover notification-popover">
              <div className="notification-heading">
                <strong>Notifications</strong>
                <button
                  type="button"
                  className="mark-read-button"
                  onClick={markAllNotificationsRead}
                  disabled={!unreadNotificationCount}
                >
                  <CheckCheck size={13} /> Mark all read
                </button>
              </div>
              {notifications.length === 0 ? (
                <p className="notification-empty">New activity and chat messages from teammates will appear here.</p>
              ) : (
                <ul className="notification-list">
                  {notifications.map((notification) => (
                    <li key={notification.id}>
                      <button
                        type="button"
                        className={`notification-item${notification.read ? '' : ' is-unread'}`}
                        onClick={() => openNotification(notification)}
                      >
                        <span className="notification-type-icon">
                          {notification.type === 'chat' ? <MessageCircle size={15} /> : <ClipboardList size={15} />}
                        </span>
                        <span className="notification-copy">
                          <strong>{notification.title}</strong>
                          <span>{notification.description}</span>
                          <small>{format(new Date(notification.createdAt), 'MMM d, h:mm a')}</small>
                        </span>
                        {!notification.read && <span className="notification-unread-dot" aria-label="Unread" />}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
        <div className="topbar-divider" />
        <div className="popover-wrap">
          <button
            className="profile-trigger"
            type="button"
            aria-expanded={profileOpen}
            onClick={() => setProfileOpen((open) => !open)}
          >
            <span className="avatar">{initials}</span>
            <span className="profile-trigger-copy"><strong>{user?.name || 'User'}</strong><small>{user?.role || 'Member'}</small></span>
            <ChevronDown size={15} />
          </button>
          {profileOpen && (
            <div className="popover profile-popover">
              <strong>{user?.name}</strong>
              <p>{user?.email}</p>
              <button type="button" onClick={() => { setProfileOpen(false); navigate('/settings') }}>
                Account settings
              </button>
              <button type="button" onClick={handleLogout}>Sign out</button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
