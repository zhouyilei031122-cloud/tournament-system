'use client'

import { useEffect, useState } from 'react'
import { useRouter, usePathname } from 'next/navigation'

interface UserInfo {
  userId: string
  username: string
  nickname: string
  role: string
}

/**
 * Hook: checks if the user is logged in.
 * If not, redirects to /login.
 * Returns { user, loading, logout }.
 */
export function useAuth() {
  const router = useRouter()
  const pathname = usePathname()
  const [user, setUser] = useState<UserInfo | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/user/me')
      .then((res) => {
        if (!res.ok) throw new Error('not authed')
        return res.json()
      })
      .then((data) => {
        setUser(data.user || data)
        setLoading(false)
      })
      .catch(() => {
        setLoading(false)
        router.replace(`/login?redirect=${encodeURIComponent(pathname)}`)
      })
  }, [router, pathname])

  async function logout() {
    await fetch('/api/user/logout', { method: 'POST' })
    router.replace('/login')
  }

  return { user, loading, logout }
}
