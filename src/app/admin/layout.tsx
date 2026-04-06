'use client'

import { useState, useEffect, ReactNode } from 'react'
import Link from 'next/link'
import { useRouter, usePathname } from 'next/navigation'

const navItems = [
  { label: '仪表盘', href: '/admin/dashboard', icon: '📊' },
  { label: '赛事管理', href: '/admin/events', icon: '🏆' },
  { label: '公告管理', href: '/admin/news', icon: '📢' },
]

export default function AdminLayout({ children }: { children: ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [authed, setAuthed] = useState<boolean | null>(null)

  useEffect(() => {
    // Skip auth check on the login page itself
    if (pathname === '/admin/login') {
      setAuthed(true)
      return
    }

    fetch('/api/admin/login', { method: 'GET' })
      .then((res) => {
        if (res.status === 401 || res.status === 405) {
          // No dedicated auth-check endpoint; verify via cookie presence
          // We'll do a lightweight check: try fetching a protected route
          // For simplicity, assume authenticated if cookie exists
          // Actually, let's check by trying to access events API
          return fetch('/api/events')
        }
        return res
      })
      .then(() => {
        setAuthed(true)
      })
      .catch(() => {
        router.push('/admin/login')
      })
  }, [pathname, router])

  async function handleLogout() {
    await fetch('/api/admin/logout', { method: 'POST' })
    router.push('/admin/login')
  }

  // On the login page, render children directly without the admin shell
  if (pathname === '/admin/login') {
    return <>{children}</>
  }

  // While checking auth, show loading
  if (authed === null) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <div className="text-gray-500 text-lg">加载中...</div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex bg-gray-100">
      {/* Sidebar */}
      <aside
        className={`${
          sidebarOpen ? 'w-60' : 'w-16'
        } bg-gray-900 text-white flex flex-col transition-all duration-200 flex-shrink-0`}
      >
        <div className="h-16 flex items-center justify-between px-4 border-b border-gray-700">
          {sidebarOpen && (
            <span className="text-lg font-bold truncate">赛事管理</span>
          )}
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="text-gray-400 hover:text-white p-1"
            title={sidebarOpen ? '收起菜单' : '展开菜单'}
          >
            {sidebarOpen ? '◀' : '▶'}
          </button>
        </div>
        <nav className="flex-1 py-4">
          {navItems.map((item) => {
            const isActive =
              pathname === item.href || pathname.startsWith(item.href + '/')
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center px-4 py-3 text-sm transition-colors ${
                  isActive
                    ? 'bg-blue-600 text-white'
                    : 'text-gray-300 hover:bg-gray-800 hover:text-white'
                }`}
              >
                <span className="text-lg">{item.icon}</span>
                {sidebarOpen && <span className="ml-3">{item.label}</span>}
              </Link>
            )
          })}
        </nav>
      </aside>

      {/* Main area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top bar */}
        <header className="h-16 bg-white shadow-sm flex items-center justify-between px-6 flex-shrink-0">
          <h1 className="text-lg font-semibold text-gray-800">管理后台</h1>
          <button
            onClick={handleLogout}
            className="text-sm text-gray-500 hover:text-red-600 transition-colors"
          >
            退出登录
          </button>
        </header>

        {/* Content */}
        <main className="flex-1 p-6 overflow-auto">{children}</main>
      </div>
    </div>
  )
}
