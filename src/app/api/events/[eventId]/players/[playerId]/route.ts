import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { isAuthenticated } from '@/lib/auth'

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ eventId: string; playerId: string }> }
) {
  try {
    const prisma = await getDb()
    const authed = await isAuthenticated()
    if (!authed) {
      return NextResponse.json({ error: '未授权' }, { status: 401 })
    }

    const { eventId, playerId } = await params
    const body = await request.json()

    const existing = await prisma.player.findFirst({
      where: { id: playerId, eventId },
    })
    if (!existing) {
      return NextResponse.json({ error: '选手不存在' }, { status: 404 })
    }

    const { nickname, gameId, tier, avatar, notes } = body

    const player = await prisma.player.update({
      where: { id: playerId },
      data: {
        ...(nickname !== undefined && { nickname }),
        ...(gameId !== undefined && { gameId }),
        ...(tier !== undefined && { tier: parseInt(String(tier), 10) }),
        ...(avatar !== undefined && { avatar }),
        ...(notes !== undefined && { notes }),
      },
    })

    return NextResponse.json(player)
  } catch {
    return NextResponse.json({ error: '更新选手失败' }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ eventId: string; playerId: string }> }
) {
  try {
    const prisma = await getDb()
    const authed = await isAuthenticated()
    if (!authed) {
      return NextResponse.json({ error: '未授权' }, { status: 401 })
    }

    const { eventId, playerId } = await params

    const existing = await prisma.player.findFirst({
      where: { id: playerId, eventId },
    })
    if (!existing) {
      return NextResponse.json({ error: '选手不存在' }, { status: 404 })
    }

    // Delete related matches first (where player is A or B)
    await prisma.match.deleteMany({
      where: {
        eventId,
        OR: [
          { playerAId: playerId },
          { playerBId: playerId },
        ],
      },
    })

    await prisma.player.delete({ where: { id: playerId } })

    return NextResponse.json({ success: true })
  } catch {
    return NextResponse.json({ error: '删除选手失败' }, { status: 500 })
  }
}
