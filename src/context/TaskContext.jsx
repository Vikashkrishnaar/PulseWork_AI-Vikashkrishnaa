import { useCallback, useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { TaskContext } from './TaskContext.js'
import { readTasks, saveTasks } from '../services/taskStorage'
import { api } from '../services/api'

export function TaskProvider({ children }) {
  const [tasks, setTasks] = useState(() => readTasks())
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('All statuses')
  const [priorityFilter, setPriorityFilter] = useState('All priorities')
  const [sortBy, setSortBy] = useState('dueDate')

  useEffect(() => {
    try {
      saveTasks(tasks)
    } catch (error) {
      console.error('Tasks could not be saved to local storage.', error)
      toast.error('Tasks could not be saved', { description: 'Check your browser storage settings and try again.' })
    }
  }, [tasks])

  useEffect(() => {
    api.get('/tasks')
      .then((response) => {
        const backendTasks = response.data.data.map((task) => ({
          ...task,
          id: task._id,
          assignee: task.assignedTo?.name || '',
          dueDate: task.dueDate ? task.dueDate.slice(0, 10) : '',
          tags: task.tags || [],
        }))
        setTasks(backendTasks)
      })
      .catch(() => {
        // Keep local tasks available if the backend is temporarily unavailable.
      })
  }, [])

  const createTask = useCallback(async (task) => {
    const response = await api.post('/tasks', {
      title: task.title,
      description: task.description,
      status: task.status,
      priority: task.priority,
      dueDate: task.dueDate || undefined,
    })
    const created = {
      ...response.data.data,
      id: response.data.data._id,
      assignee: task.assignee || '',
      dueDate: task.dueDate || '',
      tags: task.tags || [],
    }
    setTasks((current) => [created, ...current])
    return created
  }, [])

  const updateTask = useCallback(async (id, updates) => {
    if (updates.attachmentUrl) {
      setTasks((current) => current.map((task) => (
        task.id === id ? { ...task, ...updates, updatedAt: new Date().toISOString() } : task
      )))
      return
    }

    const payload = {}
    for (const field of ['title', 'description', 'status', 'priority', 'dueDate']) {
      if (updates[field] !== undefined) payload[field] = updates[field] || undefined
    }
    const response = await api.put(`/tasks/${id}`, payload)
    const updated = {
      ...response.data.data,
      id: response.data.data._id,
      assignee: updates.assignee || '',
      dueDate: response.data.data.dueDate ? response.data.data.dueDate.slice(0, 10) : '',
      tags: updates.tags || [],
    }
    setTasks((current) => current.map((task) => (
      task.id === id ? updated : task
    )))
    return updated
  }, [])

  const deleteTask = useCallback(async (id) => {
    await api.delete(`/tasks/${id}`)
    setTasks((current) => current.filter((task) => task.id !== id))
  }, [])

  const filteredTasks = useMemo(() => {
    const query = search.trim().toLowerCase()
    return tasks
      .filter((task) => !query || task.title.toLowerCase().includes(query))
      .filter((task) => statusFilter === 'All statuses' || task.status === statusFilter)
      .filter((task) => priorityFilter === 'All priorities' || task.priority === priorityFilter)
      .sort((first, second) => {
        const firstValue = sortBy === 'createdAt' ? first.createdAt : first.dueDate
        const secondValue = sortBy === 'createdAt' ? second.createdAt : second.dueDate
        return sortBy === 'createdAt'
          ? secondValue.localeCompare(firstValue)
          : firstValue.localeCompare(secondValue)
      })
  }, [tasks, search, statusFilter, priorityFilter, sortBy])

  const value = useMemo(() => ({
    tasks,
    filteredTasks,
    search,
    setSearch,
    statusFilter,
    setStatusFilter,
    priorityFilter,
    setPriorityFilter,
    sortBy,
    setSortBy,
    createTask,
    updateTask,
    deleteTask,
  }), [
    tasks,
    filteredTasks,
    search,
    statusFilter,
    priorityFilter,
    sortBy,
    createTask,
    updateTask,
    deleteTask,
  ])

  return <TaskContext.Provider value={value}>{children}</TaskContext.Provider>
}
