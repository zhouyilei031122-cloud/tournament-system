import { NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { getCurrentUser } from '@/lib/user-auth'

export async function GET() {
  try {
    const prisma = await getDb()
    const currentUser = await getCurrentUser()

    if (!currentUser) {
      return NextResponse.json({ error: '未登录' }, { status: 401 })
    }

    const user = await prisma.user.findUnique({
      where: { id: currentUser.userId },
      select: {
        id: true,
        username: true,
        nickname: true,
        role: true,
        playerId: true,
        createdAt: true,
      },
    })

    if (!user) {
      return NextResponse.json({ error: '用户不存在' }, { status: 404 })
    }

    return NextResponse.json({ success: true, user })
  } catch {
    return NextResponse.json({ error: '服务器错误' }, { status: 500 })
  }
}
