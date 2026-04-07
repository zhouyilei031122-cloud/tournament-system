import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { isAuthenticated } from '@/lib/auth'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ eventId: string }> }
) {
  try {
    const prisma = await getDb()
    const { eventId } = await params

    const event = await prisma.event.findUnique({
      where: { id: eventId },
      include: {
        config: true,
        _count: {
          select: { players: true, matches: true },
        },
      },
    })

    if (!event) {
      return NextResponse.json({ error: '赛事不存在' }, { status: 404 })
    }

    return NextResponse.json(event)
  } catch {
    return NextResponse.json({ error: '获取赛事详情失败' }, { status: 500 })
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ eventId: string }> }
) {
  try {
    const prisma = await getDb()
    const authed = await isAuthenticated()
    if (!authed) {
      return NextResponse.json({ error: '未授权' }, { status: 401 })
    }

    const { eventId } = await params
    const body = await request.json()

    const existing = await prisma.event.findUnique({ where: { id: eventId } })
    if (!existing) {
      return NextResponse.json({ error: '赛事不存在' }, { status: 404 })
    }

    const { name, type, coverImage, description, playerCount, swissRounds, status, currentPhase, category, parentEventId, secondParentEventId } = body

    const event = await prisma.event.update({
      where: { id: eventId },
      data: {
        ...(name !== undefined && { name }),
        ...(type !== undefined && { type }),
        ...(coverImage !== undefined && { coverImage }),
        ...(description !== undefined && { description }),
        ...(playerCount !== undefined && { playerCount }),
        ...(swissRounds !== undefined && { swissRounds }),
        ...(status !== undefined && { status }),
        ...(currentPhase !== undefined && { currentPhase }),
        ...(category !== undefined && { category }),
        ...(parentEventId !== undefined && { parentEventId }),
        ...(secondParentEventId !== undefined && { secondParentEventId }),
      },
      include: {
        config: true,
      },
    })

    // Update config if config fields are provided
    if (body.config && event.config) {
      await prisma.eventConfig.update({
        where: { id: event.config.id },
        data: body.config,
      })
    }

    return NextResponse.json(event)
  } catch {
    return NextResponse.json({ error: '更新赛事失败' }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ eventId: string }> }
) {
  try {
    const prisma = await getDb()
    const authed = await isAuthenticated()
    if (!authed) {
      return NextResponse.json({ error: '未授权' }, { status: 401 })
    }

    const { eventId } = await params

    const existing = await prisma.event.findUnique({ where: { id: eventId } })
    if (!existing) {
      return NextResponse.json({ error: '赛事不存在' }, { status: 404 })
    }

    await prisma.event.delete({ where: { id: eventId } })

    return NextResponse.json({ success: true })
  } catch {
    return NextResponse.json({ error: '删除赛事失败' }, { status: 500 })
  }
}
