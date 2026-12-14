import axios from 'axios'

// Local dev: Vite proxies /api -> localhost:5000. Production: set VITE_API_URL
// to the deployed backend, e.g. https://your-api.onrender.com/api
const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || '/api' })
api.interceptors.request.use(cfg => {
  const token = localStorage.getItem('token')
  if (token) cfg.headers.Authorization = `Bearer ${token}`
  return cfg
})
api.interceptors.response.use(r => r, err => {
  if (err.response?.status === 401 && !location.pathname.includes('login')) {
    localStorage.removeItem('token'); localStorage.removeItem('user')
    location.href = '/login'
  }
  return Promise.reject(err)
})
export const errMsg = e => e?.response?.data?.error || e?.message || 'Something went wrong'
export const download = async (url, filename) => {
  const res = await api.get(url, { responseType: 'blob' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(res.data); a.download = filename; a.click()
  URL.revokeObjectURL(a.href)
}
export default api
