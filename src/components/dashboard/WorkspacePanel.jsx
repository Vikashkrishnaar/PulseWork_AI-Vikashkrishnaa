import { useEffect, useState } from 'react'
import { format } from 'date-fns'
import { useWorkspaceRealtime } from '../../context/WorkspaceRealtimeContext'

export function WorkspacePanel() {
  const {
    connectionStatus,
    activities,
    messages,
    activityError,
    chatError,
    setChatError,
    setChatActive,
    sendMessage,
  } = useWorkspaceRealtime()
  const [draft, setDraft] = useState('')

  useEffect(() => {
    setChatActive(true)
    return () => setChatActive(false)
  }, [setChatActive])

  async function submitMessage(event) {
    event.preventDefault()
    setChatError('')
    try {
      await sendMessage(draft)
      setDraft('')
    } catch (error) {
      setChatError(error.message)
    }
  }

  return (
    <section className="workspace-live-grid" aria-label="Live workspace updates">
      <article className="panel activity-panel">
        <div className="panel-heading">
          <div><h2>Activity Feed</h2><p>Latest workspace changes</p></div>
          <span className="live-status"><span className={connectionStatus === 'connected' ? 'online-dot' : 'offline-dot'} /> {connectionStatus}</span>
        </div>
        {activityError ? (
          <div className="workspace-empty workspace-error" role="alert">{activityError}</div>
        ) : activities.length === 0 ? (
          <div className="workspace-empty">No workspace activity yet.</div>
        ) : (
          <ul className="activity-list">
            {activities.map((activity) => (
              <li key={activity.id}>
                <span className="activity-avatar">{activity.actorName?.charAt(0).toUpperCase() || 'U'}</span>
                <span>
                  <strong>{activity.actorName}</strong> {activity.action.toLowerCase()} <b>“{activity.taskTitle}”</b>
                  <small>{format(new Date(activity.createdAt), 'MMM d, h:mm a')}</small>
                </span>
              </li>
            ))}
          </ul>
        )}
      </article>

      <article className="panel chat-panel">
        <div className="panel-heading">
          <div><h2>Workspace Chat</h2><p>Chat with everyone in this workspace</p></div>
          <span className="live-status"><span className={connectionStatus === 'connected' ? 'online-dot' : 'offline-dot'} /> {connectionStatus}</span>
        </div>
        <div className="chat-messages" aria-live="polite">
          {messages.length === 0 ? (
            <div className="workspace-empty">No messages yet.</div>
          ) : messages.map((message) => (
            <div className="chat-message" key={message.id}>
              <strong>{message.senderName}</strong>
              <p>{message.message}</p>
              <small>{format(new Date(message.createdAt), 'MMM d, h:mm a')}</small>
            </div>
          ))}
        </div>
        {chatError && <div className="workspace-error" role="alert">{chatError}</div>}
        <form className="chat-form" onSubmit={submitMessage}>
          <input
            value={draft}
            maxLength={500}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Type a message..."
            aria-label="Workspace chat message"
          />
          <button className="button button-primary" type="submit" disabled={!draft.trim() || connectionStatus !== 'connected'}>
            Send
          </button>
        </form>
      </article>
    </section>
  )
}
