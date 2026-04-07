import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { isAuthenticated } from '@/lib/auth'

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ eventId: string; matchId: string }> }
) {
  try {
    const prisma = await getDb()
    const authed = await isAuthenticated()
    if (!authed) {
      return NextResponse.json({ error: '未授权' }, { status: 401 })
    }

    const { eventId, matchId } = await params
    const body = await request.json()
    const { scoreA, scoreB, status, notes } = body

    const existing = await prisma.match.findFirst({
      where: { id: matchId, eventId },
    })
    if (!existing) {
      return NextResponse.json({ error: '比赛不存在' }, { status: 404 })
    }

    // Build update data
    const updateData: Record<string, unknown> = {}
    if (scoreA !== undefined) updateData.scoreA = scoreA
    if (scoreB !== undefined) updateData.scoreB = scoreB
    if (status !== undefined) updateData.status = status
    if (notes !== undefined) updateData.notes = notes

    // Auto-complete: when both scores are provided, mark as completed
    const finalScoreA = scoreA ?? existing.scoreA
    const finalScoreB = scoreB ?? existing.scoreB
    if (finalScoreA !== null && finalScoreB !== null && !status) {
      updateData.status = 'completed'
    }
    const finalStatus = (updateData.status as string) ?? existing.status

    // Calculate winner
    if (finalStatus === 'completed' && finalScoreA !== null && finalScoreB !== null) {
      if (finalScoreA > finalScoreB) {
        updateData.winnerId = existing.playerAId
      } else if (finalScoreB > finalScoreA) {
        updateData.winnerId = existing.playerBId
      } else {
        updateData.winnerId = null // draw
      }
    }

    const match = await prisma.match.update({
      where: { id: matchId },
      data: updateData,
      include: {
        playerA: { select: { id: true, nickname: true, tier: true } },
        playerB: { select: { id: true, nickname: true, tier: true } },
        winner: { select: { id: true, nickname: true } },
      },
    })

    return NextResponse.json(match)
  } catch {
    return NextResponse.json({ error: '更新比赛失败' }, { status: 500 })
  }
}
