/* الهيكل العام: شريط علوي + روابط + شارة الدور + تبديل المظهر + انتقالات المسارات */
import { useEffect } from 'react'
import { Link, Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { RoleProvider, useRole } from '@/hooks/useRole'
import { useTheme } from '@/hooks/useTheme'
import { useChannelSync } from '@/hooks/useChannelSync'
import { initAudioUnlock } from '@/utils/sound'
import { prefersReducedMotion } from '@/utils/fx'
import { legacyBase } from '@/utils/legacy'
import { STRINGS } from '@/utils/strings'
import { BrandLogo, Icon } from '@/utils/icons'
import { ToastProvider } from '@/components/ui/Toast'
import { ChannelPage } from '@/pages/ChannelPage'
import { AnalystDashboard } from '@/pages/AnalystDashboard'
import { AdminDashboard } from '@/pages/AdminDashboard'

function Shell() {
  const { role, isAdmin, roleParam } = useRole()
  const { theme, toggle } = useTheme()
  const location = useLocation()
  const reduced = prefersReducedMotion()
  useChannelSync()

  useEffect(() => {
    initAudioUnlock()
  }, [])

  return (
    <>
      <nav className="rtop" aria-label="التنقل الرئيسي">
        <Link to={`/${roleParam}`} className="flex items-center gap-10" style={{ textDecoration: 'none' }}>
          <BrandLogo size={34} />
          <span className="brand-name" style={{ fontSize: 19, letterSpacing: '.12em' }}>
            AYZR
          </span>
        </Link>
        <div className="rt-links">
          <NavLink to={`/${roleParam}`} end className={({ isActive }) => `rt-link ${isActive ? 'active' : ''}`} data-testid="nav-channel">
            <Icon name="msg" size={16} /> <span className="rt-label">القناة</span>
          </NavLink>
          <NavLink to={`/analyst${roleParam}`} className={({ isActive }) => `rt-link ${isActive ? 'active' : ''}`} data-testid="nav-analyst">
            <Icon name="trend" size={16} /> <span className="rt-label">لوحة المحلل</span>
          </NavLink>
          <NavLink to={`/admin${roleParam}`} className={({ isActive }) => `rt-link ${isActive ? 'active' : ''}`} data-testid="nav-admin">
            <Icon name="shield" size={16} /> <span className="rt-label">لوحة الإدارة</span>
          </NavLink>
        </div>
        <div className="rt-spacer" />
        {role !== 'user' && (
          <span className={`role-badge-chip ${isAdmin ? 'admin' : ''}`} data-testid="role-badge">
            <Icon name={isAdmin ? 'shield' : 'trend'} size={13} /> {STRINGS.roleBadge[role]}
          </span>
        )}
        <a className="rt-link" href={`${legacyBase()}index.html`} title="فتح التطبيق الثابت الكامل" target="_blank" rel="noreferrer">
          <Icon name="layers" size={16} /> <span className="rt-label">التطبيق الثابت</span>
        </a>
        <button className="icon-btn" onClick={toggle} aria-label="تبديل المظهر" data-testid="theme-btn">
          <Icon name={theme === 'light' ? 'moon' : 'sun'} size={19} />
        </button>
      </nav>

      <AnimatePresence mode="wait">
        <motion.div
          key={location.pathname}
          initial={reduced ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduced ? undefined : { opacity: 0, y: -6 }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        >
          <Routes location={location}>
            <Route path="/" element={<ChannelPage />} />
            <Route path="/analyst" element={<AnalystDashboard />} />
            <Route path="/admin" element={<AdminDashboard />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </motion.div>
      </AnimatePresence>
    </>
  )
}

export default function App() {
  return (
    <RoleProvider>
      <ToastProvider>
        <Shell />
      </ToastProvider>
    </RoleProvider>
  )
}
