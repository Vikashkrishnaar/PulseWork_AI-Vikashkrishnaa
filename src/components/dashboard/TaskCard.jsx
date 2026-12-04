import { format, isValid, parseISO } from 'date-fns'
import { CalendarDays, MoreHorizontal, Pencil, Sparkles, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { api } from '../../services/api'

function formatDate(value, pattern) {
  const date = parseISO(value)
  return isValid(date) ? format(date, pattern) : 'No date'
}

function classNameFor(value) {
  return value.toLowerCase().replaceAll(' ', '-')
}

function getSummaryErrorMessage(error) {
  const status = error.response?.status
  if (status === 429) {
    return error.response?.data?.message || 'Too many summary requests. Please try again later.'
  }
  if (status === 401) return 'Sign in to generate a task summary.'
  if (status === 400) return 'This task does not have a valid backend task ID.'
  if (status === 404) return 'This task could not be found.'
  return 'Unable to generate a summary. Please try again.'
}

export function TaskCard({ task, onEdit, onDelete }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [summary, setSummary] = useState('')
  const [summaryError, setSummaryError] = useState('')
  const [summaryLoading, setSummaryLoading] = useState(false)

  async function generateSummary() {
    setSummary('')
    setSummaryError('')
    setSummaryLoading(true)
    try {
      const response = await api.post(
        `/tasks/${encodeURIComponent(task.id)}/summarize`,
        {},
        { timeout: 35000 }
      )
      if (!response.data?.success || typeof response.data.summary !== 'string') {
        throw new Error('The summary response was invalid.')
      }
      setSummary(response.data.summary)
    } catch (error) {
      setSummaryError(getSummaryErrorMessage(error))
    } finally {
      setSummaryLoading(false)
    }
  }

  return (
    <article className="task-card">
      <div className="task-card-top">
        <div className="task-card-badges">
          <span className={`priority-badge priority-${classNameFor(task.priority)}`}>
            <span className="priority-dot" />{task.priority}
          </span>
          <span className={`status-badge status-${classNameFor(task.status)}`}>{task.status}</span>
        </div>
        <div className="task-card-actions">
          <button type="button" className="icon-button task-menu-button" onClick={() => setMenuOpen((open) => !open)} aria-label={`Actions for ${task.title}`} aria-expanded={menuOpen}>
            <MoreHorizontal size={19} />
          </button>
          <div className={`task-action-menu ${menuOpen ? 'task-action-menu-open' : ''}`}>
            <button type="button" onClick={() => { setMenuOpen(false); onEdit(task) }}><Pencil size={14} /> Edit task</button>
            <button type="button" onClick={() => { setMenuOpen(false); onDelete(task) }}><Trash2 size={14} /> Delete task</button>
          </div>
        </div>
      </div>
      <h3 className="task-card-title">{task.title}</h3>
      <p className="task-card-description">{task.description}</p>
      <button className="task-summary-button" type="button" onClick={generateSummary} disabled={summaryLoading}>
        <Sparkles size={13} /> {summaryLoading ? 'Generating...' : 'Generate Summary'}
      </button>
      {summaryError && <p className="task-summary-error" role="alert">{summaryError}</p>}
      {summary && <div className="task-summary-result" aria-live="polite"><strong>AI Summary</strong><p>{summary}</p></div>}
      {task.tags?.length > 0 && (
        <div className="task-tags">
          {task.tags.map((tag) => <span className="task-tag" key={tag}>{tag}</span>)}
        </div>
      )}
      <div className="task-card-footer">
        <div className="task-assignee">
          <span className="avatar avatar-tiny">{task.assignee.split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase()}</span>
          <span>{task.assignee}</span>
        </div>
        <span className="task-date">
          <CalendarDays size={14} />
          <span>Due {formatDate(task.dueDate, 'MMM d')}</span>
        </span>
      </div>
      <div className="task-created-date">Created {formatDate(task.createdAt, 'MMM d, yyyy')}</div>
    </article>
  )
}
