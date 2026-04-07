import jwt from 'jsonwebtoken'
import bcrypt from 'bcryptjs'
import { cookies } from 'next/headers'

const JWT_SECRET = process.env.JWT_SECRET || 'tournament-system-secret-key-2026'

export function hashPassword(password: string): string {
  return bcrypt.hashSync(password, 10)
}

export function verifyUserPassword(password: string, hash: string): boolean {
  return bcrypt.compareSync(password, hash)
}

export function generateUserToken(userId: string, username: string, role: string): string {
  return jwt.sign({ userId, username, role, type: 'user' }, JWT_SECRET, { expiresIn: '7d' })
}

export function verifyUserToken(token: string): { userId: string; username: string; role: string } | null {
  try {
    const payload = jwt.verify(token, JWT_SECRET) as { userId: string; username: string; role: string; type: string }
    if (payload.type !== 'user') return null
    return { userId: payload.userId, username: payload.username, role: payload.role }
  } catch {
    return null
  }
}

export async function getCurrentUser(): Promise<{ userId: string; username: string; role: string } | null> {
  const cookieStore = await cookies()
  const token = cookieStore.get('user_token')?.value
  if (!token) return null
  return verifyUserToken(token)
}

export async function isUserLoggedIn(): Promise<boolean> {
  const user = await getCurrentUser()
  return user !== null
}
