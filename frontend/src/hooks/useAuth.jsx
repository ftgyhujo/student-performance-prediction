import { createContext, useContext, useState } from 'react'
import api from '../services/api'

const Ctx = createContext(null)
export const useAuth = () => useContext(Ctx)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('user')) } catch { return null }
  })
  const save = (token, u) => {
    localStorage.setItem('token', token)
    localStorage.setItem('user', JSON.stringify(u))
    setUser(u)
  }
  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password })
    save(data.access_token, data.user); return data.user
  }
  const register = async payload => {
    const { data } = await api.post('/auth/register', payload)
    save(data.access_token, data.user); return data.user
  }
  const logout = async () => {
    try { await api.post('/auth/logout') } catch { /* token discarded anyway */ }
    localStorage.removeItem('token'); localStorage.removeItem('user'); setUser(null)
  }
  return <Ctx.Provider value={{ user, setUser, login, register, logout }}>{children}</Ctx.Provider>
}
