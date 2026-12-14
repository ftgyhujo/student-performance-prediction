import { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  LayoutDashboard, Users, UserPlus, CalendarCheck, BookOpenCheck, BrainCircuit,
  BarChart3, Lightbulb, FileBarChart, Database, ShieldCheck, Settings, LogOut,
  GraduationCap, PanelLeftClose, PanelLeftOpen, Menu, X
} from 'lucide-react'
import { useAuth } from '../hooks/useAuth'

const NAV = [
  ['/dashboard', 'Dashboard', LayoutDashboard, ['admin', 'teacher', 'student']],
  ['/students', 'Students', Users, ['admin', 'teacher', 'student']],
  ['/students/new', 'Add Student', UserPlus, ['admin', 'teacher']],
  ['/attendance', 'Attendance', CalendarCheck, ['admin', 'teacher', 'student']],
  ['/performance', 'Academic Performance', BookOpenCheck, ['admin', 'teacher', 'student']],
  ['/prediction', 'Dropout Prediction', BrainCircuit, ['admin', 'teacher', 'student']],
  ['/analytics', 'Performance Analytics', BarChart3, ['admin', 'teacher', 'student']],
  ['/recommendations', 'Recommendations', Lightbulb, ['admin', 'teacher', 'student']],
  ['/reports', 'Reports', FileBarChart, ['admin', 'teacher', 'student']],
  ['/dataset', 'Dataset Management', Database, ['admin', 'teacher']],
  ['/users', 'User Management', ShieldCheck, ['admin']],
  ['/settings', 'Settings', Settings, ['admin', 'teacher', 'student']],
]

export default function Layout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const items = NAV.filter(([, , , roles]) => roles.includes(user?.role))

  const sidebar = (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-3 px-5 py-5">
        <div className="float-3d shrink-0 w-11 h-11 rounded-2xl bg-gradient-to-br from-cyan-400 via-blue-600 to-violet-600
                        flex items-center justify-center shadow-lg shadow-blue-900/50">
          <GraduationCap className="text-white" size={24} />
        </div>
        {!collapsed && (
          <div className="min-w-0">
            <p className="font-black text-sm text-white leading-tight">EduPredict <span className="text-cyan-300">3D</span></p>
            <p className="text-[11px] text-blue-200/80 leading-tight">Sri Siddhartha Institute of Technology</p>
          </div>
        )}
      </div>
      <nav className="flex-1 overflow-y-auto px-3 space-y-1 pb-3">
        {items.map(([to, label, Icon]) => (
          <NavLink key={to} to={to} onClick={() => setMobileOpen(false)} title={label}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-all duration-200
               hover:translate-x-1 ${isActive
                 ? 'bg-gradient-to-r from-blue-600 to-violet-600 text-white shadow-lg shadow-blue-950/50'
                 : 'text-blue-100/85 hover:bg-white/10 hover:text-white'}`}>
            <Icon size={19} className="shrink-0" />
            {!collapsed && <span className="truncate">{label}</span>}
          </NavLink>
        ))}
      </nav>
      <div className="p-3 border-t border-white/10">
        {!collapsed && (
          <div className="px-2 pb-2">
            <p className="text-sm font-bold text-white truncate">{user?.name}</p>
            <p className="text-xs text-blue-200/80 capitalize">{user?.role} · {user?.email}</p>
          </div>
        )}
        <button onClick={async () => { await logout(); navigate('/login') }}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-rose-200 hover:bg-rose-500/20 transition">
          <LogOut size={19} />{!collapsed && 'Logout'}
        </button>
        <button onClick={() => setCollapsed(c => !c)}
          className="hidden lg:flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-blue-100/80 hover:bg-white/10 transition">
          {collapsed ? <PanelLeftOpen size={19} /> : <PanelLeftClose size={19} />}
          {!collapsed && 'Collapse'}
        </button>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-[radial-gradient(1100px_550px_at_85%_-10%,#dbeafe,transparent),radial-gradient(900px_500px_at_-10%_110%,#ede9fe,transparent)] bg-slate-100">
      <aside className={`glass-dark fixed inset-y-0 left-0 z-40 hidden lg:block transition-all duration-300
        ${collapsed ? 'w-[76px]' : 'w-64'} shadow-depth`}>{sidebar}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-navy-900/60" onClick={() => setMobileOpen(false)} />
          <motion.aside initial={{ x: -280 }} animate={{ x: 0 }}
            className="glass-dark absolute inset-y-0 left-0 w-64 shadow-depth">
            <button className="absolute top-4 right-3 text-white" onClick={() => setMobileOpen(false)}><X /></button>
            {sidebar}
          </motion.aside>
        </div>
      )}

      <div className={`transition-all duration-300 ${collapsed ? 'lg:pl-[76px]' : 'lg:pl-64'}`}>
        <header className="sticky top-0 z-30 glass border-b border-white/60 px-4 md:px-7 py-3 flex items-center gap-3">
          <button className="lg:hidden p-2 rounded-lg hover:bg-slate-200/70" onClick={() => setMobileOpen(true)}><Menu size={20} /></button>
          <p className="font-extrabold text-navy-900 text-sm md:text-base truncate">
            Student Performance and Dropout Prediction System
            <span className="hidden md:inline text-slate-400 font-semibold"> · Machine Learning</span>
          </p>
          <span className="ml-auto badge bg-indigo-100 text-indigo-700 capitalize shrink-0">{user?.role}</span>
        </header>
        <main className="p-4 md:p-7 max-w-[1500px] mx-auto">
          <Outlet />
          <p className="text-center text-xs text-slate-400 mt-10">
            Predictions are early-warning estimates for teacher review and student support — not automatic decisions.
          </p>
        </main>
      </div>
    </div>
  )
}
