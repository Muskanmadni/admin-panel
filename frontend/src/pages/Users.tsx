import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Users as UsersIcon, Eye, Edit3,
  Home, BarChart2, Clock, Settings, ChevronRight,
  Bell, User, LogOut, Crown, Search, RefreshCw,
  Calendar, CheckCircle, AlertCircle, Shield,
  UserCheck, Activity
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import {
  getAllUsers, updateUserRole, getMyRole,
  UserRole, Role, ROLE_LABELS, ROLE_COLORS, canManageUsers
} from '../lib/roles'
import { logActivity } from '../lib/activity'
import '../styles/Dashboard.css'
import '../styles/Users.css'

export default function Users() {
  const navigate = useNavigate()
  const [users, setUsers] = useState<UserRole[]>([])
  const [myRole, setMyRole] = useState<Role | null>(null)
  const [currentUser, setCurrentUser] = useState<{ name: string; email: string } | null>(null)
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [updating, setUpdating] = useState<string | null>(null)
  const [showUserMenu, setShowUserMenu] = useState(false)
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null)

  useEffect(() => {
    loadData()
    const handleClick = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest('.user-menu-wrapper')) setShowUserMenu(false)
    }
    document.addEventListener('click', handleClick)
    return () => document.removeEventListener('click', handleClick)
  }, [])

  const loadData = async () => {
    setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { navigate('/login'); return }
    setCurrentUser({ name: user.user_metadata?.name || 'User', email: user.email || '' })
    const [role, allUsers] = await Promise.all([getMyRole(), getAllUsers()])
    setMyRole(role)
    setUsers(allUsers)
    setLoading(false)
  }

  const handleRoleChange = async (userId: string, newRole: Role, email: string) => {
    if (!canManageUsers(myRole)) return
    setUpdating(userId)
    const success = await updateUserRole(userId, newRole)
    if (success) {
      await logActivity('updated', 'Users', `Changed ${email} role to ${ROLE_LABELS[newRole]}`)
      setUsers(prev => prev.map(u => u.user_id === userId ? { ...u, role: newRole } : u))
      showToast(`${email} is now ${ROLE_LABELS[newRole]}`, 'success')
    } else {
      showToast('Failed to update role', 'error')
    }
    setUpdating(null)
  }

  const showToast = (msg: string, type: 'success' | 'error') => {
    setToast({ msg, type })
    setTimeout(() => setToast(null), 3000)
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    navigate('/login')
  }

  const filtered = users.filter(u =>
    u.email.toLowerCase().includes(search.toLowerCase())
  )

  const navItems = [
    { icon: <Home size={18} />,      label: 'Dashboard', path: '/dashboard' },
    { icon: <UsersIcon size={18} />, label: 'Users',     path: '/users',    active: true },
    { icon: <BarChart2 size={18} />, label: 'Workflows', path: '#' },
    { icon: <Clock size={18} />,     label: 'Pending',   path: '#' },
    { icon: <Settings size={18} />,  label: 'Settings',  path: '/settings' },
  ]

  const roleStats = {
    total:   users.length,
    admins:  users.filter(u => u.role === 'admin').length,
    managers: users.filter(u => u.role === 'manager').length,
    employees: users.filter(u => u.role === 'employee').length,
  }

  // Table column definitions with icons
  const columns = [
    { label: 'User',       icon: <User size={11} />,       color: '#ec4899' },
    { label: 'Role',       icon: <Shield size={11} />,     color: '#a855f7' },
    { label: 'Joined',     icon: <Calendar size={11} />,   color: '#3b82f6' },
    { label: 'Last Login', icon: <Clock size={11} />,      color: '#10b981' },
    { label: 'Status',     icon: <Activity size={11} />,   color: '#f59e0b' },
    ...(canManageUsers(myRole)
      ? [{ label: 'Actions', icon: <UserCheck size={11} />, color: '#8b5cf6' }]
      : [])
  ]

  if (loading) return (
    <div className="dash-loading"><div className="dash-spinner" /></div>
  )

  return (
    <div className="dash-wrapper">

      {/* Background */}
      <div className="dash-bg">
        <div className="dash-blob dash-blob-1" />
        <div className="dash-blob dash-blob-2" />
        <div className="dash-blob dash-blob-3" />
        <div className="dash-grid" />
      </div>

      {/* Sidebar */}
      <aside className="dash-sidebar">
        <div className="dash-logo">
          <div className="dash-logo-img-wrap">
            <img src="/logo.png" alt="Logo" className="dash-logo-img"
              onError={e => { e.currentTarget.style.display = 'none' }} />
            <div className="dash-logo-glow" />
          </div>
          <div>
            <span className="dash-logo-name">CliCLTake</span>
            <span className="dash-logo-sub">Admin Panel</span>
          </div>
        </div>

        <nav className="dash-nav">
          {navItems.map((item, i) => (
            <a key={i} href={item.path}
              onClick={e => { e.preventDefault(); if (item.path !== '#') navigate(item.path) }}
              className={`dash-nav-item${item.active ? ' active' : ''}`}>
              {item.icon}
              <span>{item.label}</span>
              {item.active && <ChevronRight size={14} className="dash-nav-arrow" />}
            </a>
          ))}
        </nav>

        <div className="dash-sidebar-footer">
          <div className="dash-user-mini">
            <div className="dash-avatar-sm">{currentUser?.name?.charAt(0).toUpperCase()}</div>
            <div>
              <p className="dash-mini-name">{currentUser?.name}</p>
              <p className="dash-mini-email">{currentUser?.email}</p>
            </div>
          </div>
          {myRole && (
            <div className="dash-role-badge" style={{
              background: `${ROLE_COLORS[myRole]}22`,
              color: ROLE_COLORS[myRole],
              border: `1px solid ${ROLE_COLORS[myRole]}44`
            }}>
              {ROLE_LABELS[myRole]}
            </div>
          )}
        </div>
      </aside>

      {/* Main */}
      <main className="dash-main">

        {/* Topbar */}
        <header className="dash-topbar">
          <div>
            <h1 className="dash-topbar-title">User Management 👥</h1>
            <p className="dash-topbar-sub">Manage roles and permissions</p>
          </div>
          <div className="dash-topbar-right">
            <button className="dash-icon-btn">
              <Bell size={18} /><span className="dash-notif-dot" />
            </button>
            <div className="user-menu-wrapper">
              <button className="dash-profile-btn" onClick={() => setShowUserMenu(!showUserMenu)}>
                <div className="dash-avatar">{currentUser?.name?.charAt(0).toUpperCase()}</div>
                <span className="dash-profile-name">{currentUser?.name}</span>
              </button>
              {showUserMenu && (
                <div className="dash-dropdown">
                  <a href="#" className="dash-drop-item"><User size={15} />Profile</a>
                  <a href="#" className="dash-drop-item"
                    onClick={e => { e.preventDefault(); navigate('/settings') }}>
                    <Settings size={15} />Settings
                  </a>
                  <hr className="dash-drop-hr" />
                  <button className="dash-drop-item dash-drop-logout" onClick={handleLogout}>
                    <LogOut size={15} />Logout
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <div className="dash-content">

          {/* Stats */}
          <div className="users-stats-row">
            {[
              { label: 'Total Users',  value: roleStats.total,   icon: <UsersIcon size={22} />, color: 'pink' },
              { label: 'Admins', value: roleStats.admins,  icon: <Crown size={22} />,     color: 'yellow' },
              { label: 'Managers',      value: roleStats.managers, icon: <Edit3 size={22} />,     color: 'purple' },
              { label: 'Employees',      value: roleStats.employees, icon: <Eye size={22} />,       color: 'blue' },
            ].map((s, i) => (
              <div key={i} className={`users-stat-card users-stat-${s.color}`}>
                <div className="users-stat-icon">{s.icon}</div>
                <div>
                  <p className="users-stat-value">{s.value}</p>
                  <p className="users-stat-label">{s.label}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Users Table */}
          <div className="users-card">
            <div className="users-card-header">
              <h2 className="users-card-title">
                <span className="users-card-title-dot" />
                All Users
              </h2>
              <div className="users-header-right">
                <div className="users-search-wrap">
                  <Search size={14} className="users-search-icon" />
                  <input
                    type="text"
                    placeholder="Search by email..."
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    className="users-search"
                  />
                </div>
                <button className="users-refresh-btn" onClick={loadData} title="Refresh">
                  <RefreshCw size={14} />
                </button>
              </div>
            </div>

            <div className="users-table-wrap">
              <table className="users-table">
                <thead>
                  <tr className="users-thead-row">
                    {columns.map((col, i) => (
                      <th key={i}>
                        <div className="users-th-inner">
                          <span
                            className="users-th-icon"
                            style={{ color: col.color, background: `${col.color}18` }}
                          >
                            {col.icon}
                          </span>
                          <span className="users-th-label">{col.label}</span>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((u, i) => (
                    <tr key={u.id}>
                      <td>
                        <div className="users-user-cell">
                          <div className="users-avatar-wrap">
                            <div
                              className="users-avatar"
                              style={{ background: `linear-gradient(135deg, ${ROLE_COLORS[u.role]}, #8b5cf6)` }}
                            >
                              {(u.name || u.email).charAt(0).toUpperCase()}
                            </div>
                            <div className="users-avatar-ring" />
                          </div>
                          <div>
                            <p className="users-email">{u.name || u.email}</p>
                            {u.role === 'admin' && (
                              <span className="users-owner-tag">👑 Owner</span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td>
                        <span
                          className="users-role-badge"
                          style={{
                            background: `${ROLE_COLORS[u.role]}22`,
                            color: ROLE_COLORS[u.role],
                            border: `1px solid ${ROLE_COLORS[u.role]}44`
                          }}
                        >
                          {ROLE_LABELS[u.role]}
                        </span>
                      </td>
                      <td>
                        <div className="users-date">
                          <Calendar size={12} />
                          {new Date(u.created_at).toLocaleDateString()}
                        </div>
                      </td>
                      <td>
                        <div className="users-date">
                          <Clock size={12} />
                          {u.created_at ? new Date(u.created_at).toLocaleDateString() : 'N/A'}
                        </div>
                      </td>
                      <td>
                        <div className="users-status-cell">
                          <span className="users-status-dot active" />
                          <span className="users-status-text">Active</span>
                        </div>
                      </td>
                      {canManageUsers(myRole) && (
                        <td>
                          {u.role !== 'admin' ? (
                            <div className="users-role-actions">
                              {(['manager', 'employee'] as Role[]).map(role => (
                                <button
                                  key={role}
                                  className={`users-role-btn${u.role === role ? ' current' : ''}`}
                                  style={u.role === role ? {
                                    background: `${ROLE_COLORS[role]}22`,
                                    color: ROLE_COLORS[role],
                                    borderColor: `${ROLE_COLORS[role]}55`
                                  } : {}}
                                  onClick={() => handleRoleChange(u.user_id, role, u.email)}
                                  disabled={updating === u.user_id || u.role === role}
                                >
                                  {updating === u.user_id ? '...' : ROLE_LABELS[role]}
                                </button>
                              ))}
                            </div>
                          ) : (
                            <span className="users-owner-locked">🔒 Owner</span>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>

              {filtered.length === 0 && (
                <div className="users-empty">
                  <div className="users-empty-icon">
                    <UsersIcon size={32} color="#ec4899" />
                  </div>
                  <p>No users found</p>
                  <span>
                    {search ? 'Try a different search term' : 'Users will appear here after signup'}
                  </span>
                </div>
              )}
            </div>
          </div>

        </div>
      </main>

      {/* Toast */}
      {toast && (
        <div className={`users-toast users-toast-${toast.type}`}>
          {toast.type === 'success' ? <CheckCircle size={16} /> : <AlertCircle size={16} />}
          {toast.msg}
        </div>
      )}
    </div>
  )
}