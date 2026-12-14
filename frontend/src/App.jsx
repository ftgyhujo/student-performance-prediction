import { Routes, Route, Navigate } from 'react-router-dom'
import Layout from './layouts/Layout'
import Login from './pages/Login'
import Register from './pages/Register'
import Dashboard from './pages/Dashboard'
import Students from './pages/Students'
import StudentForm from './pages/StudentForm'
import StudentProfile from './pages/StudentProfile'
import Attendance from './pages/Attendance'
import Performance from './pages/Performance'
import Prediction from './pages/Prediction'
import Analytics from './pages/Analytics'
import Recommendations from './pages/Recommendations'
import Reports from './pages/Reports'
import Dataset from './pages/Dataset'
import Users from './pages/Users'
import Settings from './pages/Settings'
import { useAuth } from './hooks/useAuth'

function Protected({ children, roles }) {
  const { user } = useAuth()
  if (!user) return <Navigate to="/login" replace />
  if (roles && !roles.includes(user.role)) return <Navigate to="/dashboard" replace />
  return children
}

export default function App() {
  const { user } = useAuth()
  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/dashboard" replace /> : <Login />} />
      <Route path="/register" element={user ? <Navigate to="/dashboard" replace /> : <Register />} />
      <Route element={<Protected><Layout /></Protected>}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/students" element={<Students />} />
        <Route path="/students/new" element={<Protected roles={['admin', 'teacher']}><StudentForm /></Protected>} />
        <Route path="/students/:id" element={<StudentProfile />} />
        <Route path="/students/:id/edit" element={<Protected roles={['admin', 'teacher']}><StudentForm /></Protected>} />
        <Route path="/attendance" element={<Attendance />} />
        <Route path="/performance" element={<Performance />} />
        <Route path="/prediction" element={<Prediction />} />
        <Route path="/analytics" element={<Analytics />} />
        <Route path="/recommendations" element={<Recommendations />} />
        <Route path="/reports" element={<Protected roles={['admin', 'teacher']}><Reports /></Protected>} />
        <Route path="/dataset" element={<Protected roles={['admin', 'teacher']}><Dataset /></Protected>} />
        <Route path="/users" element={<Protected roles={['admin']}><Users /></Protected>} />
        <Route path="/settings" element={<Settings />} />
      </Route>
      <Route path="*" element={<Navigate to={user ? '/dashboard' : '/login'} replace />} />
    </Routes>
  )
}
