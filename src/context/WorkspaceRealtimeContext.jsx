import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { io } from 'socket.io-client'
import { toast } from 'sonner'
import { api } from '../services/api'
import { useAuth } from './AuthContext'

const WorkspaceRealtimeContext = createContext(null)
const MAX_NOTIFICATIONS = 50

function notificationStorageKey(userId) {
  return `pulseworks.notifications.${userId}`
}

function readNotifications(userId) {
  try {
    const stored = window.localStorage.getItem(notificationStorageKey(userId))
    if (!stored) return []

    const parsed = JSON.parse(stored)
    if (!Array.isArray(parsed)) throw new Error('Saved notifications are not in the expected format.')
    return parsed.slice(0, MAX_NOTIFICATIONS)
  } catch (error) {
    console.error('Notifications could not be loaded from local storage.', error)
    toast.error('Notifications could not be loaded', { description: 'Check your browser storage settings.' })
    return []
  }
}

function getSocketUrl() {
  if (import.meta.env.VITE_SOCKET_URL) return import.meta.env.VITE_SOCKET_URL
  const apiUrl = import.meta.env.VITE_API_BASE_URL || '/api'
  const origin = apiUrl.replace(/\/api\/?$/, '')
  return origin || undefined
}

export function WorkspaceRealtimeProvider({ children }) {
  const { user } = useAuth()
  return (
    <WorkspaceRealtimeSession key={user ? String(user.id) : 'anonymous'} user={user}>
      {children}
    </WorkspaceRealtimeSession>
  )
}

function WorkspaceRealtimeSession({ children, user }) {
  const [connectionStatus, setConnectionStatus] = useState('disconnected')
  const [activities, setActivities] = useState([])
  const [messages, setMessages] = useState([])
  const [notifications, setNotifications] = useState(() => (
    user ? readNotifications(String(user.id)) : []
  ))
  const [activityError, setActivityError] = useState('')
  const [chatError, setChatError] = useState('')
  const socketRef = useRef(null)
  const chatActiveRef = useRef(false)

  useEffect(() => {
    if (!user) return undefined

    const userId = String(user.id)
    const connection = io(getSocketUrl(), {
      withCredentials: true,
      transports: ['websocket', 'polling'],
      reconnection: true,
    })
    socketRef.current = connection

    connection.on('connect', () => setConnectionStatus('connected'))
    connection.on('disconnect', () => setConnectionStatus('disconnected'))
    connection.on('connect_error', (error) => {
      setConnectionStatus('disconnected')
      setChatError(error.message || 'Unable to connect to workspace chat.')
    })
    connection.on('activity:new', (activity) => {
      setActivities((current) => [activity, ...current].slice(0, 20))
      if (String(activity.actorId) !== userId) {
        const notification = {
          id: `activity:${activity.id}`,
          type: 'activity',
          title: `${activity.actorName} ${activity.action.toLowerCase()}`,
          description: activity.taskTitle,
          createdAt: activity.createdAt,
          read: false,
        }
        setNotifications((current) => [
          notification,
          ...current.filter((item) => item.id !== notification.id),
        ].slice(0, MAX_NOTIFICATIONS))
        toast.info(notification.title, { description: notification.description })
      }
    })
    connection.on('chat:new', (message) => {
      setMessages((current) => (
        current.some((item) => item.id === message.id) ? current : [...current, message].slice(-50)
      ))
      if (String(message.senderId) !== userId) {
        const preview = message.message.length > 60
          ? `${message.message.slice(0, 60)}...`
          : message.message
        const notification = {
          id: `chat:${message.id}`,
          type: 'chat',
          title: `New message from ${message.senderName}`,
          description: preview,
          createdAt: message.createdAt,
          read: false,
        }
        setNotifications((current) => [
          notification,
          ...current.filter((item) => item.id !== notification.id),
        ].slice(0, MAX_NOTIFICATIONS))
        if (!chatActiveRef.current) {
          toast.info(notification.title, { description: preview })
        }
      }
    })

    api.get('/activity')
      .then((response) => setActivities(response.data.data))
      .catch(() => setActivityError('Unable to load activity history.'))
    api.get('/chat/messages')
      .then((response) => setMessages(response.data.data))
      .catch(() => setChatError('Unable to load chat history.'))

    return () => {
      connection.disconnect()
      if (socketRef.current === connection) socketRef.current = null
    }
  }, [user])

  useEffect(() => {
    if (!user) return

    try {
      window.localStorage.setItem(
        notificationStorageKey(String(user.id)),
        JSON.stringify(notifications)
      )
    } catch (error) {
      console.error('Notifications could not be saved to local storage.', error)
      toast.error('Notifications could not be saved', { description: 'Check your browser storage settings.' })
    }
  }, [notifications, user])

  const setChatActive = useCallback((active) => {
    chatActiveRef.current = active
  }, [])

  const markNotificationRead = useCallback((notificationId) => {
    setNotifications((current) => current.map((notification) => (
      notification.id === notificationId ? { ...notification, read: true } : notification
    )))
  }, [])

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((current) => current.map((notification) => (
      notification.read ? notification : { ...notification, read: true }
    )))
  }, [])

  const sendMessage = useCallback((message) => {
    const text = message.trim()
    if (!text) return Promise.reject(new Error('Message cannot be empty.'))
    if (text.length > 500) return Promise.reject(new Error('Message cannot exceed 500 characters.'))
    const socket = socketRef.current
    if (!socket?.connected) return Promise.reject(new Error('Chat is disconnected.'))

    return new Promise((resolve, reject) => {
      socket.emit('chat:send', text, (result) => {
        if (result?.ok) resolve(result.data)
        else reject(new Error(result?.message || 'Message could not be saved.'))
      })
    })
  }, [])

  const value = useMemo(() => ({
    connectionStatus,
    activities,
    messages,
    notifications,
    unreadNotificationCount: notifications.filter((notification) => !notification.read).length,
    activityError,
    chatError,
    setChatError,
    setChatActive,
    sendMessage,
    markNotificationRead,
    markAllNotificationsRead,
  }), [
    connectionStatus,
    activities,
    messages,
    notifications,
    activityError,
    chatError,
    setChatActive,
    sendMessage,
    markNotificationRead,
    markAllNotificationsRead,
  ])

  return (
    <WorkspaceRealtimeContext.Provider value={value}>
      {children}
    </WorkspaceRealtimeContext.Provider>
  )
}

export function useWorkspaceRealtime() {
  const context = useContext(WorkspaceRealtimeContext)
  if (!context) throw new Error('useWorkspaceRealtime must be used within WorkspaceRealtimeProvider.')
  return context
}
