import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  LogOut, User, Settings, Bell, Home, Users,
  Zap, DollarSign, CheckCircle, Clock,
  AlertCircle, BarChart2, ChevronRight, Activity, Globe
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import { getMyRole, Role, ROLE_LABELS, ROLE_COLORS } from '../lib/roles'
import { getActivityLogs, ActivityLog, timeAgo, ACTION_ICONS } from '../lib/activity'
import { getTenantIdentifier } from '../lib/tenantcontext' // Ensure this helper exists
import '../styles/Dashboard.css'

interface UserData {
  id: string
  name: string
  email: string
  avatar?: string
}

interface TenantData {
  id: string
  name: string
  subdomain: string
}

export default function Dashboard() {
  const navigate = useNavigate()
  const [user, setUser] = useState<UserData | null>(null)
  const [myRole, setMyRole] = useState<Role | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [showUserMenu, setShowUserMenu] = useState(false)
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([])
  
  // NEW: Multi-tenant states
  const [tenant, setTenant] = useState<TenantData | null>(null)
  const [tenantError, setTenantError] = useState<string | null>(null)

  useEffect(() => {
    const initDashboard = async () => {
      const { data } = await supabase.auth.getUser()
      
      if (data.user) {
        setUser({
          id: data.user.id,
          name: data.user.user_metadata?.name || 'User',
          email: data.user.email || '',
        })

        // 1. Detect Tenant from URL
        const slug = getTenantIdentifier()
        if (slug) {
          try {
            // 2. Fetch Tenant details from Neon (Replace URL with your actual API)
            const res = await fetch(`https://api.clicktake.tech/v1/tenants/${slug}`)
            if (!res.ok) throw new Error('Organization not found')
            const tenantInfo = await res.json()
            setTenant(tenantInfo)
            
            // 3. Fetch specific data for this tenant
            const [role, logs] = await Promise.all([
              getMyRole(),
              getActivityLogs(8, tenantInfo.id) // Pass tenant ID to filter logs
            ])
            setMyRole(role)
            setActivityLogs(logs)
          } catch (err) {
            setTenantError("This organization does not exist on ClickTake.")
          }
        }

      } else {
        navigate('/login')
      }
      setIsLoading(false)
    }

    initDashboard()

    const handleClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement
      if (!target.closest('.user-menu-wrapper')) setShowUserMenu(false)
    }
    document.addEventListener('click', handleClick)
    return () => document.removeEventListener('click', handleClick)
  }, [navigate])

  const handleLogout = async () => {
    await supabase.auth.signOut()
    navigate('/login')
  }

  if (isLoading) {
    return (
      <div className="dash-loading">
        <div className="dash-spinner"></div>
      </div>
    )
  }

  if (tenantError) {
    return (
      <div className="dash-loading" style={{ color: 'white', textAlign: 'center' }}>
        <AlertCircle size={48} color="#f43f5e" />
        <p style={{ marginTop: '1rem' }}>{tenantError}</p>
        <button onClick={() => navigate('/login')} className="dash-action-btn" style={{ width: 'auto', marginTop: '1rem' }}>Return to Login</button>
      </div>
    )
  }

  const stats = [
    { label: 'Total Users',      value: '2,543', icon: <Users size={24} />,       color: 'pink',   sub: '+12% this month' },
    { label: 'Total Workflows',  value: '128',   icon: <BarChart2 size={24} />,   color: 'purple', sub: '8 added today' },
    { label: 'Active Workflows', value: '94',    icon: <Zap size={24} />,         color: 'blue',   sub: '73% of total' },
    { label: 'Pending Actions',  value: '21',    icon: <AlertCircle size={24} />, color: 'rose',   sub: '5 urgent' },
    { label: 'Completed Tasks',  value: '1,340', icon: <CheckCircle size={24} />, color: 'green',  sub: '+34 today' },
    { label: 'Revenue',          value: '$45.2k',icon: <DollarSign size={24} />,  color: 'violet', sub: '+23.5% growth' },
  ]

  const workflows = [
    { name: 'User Onboarding',     status: 'active',    progress: 85,  steps: 6,  done: 5 },
    { name: 'Payroll Processing',  status: 'pending',   progress: 40,  steps: 8,  done: 3 },
    { name: 'Leave Approvals',     status: 'active',    progress: 60,  steps: 4,  done: 2 },
    { name: 'AI Scoring Pipeline', status: 'active',    progress: 95,  steps: 10, done: 9 },
    { name: 'Cert Generation',     status: 'pending',   progress: 20,  steps: 5,  done: 1 },
    { name: 'Report Aggregation',  status: 'completed', progress: 100, steps: 3,  done: 3 },
  ]

  const pendingActions = [
    { label: 'Leave Approvals',    count: 4, urgency: 'high' },
    { label: 'New Applications',   count: 7, urgency: 'medium' },
    { label: 'Onboarding Tasks',   count: 3, urgency: 'high' },
    { label: 'Payroll Processing', count: 2, urgency: 'low' },
    { label: 'Certs to Generate',  count: 5, urgency: 'medium' },
  ]

  const navItems = [
    { icon: <Home size={18} />,      label: 'Dashboard', path: '/dashboard', active: true },
    { icon: <Users size={18} />,     label: 'Users',     path: '/users' },
    { icon: <BarChart2 size={18} />, label: 'Workflows', path: '#' },
    { icon: <Clock size={18} />,     label: 'Pending',   path: '#' },
    { icon: <Settings size={18} />,  label: 'Settings',  path: '/settings' },
  ]

  return (
    <div className="dash-wrapper">

      {/* Background */}
      <div className="dash-bg">
        <div className="dash-blob dash-blob-1"></div>
        <div className="dash-blob dash-blob-2"></div>
        <div className="dash-blob dash-blob-3"></div>
        <div className="dash-grid"></div>
      </div>

      {/* Sidebar */}
      <aside className="dash-sidebar">
        <div className="dash-logo">
          <div className="dash-logo-img-wrap">
            <img
              src="/logo.png"
              alt="Logo"
              className="dash-logo-img"
              onError={(e) => { e.currentTarget.style.display = 'none' }}
            />
            <div className="dash-logo-glow"></div>
          </div>
          <div>
            <span className="dash-logo-name">ClickTake</span>
            <span className="dash-logo-sub">{tenant?.name || 'Admin Panel'}</span>
          </div>
        </div>

        {/* Nav */}
        <nav className="dash-nav">
          {navItems.map((item, i) => (
            <a
              key={i}
              href={item.path}
              onClick={(e) => {
                e.preventDefault()
                if (item.path !== '#') navigate(item.path)
              }}
              className={`dash-nav-item${item.active ? ' active' : ''}`}
            >
              {item.icon}
              <span>{item.label}</span>
              {item.active && <ChevronRight size={14} className="dash-nav-arrow" />}
            </a>
          ))}
        </nav>

        {/* Sidebar footer */}
        <div className="dash-sidebar-footer">
          <div className="dash-user-mini">
            <div className="dash-avatar-sm">
              {user?.name?.charAt(0).toUpperCase()}
            </div>
            <div>
              <p className="dash-mini-name">{user?.name}</p>
              <p className="dash-mini-email">{user?.email}</p>
            </div>
          </div>
          {myRole && (
            <div
              className="dash-role-badge"
              style={{
                background: `${ROLE_COLORS[myRole]}22`,
                color: ROLE_COLORS[myRole],
                border: `1px solid ${ROLE_COLORS[myRole]}44`,
              }}
            >
              {ROLE_LABELS[myRole]}
            </div>
          )}
        </div>
      </aside>

      {/* Main */}
      <main className="dash-main">

        {/* Top Bar */}
        <header className="dash-topbar">
          <div>
            <h1 className="dash-topbar-title">Welcome back, {user?.name?.split(' ')[0]} 👋</h1>
            <p className="dash-topbar-sub">Managing <strong>{tenant?.name || 'ClickTake Network'}</strong></p>
          </div>
          <div className="dash-topbar-right">
            {tenant && (
              <div className="dash-tenant-badge" style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: '#94a3b8', background: '#1e293b', padding: '4px 10px', borderRadius: '20px', border: '1px solid #334155' }}>
                <Globe size={14} />
                {tenant.subdomain}.clicktake.tech
              </div>
            )}
            <button className="dash-icon-btn">
              <Bell size={18} />
              <span className="dash-notif-dot"></span>
            </button>
            <div className="user-menu-wrapper">
              <button className="dash-profile-btn" onClick={() => setShowUserMenu(!showUserMenu)}>
                <div className="dash-avatar">{user?.name?.charAt(0).toUpperCase()}</div>
                <span className="dash-profile-name">{user?.name}</span>
              </button>
              {showUserMenu && (
                <div className="dash-dropdown">
                  <a href="#" className="dash-drop-item"><User size={15} />Profile</a>
                  <a
                    href="#"
                    className="dash-drop-item"
                    onClick={(e) => { e.preventDefault(); navigate('/settings') }}
                  >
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

          {/* Stats Grid */}
          <div className="dash-stats-grid">
            {stats.map((s, i) => (
              <div
                className={`dash-stat-card dash-stat-${s.color}`}
                key={i}
                style={{ animationDelay: `${i * 0.08}s` }}
              >
                <div className="dash-stat-icon">{s.icon}</div>
                <div className="dash-stat-info">
                  <p className="dash-stat-label">{s.label}</p>
                  <p className="dash-stat-value">{s.value}</p>
                  <p className="dash-stat-sub">{s.sub}</p>
                </div>
                <div className="dash-stat-bg-icon">{s.icon}</div>
              </div>
            ))}
          </div>

          {/* Middle Row */}
          <div className="dash-mid-row">

            {/* Workflows */}
            <div className="dash-card dash-workflows">
              <div className="dash-card-header">
                <h2>Workflows</h2>
                <a href="#" className="dash-view-all">View All →</a>
              </div>
              <div className="dash-workflow-list">
                {workflows.map((w, i) => (
                  <div className="dash-workflow-item" key={i}>
                    <div className="dash-wf-top">
                      <span className="dash-wf-name">{w.name}</span>
                      <span className={`dash-wf-badge dash-wf-${w.status}`}>{w.status}</span>
                    </div>
                    <div className="dash-wf-bar-wrap">
                      <div className="dash-wf-bar">
                        <div
                          className={`dash-wf-fill dash-wf-fill-${w.status}`}
                          style={{ width: `${w.progress}%` }}
                        ></div>
                      </div>
                      <span className="dash-wf-pct">{w.progress}%</span>
                    </div>
                    <p className="dash-wf-steps">{w.done}/{w.steps} steps done</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Pending Actions */}
            <div className="dash-card dash-pending">
              <div className="dash-card-header">
                <h2>Pending Actions</h2>
                <span className="dash-badge-count">
                  {pendingActions.reduce((a, b) => a + b.count, 0)}
                </span>
              </div>
              <div className="dash-pending-list">
                {pendingActions.map((p, i) => (
                  <div className="dash-pending-item" key={i}>
                    <div className="dash-pending-left">
                      <span className={`dash-urgency dash-urgency-${p.urgency}`}></span>
                      <span className="dash-pending-label">{p.label}</span>
                    </div>
                    <span className={`dash-pending-count dash-urgency-num-${p.urgency}`}>
                      {p.count}
                    </span>
                  </div>
                ))}
              </div>
              <button className="dash-action-btn">Review All Actions →</button>
            </div>
          </div>

          {/* Live Activity Feed */}
          <div className="dash-card">
            <div className="dash-card-header">
              <h2 style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Activity size={16} style={{ color: 'var(--theme-primary, #ec4899)' }} />
                Live Activity Feed
              </h2>
              <a href="#" className="dash-view-all">View All →</a>
            </div>

            {activityLogs.length === 0 ? (
              <div className="dash-activity-empty">
                <Activity size={32} />
                <p>No activity yet for {tenant?.name || 'this organization'}.</p>
              </div>
            ) : (
              <div className="activity-feed">
                {activityLogs.map((log, i) => (
                  <div
                    key={log.id}
                    className="activity-item"
                    style={{ animationDelay: `${i * 0.05}s` }}
                  >
                    <div className="activity-icon">
                      {ACTION_ICONS[log.action] || '📋'}
                    </div>
                    <div className="activity-body">
                      <div className="activity-top">
                        <span className="activity-email">{log.user_email}</span>
                        <span className="activity-section-tag">{log.section}</span>
                      </div>
                      <p className="activity-action">
                        <strong>{log.action}</strong>
                        {log.details && ` — ${log.details}`}
                      </p>
                    </div>
                    <span className="activity-time">{timeAgo(log.created_at)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>
      </main>
    </div>
  )
}