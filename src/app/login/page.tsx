'use client'

import { useState, FormEvent } from 'react'
import { useRouter } from 'next/navigation'

type Tab = 'login' | 'register'

export default function LoginPage() {
  const router = useRouter()
  const [activeTab, setActiveTab] = useState<Tab>('login')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  // Login form state
  const [loginUsername, setLoginUsername] = useState('')
  const [loginPassword, setLoginPassword] = useState('')

  // Register form state
  const [regUsername, setRegUsername] = useState('')
  const [regNickname, setRegNickname] = useState('')
  const [regPassword, setRegPassword] = useState('')
  const [regConfirm, setRegConfirm] = useState('')

  function switchTab(tab: Tab) {
    setActiveTab(tab)
    setError('')
    setSuccess('')
  }

  async function handleLogin(e: FormEvent) {
    e.preventDefault()
    setError('')
    setSuccess('')
    setLoading(true)

    try {
      const res = await fetch('/api/user/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: loginUsername, password: loginPassword }),
      })

      const data = await res.json()

      if (!res.ok) {
        setError(data.error || '登录失败')
        return
      }

      setSuccess('登录成功，正在跳转...')
      setTimeout(() => router.push('/'), 800)
    } catch {
      setError('网络错误，请重试')
    } finally {
      setLoading(false)
    }
  }

  async function handleRegister(e: FormEvent) {
    e.preventDefault()
    setError('')
    setSuccess('')

    if (regPassword !== regConfirm) {
      setError('两次输入的密码不一致')
      return
    }

    setLoading(true)

    try {
      const res = await fetch('/api/user/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: regUsername,
          password: regPassword,
          nickname: regNickname,
        }),
      })

      const data = await res.json()

      if (!res.ok) {
        setError(data.error || '注册失败')
        return
      }

      setSuccess('注册成功，正在跳转...')
      setTimeout(() => router.push('/'), 800)
    } catch {
      setError('网络错误，请重试')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12 relative overflow-hidden"
      style={{ background: '#F8FAFC' }}
    >
      {/* Football hexagon pattern background */}
      <div className="absolute inset-0 opacity-[0.03] pointer-events-none"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='56' height='100' viewBox='0 0 56 100'%3E%3Cpath d='M28 66L0 50L0 16L28 0L56 16L56 50L28 66ZM28 100L0 84L0 50L28 34L56 50L56 84L28 100Z' fill='none' stroke='%232563EB' stroke-width='1'/%3E%3C/svg%3E")`,
          backgroundSize: '56px 100px',
        }}
      />

      <div className="w-full max-w-md relative z-10">
        {/* Branding */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl mb-4"
            style={{ background: 'linear-gradient(135deg, #2563EB 0%, #7C3AED 100%)' }}
          >
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <circle cx="12" cy="12" r="10" stroke="white" strokeWidth="1.5"/>
              <path d="M12 2C12 2 14.5 6 14.5 12C14.5 18 12 22 12 22" stroke="white" strokeWidth="1.5"/>
              <path d="M12 2C12 2 9.5 6 9.5 12C9.5 18 12 22 12 22" stroke="white" strokeWidth="1.5"/>
              <path d="M2 12H22" stroke="white" strokeWidth="1.5"/>
              <path d="M3.5 7H20.5" stroke="white" strokeWidth="1"/>
              <path d="M3.5 17H20.5" stroke="white" strokeWidth="1"/>
            </svg>
          </div>
          <h1 className="text-2xl font-bold" style={{ color: '#0F172A' }}>
            eFootball 赛事中心
          </h1>
          <p className="text-sm mt-1" style={{ color: '#64748B' }}>
            专业足球电竞赛事平台
          </p>
        </div>

        {/* Card */}
        <div className="bg-white rounded-2xl shadow-lg border overflow-hidden"
          style={{ borderColor: '#E2E8F0' }}
        >
          {/* Tabs */}
          <div className="flex border-b" style={{ borderColor: '#E2E8F0' }}>
            <button
              onClick={() => switchTab('login')}
              className="flex-1 py-3.5 text-sm font-semibold transition-all duration-200 relative"
              style={{
                color: activeTab === 'login' ? '#2563EB' : '#64748B',
                background: activeTab === 'login' ? '#EFF6FF' : 'transparent',
              }}
            >
              登录
              {activeTab === 'login' && (
                <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-12 h-0.5 rounded-full"
                  style={{ background: '#2563EB' }}
                />
              )}
            </button>
            <button
              onClick={() => switchTab('register')}
              className="flex-1 py-3.5 text-sm font-semibold transition-all duration-200 relative"
              style={{
                color: activeTab === 'register' ? '#2563EB' : '#64748B',
                background: activeTab === 'register' ? '#EFF6FF' : 'transparent',
              }}
            >
              注册
              {activeTab === 'register' && (
                <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-12 h-0.5 rounded-full"
                  style={{ background: '#2563EB' }}
                />
              )}
            </button>
          </div>

          {/* Form body */}
          <div className="p-6">
            {/* Error message */}
            {error && (
              <div className="mb-4 px-4 py-3 rounded-lg text-sm font-medium"
                style={{ background: '#FEF2F2', color: '#DC2626', border: '1px solid #FECACA' }}
              >
                {error}
              </div>
            )}

            {/* Success message */}
            {success && (
              <div className="mb-4 px-4 py-3 rounded-lg text-sm font-medium"
                style={{ background: '#F0FDF4', color: '#16A34A', border: '1px solid #BBF7D0' }}
              >
                {success}
              </div>
            )}

            {/* Login form */}
            {activeTab === 'login' && (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-1.5" style={{ color: '#374151' }}>
                    用户名
                  </label>
                  <input
                    type="text"
                    value={loginUsername}
                    onChange={(e) => setLoginUsername(e.target.value)}
                    placeholder="请输入用户名"
                    required
                    className="w-full px-4 py-2.5 rounded-lg text-sm transition-all duration-200 outline-none"
                    style={{
                      border: '1px solid #D1D5DB',
                      background: '#F9FAFB',
                      color: '#0F172A',
                    }}
                    onFocus={(e) => {
                      e.target.style.borderColor = '#2563EB'
                      e.target.style.boxShadow = '0 0 0 3px rgba(37, 99, 235, 0.1)'
                      e.target.style.background = '#FFFFFF'
                    }}
                    onBlur={(e) => {
                      e.target.style.borderColor = '#D1D5DB'
                      e.target.style.boxShadow = 'none'
                      e.target.style.background = '#F9FAFB'
                    }}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1.5" style={{ color: '#374151' }}>
                    密码
                  </label>
                  <input
                    type="password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="请输入密码"
                    required
                    className="w-full px-4 py-2.5 rounded-lg text-sm transition-all duration-200 outline-none"
                    style={{
                      border: '1px solid #D1D5DB',
                      background: '#F9FAFB',
                      color: '#0F172A',
                    }}
                    onFocus={(e) => {
                      e.target.style.borderColor = '#2563EB'
                      e.target.style.boxShadow = '0 0 0 3px rgba(37, 99, 235, 0.1)'
                      e.target.style.background = '#FFFFFF'
                    }}
                    onBlur={(e) => {
                      e.target.style.borderColor = '#D1D5DB'
                      e.target.style.boxShadow = 'none'
                      e.target.style.background = '#F9FAFB'
                    }}
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 rounded-lg text-sm font-semibold text-white transition-all duration-200 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  style={{
                    background: loading ? '#93C5FD' : '#2563EB',
                  }}
                  onMouseEnter={(e) => { if (!loading) (e.target as HTMLButtonElement).style.background = '#1D4ED8' }}
                  onMouseLeave={(e) => { if (!loading) (e.target as HTMLButtonElement).style.background = '#2563EB' }}
                >
                  {loading ? '登录中...' : '登录'}
                </button>
              </form>
            )}

            {/* Register form */}
            {activeTab === 'register' && (
              <form onSubmit={handleRegister} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-1.5" style={{ color: '#374151' }}>
                    用户名
                  </label>
                  <input
                    type="text"
                    value={regUsername}
                    onChange={(e) => setRegUsername(e.target.value)}
                    placeholder="3-20个字符"
                    required
                    minLength={3}
                    maxLength={20}
                    className="w-full px-4 py-2.5 rounded-lg text-sm transition-all duration-200 outline-none"
                    style={{
                      border: '1px solid #D1D5DB',
                      background: '#F9FAFB',
                      color: '#0F172A',
                    }}
                    onFocus={(e) => {
                      e.target.style.borderColor = '#2563EB'
                      e.target.style.boxShadow = '0 0 0 3px rgba(37, 99, 235, 0.1)'
                      e.target.style.background = '#FFFFFF'
                    }}
                    onBlur={(e) => {
                      e.target.style.borderColor = '#D1D5DB'
                      e.target.style.boxShadow = 'none'
                      e.target.style.background = '#F9FAFB'
                    }}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1.5" style={{ color: '#374151' }}>
                    昵称
                  </label>
                  <input
                    type="text"
                    value={regNickname}
                    onChange={(e) => setRegNickname(e.target.value)}
                    placeholder="显示名称，1-30个字符"
                    required
                    maxLength={30}
                    className="w-full px-4 py-2.5 rounded-lg text-sm transition-all duration-200 outline-none"
                    style={{
                      border: '1px solid #D1D5DB',
                      background: '#F9FAFB',
                      color: '#0F172A',
                    }}
                    onFocus={(e) => {
                      e.target.style.borderColor = '#2563EB'
                      e.target.style.boxShadow = '0 0 0 3px rgba(37, 99, 235, 0.1)'
                      e.target.style.background = '#FFFFFF'
                    }}
                    onBlur={(e) => {
                      e.target.style.borderColor = '#D1D5DB'
                      e.target.style.boxShadow = 'none'
                      e.target.style.background = '#F9FAFB'
                    }}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1.5" style={{ color: '#374151' }}>
                    密码
                  </label>
                  <input
                    type="password"
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="至少6个字符"
                    required
                    minLength={6}
                    className="w-full px-4 py-2.5 rounded-lg text-sm transition-all duration-200 outline-none"
                    style={{
                      border: '1px solid #D1D5DB',
                      background: '#F9FAFB',
                      color: '#0F172A',
                    }}
                    onFocus={(e) => {
                      e.target.style.borderColor = '#2563EB'
                      e.target.style.boxShadow = '0 0 0 3px rgba(37, 99, 235, 0.1)'
                      e.target.style.background = '#FFFFFF'
                    }}
                    onBlur={(e) => {
                      e.target.style.borderColor = '#D1D5DB'
                      e.target.style.boxShadow = 'none'
                      e.target.style.background = '#F9FAFB'
                    }}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1.5" style={{ color: '#374151' }}>
                    确认密码
                  </label>
                  <input
                    type="password"
                    value={regConfirm}
                    onChange={(e) => setRegConfirm(e.target.value)}
                    placeholder="再次输入密码"
                    required
                    minLength={6}
                    className="w-full px-4 py-2.5 rounded-lg text-sm transition-all duration-200 outline-none"
                    style={{
                      border: '1px solid #D1D5DB',
                      background: '#F9FAFB',
                      color: '#0F172A',
                    }}
                    onFocus={(e) => {
                      e.target.style.borderColor = '#2563EB'
                      e.target.style.boxShadow = '0 0 0 3px rgba(37, 99, 235, 0.1)'
                      e.target.style.background = '#FFFFFF'
                    }}
                    onBlur={(e) => {
                      e.target.style.borderColor = '#D1D5DB'
                      e.target.style.boxShadow = 'none'
                      e.target.style.background = '#F9FAFB'
                    }}
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 rounded-lg text-sm font-semibold text-white transition-all duration-200 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  style={{
                    background: loading ? '#93C5FD' : '#2563EB',
                  }}
                  onMouseEnter={(e) => { if (!loading) (e.target as HTMLButtonElement).style.background = '#1D4ED8' }}
                  onMouseLeave={(e) => { if (!loading) (e.target as HTMLButtonElement).style.background = '#2563EB' }}
                >
                  {loading ? '注册中...' : '注册'}
                </button>
              </form>
            )}
          </div>
        </div>

        {/* Footer */}
        <p className="text-center text-xs mt-6" style={{ color: '#94A3B8' }}>
          eFootball Tournament System &copy; 2026
        </p>
      </div>
    </div>
  )
}
