import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ eventId: string }> }
) {
  try {
    const prisma = await getDb()
    const { eventId } = await params
    const { searchParams } = new URL(request.url)
    const phase = searchParams.get('phase')
    const round = searchParams.get('round')

    const where: Record<string, unknown> = { eventId }
    if (phase) {
      where.phase = phase
    }
    if (round) {
      where.round = parseInt(round, 10)
    }

    const matches = await prisma.match.findMany({
      where,
      include: {
        playerA: { select: { id: true, nickname: true, tier: true, avatar: true } },
        playerB: { select: { id: true, nickname: true, tier: true, avatar: true } },
        winner: { select: { id: true, nickname: true } },
      },
      orderBy: [{ round: 'asc' }, { matchOrder: 'asc' }],
    })

    return NextResponse.json(matches)
  } catch {
    return NextResponse.json({ error: '获取比赛列表失败' }, { status: 500 })
  }
}
