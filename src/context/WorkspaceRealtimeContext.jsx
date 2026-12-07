import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { io } from 'socket.io-client'
import { toast } from 'sonner'
import { api } from '../services/api'
import { useAuth } from './AuthContext'

const WorkspaceRealtimeContext = createContext(null)

function getSocketUrl() {
  if (import.meta.env.VITE_SOCKET_URL) return import.meta.env.VITE_SOCKET_URL
  const apiUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api'
  return apiUrl.replace(/\/api\/?$/, '')
}

export function WorkspaceRealtimeProvider({ children }) {
  const { user } = useAuth()
  const [socket, setSocket] = useState(null)
  const [connectionStatus, setConnectionStatus] = useState('disconnected')
  const [activities, setActivities] = useState([])
  const [messages, setMessages] = useState([])
  const [activityError, setActivityError] = useState('')
  const [chatError, setChatError] = useState('')
  const chatActiveRef = useRef(false)

  useEffect(() => {
    if (!user) {
      setSocket((current) => {
        current?.disconnect()
        return null
      })
      setConnectionStatus('disconnected')
      setActivities([])
      setMessages([])
      return undefined
    }

    const connection = io(getSocketUrl(), {
      withCredentials: true,
      transports: ['websocket', 'polling'],
      reconnection: true,
    })
    setSocket(connection)

    connection.on('connect', () => setConnectionStatus('connected'))
    connection.on('disconnect', () => setConnectionStatus('disconnected'))
    connection.on('connect_error', (error) => {
      setConnectionStatus('disconnected')
      setChatError(error.message || 'Unable to connect to workspace chat.')
    })
    connection.on('activity:new', (activity) => {
      setActivities((current) => [activity, ...current].slice(0, 20))
    })
    connection.on('chat:new', (message) => {
      setMessages((current) => (
        current.some((item) => item.id === message.id) ? current : [...current, message].slice(-50)
      ))
      if (!chatActiveRef.current && String(message.senderId) !== String(user.id)) {
        const preview = message.message.length > 60
          ? `${message.message.slice(0, 60)}...`
          : message.message
        toast.info(`New message from ${message.senderName}`, { description: preview })
      }
    })

    api.get('/activity')
      .then((response) => setActivities(response.data.data))
      .catch(() => setActivityError('Unable to load activity history.'))
    api.get('/chat/messages')
      .then((response) => setMessages(response.data.data))
      .catch(() => setChatError('Unable to load chat history.'))

    return () => connection.disconnect()
  }, [user])

  const setChatActive = useCallback((active) => {
    chatActiveRef.current = active
  }, [])

  const sendMessage = useCallback((message) => {
    const text = message.trim()
    if (!text) return Promise.reject(new Error('Message cannot be empty.'))
    if (text.length > 500) return Promise.reject(new Error('Message cannot exceed 500 characters.'))
    if (!socket?.connected) return Promise.reject(new Error('Chat is disconnected.'))

    return new Promise((resolve, reject) => {
      socket.emit('chat:send', text, (result) => {
        if (result?.ok) resolve(result.data)
        else reject(new Error(result?.message || 'Message could not be saved.'))
      })
    })
  }, [socket])

  const value = useMemo(() => ({
    connectionStatus,
    activities,
    messages,
    activityError,
    chatError,
    setChatError,
    setChatActive,
    sendMessage,
  }), [connectionStatus, activities, messages, activityError, chatError, setChatActive, sendMessage])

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
