import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { TaskProvider } from './context/TaskContext.jsx'
import { Toaster } from 'sonner'
import { AuthProvider } from './context/AuthContext'
import { WorkspaceRealtimeProvider } from './context/WorkspaceRealtimeContext'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AuthProvider>
      <WorkspaceRealtimeProvider>
        <TaskProvider>
          <App />
          <Toaster position="top-right" richColors />
        </TaskProvider>
      </WorkspaceRealtimeProvider>
    </AuthProvider>
  </StrictMode>,
)
