import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { isAuthenticated } from '@/lib/auth'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ eventId: string }> }
) {
  try {
    const authed = await isAuthenticated()
    if (!authed) {
      return NextResponse.json({ error: '未授权' }, { status: 401 })
    }

    const { eventId } = await params
    const body = await request.json()
    const { players } = body

    if (!Array.isArray(players) || players.length === 0) {
      return NextResponse.json({ error: '请提供有效的选手数据数组' }, { status: 400 })
    }

    // Verify event exists
    const event = await prisma.event.findUnique({ where: { id: eventId } })
    if (!event) {
      return NextResponse.json({ error: '赛事不存在' }, { status: 404 })
    }

    // Validate each player
    const errors: string[] = []
    const validPlayers: { nickname: string; gameId: string; tier: number; notes?: string }[] = []

    for (let i = 0; i < players.length; i++) {
      const p = players[i]
      const row = i + 1

      if (!p.nickname || String(p.nickname).trim() === '') {
        errors.push(`第 ${row} 行：缺少昵称`)
        continue
      }
      if (!p.gameId || String(p.gameId).trim() === '') {
        errors.push(`第 ${row} 行：缺少游戏ID`)
        continue
      }

      const tier = parseInt(String(p.tier), 10)
      if (isNaN(tier) || tier < 1 || tier > 4) {
        errors.push(`第 ${row} 行（${p.nickname}）：档位必须为 1-4`)
        continue
      }

      validPlayers.push({
        nickname: String(p.nickname).trim(),
        gameId: String(p.gameId).trim(),
        tier,
        notes: p.notes ? String(p.notes).trim() : undefined,
      })
    }

    if (validPlayers.length === 0) {
      return NextResponse.json(
        { error: '没有有效的选手数据', details: errors },
        { status: 400 }
      )
    }

    // Batch create players
    const created = await prisma.$transaction(
      validPlayers.map((p) =>
        prisma.player.create({
          data: {
            eventId,
            nickname: p.nickname,
            gameId: p.gameId,
            tier: p.tier,
            notes: p.notes || null,
          },
        })
      )
    )

    return NextResponse.json(
      {
        success: true,
        imported: created.length,
        errors: errors.length > 0 ? errors : undefined,
        players: created,
      },
      { status: 201 }
    )
  } catch (err) {
    console.error('批量导入失败:', err)
    return NextResponse.json({ error: '批量导入失败' }, { status: 500 })
  }
}
