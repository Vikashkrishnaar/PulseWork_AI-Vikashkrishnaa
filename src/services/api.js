import axios from 'axios'

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'https://jsonplaceholder.typicode.com',
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
})

export async function uploadTaskAttachment(taskId, file) {
  const formData = new FormData()
  formData.append('attachment', file)
  const response = await api.post(`/tasks/${taskId}/attachments`, formData)
  return response.data.data
}
