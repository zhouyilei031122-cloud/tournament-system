import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { isAuthenticated } from '@/lib/auth'

export async function GET(request: NextRequest) {
  try {
    const prisma = await getDb()
    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status')

    const where = status ? { status } : {}

    const events = await prisma.event.findMany({
      where,
      include: {
        config: true,
        _count: {
          select: { players: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    })

    return NextResponse.json(events)
  } catch {
    return NextResponse.json({ error: '获取赛事列表失败' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const prisma = await getDb()
    const authed = await isAuthenticated()
    if (!authed) {
      return NextResponse.json({ error: '未授权' }, { status: 401 })
    }

    const body = await request.json()
    const { name, type, coverImage, description, playerCount, swissRounds, category, parentEventId, secondParentEventId } = body

    if (!name || !type || !playerCount) {
      return NextResponse.json({ error: '缺少必要字段' }, { status: 400 })
    }

    const event = await prisma.event.create({
      data: {
        name,
        type,
        coverImage: coverImage || null,
        description: description || null,
        playerCount,
        swissRounds: swissRounds || 8,
        category: category || 'swiss',
        parentEventId: parentEventId || null,
        secondParentEventId: secondParentEventId || null,
        status: 'not_started',
        config: {
          create: {
            winPoints: body.winPoints ?? 3,
            drawPoints: body.drawPoints ?? 1,
            lossPoints: body.lossPoints ?? 0,
            tiebreakerOrder: body.tiebreakerOrder ?? 'gd,gf,h2h,ga',
            directQualifyCount: body.directQualifyCount ?? 8,
            playoffCount: body.playoffCount ?? 16,
            playoffFormat: body.playoffFormat ?? 'two_leg',
            knockoutFormat: body.knockoutFormat ?? 'single',
            allowSameTierMatch: body.allowSameTierMatch ?? true,
          },
        },
      },
      include: {
        config: true,
      },
    })

    return NextResponse.json(event, { status: 201 })
  } catch (err) {
    console.error('创建赛事失败:', err)
    const message = err instanceof Error ? err.message : '创建赛事失败'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
