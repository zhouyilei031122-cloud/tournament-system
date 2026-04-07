import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { hashPassword, generateUserToken } from '@/lib/user-auth'

export async function POST(request: NextRequest) {
  try {
    const prisma = await getDb()
    const { username, password, nickname } = await request.json()

    if (!username || !password || !nickname) {
      return NextResponse.json({ error: '请填写所有必填字段' }, { status: 400 })
    }

    if (username.length < 3 || username.length > 20) {
      return NextResponse.json({ error: '用户名长度需在3-20个字符之间' }, { status: 400 })
    }

    if (password.length < 6) {
      return NextResponse.json({ error: '密码长度不能少于6个字符' }, { status: 400 })
    }

    if (nickname.length < 1 || nickname.length > 30) {
      return NextResponse.json({ error: '昵称长度需在1-30个字符之间' }, { status: 400 })
    }

    // Check if username already exists
    const existing = await prisma.user.findUnique({
      where: { username },
    })

    if (existing) {
      return NextResponse.json({ error: '用户名已存在' }, { status: 409 })
    }

    const hashedPassword = hashPassword(password)

    const user = await prisma.user.create({
      data: {
        username,
        password: hashedPassword,
        nickname,
        role: 'viewer',
      },
    })

    // Auto-login after registration
    const token = generateUserToken(user.id, user.username, user.role)

    const response = NextResponse.json({
      success: true,
      user: {
        id: user.id,
        username: user.username,
        nickname: user.nickname,
        role: user.role,
      },
    })

    response.cookies.set('user_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60, // 7 days
      path: '/',
    })

    return response
  } catch (err) {
    console.error('注册失败:', err)
    const message = err instanceof Error ? err.message : '服务器错误'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
