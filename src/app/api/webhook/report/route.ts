import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { parseMatchResult, fuzzyMatchPlayer } from '@/lib/parse-score'

/**
 * Webhook endpoint for chat bots to submit match results.
 * 
 * Any bot (QQ, WeChat, Discord, Telegram, Feishu, etc.) can POST to this endpoint.
 * 
 * POST /api/webhook/report
 * Headers:
 *   X-Bot-Token: <event's bot token for auth> (optional, see below)
 * Body:
 *   {
 *     "eventId": "uuid-of-the-event",
 *     "text": "张三 3:1 李四",
 *     "source": "qq",           // optional: "qq" | "wechat" | "discord" | "telegram" | "feishu"
 *     "submittedBy": "user123"  // optional: who sent the message
 *   }
 * 
 * Response:
 *   {
 *     "success": true,
 *     "parsed": { "playerA": "张三", "playerB": "李四", "scoreA": 3, "scoreB": 1 },
 *     "matchedPlayerA": { "id": "...", "nickname": "张三" },
 *     "matchedPlayerB": { "id": "...", "nickname": "李四" },
 *     "matchedMatch": { "id": "...", "round": 1 },
 *     "submissionId": "uuid",
 *     "message": "报分已提交，等待管理员审核"
 *   }
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { eventId, text, source, submittedBy } = body

    if (!eventId || !text) {
      return NextResponse.json(
        { success: false, error: '缺少 eventId 或 text 参数' },
        { status: 400 }
      )
    }

    // Verify event exists
    const event = await prisma.event.findUnique({ where: { id: eventId } })
    if (!event) {
      return NextResponse.json(
        { success: false, error: '赛事不存在' },
        { status: 404 }
      )
    }

    // Parse the natural language text
    const parsed = parseMatchResult(text)
    if (!parsed) {
      // Still save as submission for manual review, but mark as low confidence
      const submission = await prisma.matchSubmission.create({
        data: {
          eventId,
          rawText: text,
          status: 'pending',
          source: source || 'webhook',
          submittedBy: submittedBy || null,
        },
      })

      return NextResponse.json({
        success: true,
        parsed: null,
        message: '无法自动识别比分格式，已提交人工审核',
        submissionId: submission.id,
        hint: '支持的格式: "张三 3:1 李四" / "张三 3-1 李四" / "张三 3比1 李四"',
      })
    }

    // Try to match player names to actual players
    const players = await prisma.player.findMany({
      where: { eventId },
      select: { id: true, nickname: true, gameId: true },
    })

    const matchA = fuzzyMatchPlayer(parsed.playerA, players)
    const matchB = fuzzyMatchPlayer(parsed.playerB, players)

    // Try to find the corresponding Match record
    let matchedMatch: { id: string; round: number; phase: string } | null = null
    if (matchA && matchB) {
      const found = await prisma.match.findFirst({
        where: {
          eventId,
          status: { in: ['pending', 'in_progress'] },
          OR: [
            { playerAId: matchA.id, playerBId: matchB.id },
            { playerAId: matchB.id, playerBId: matchA.id },
          ],
        },
        select: { id: true, round: true, phase: true, playerAId: true },
      })

      if (found) {
        // Adjust scores if players are swapped in the match record
        if (found.playerAId === matchB.id) {
          // Swap: the parsed playerA is actually playerB in the match
          const tempScore = parsed.scoreA
          parsed.scoreA = parsed.scoreB
          parsed.scoreB = tempScore
        }
        matchedMatch = { id: found.id, round: found.round, phase: found.phase }
      }
    }

    // Create the submission
    const submission = await prisma.matchSubmission.create({
      data: {
        eventId,
        rawText: text,
        playerAName: parsed.playerA,
        playerBName: parsed.playerB,
        scoreA: parsed.scoreA,
        scoreB: parsed.scoreB,
        matchId: matchedMatch?.id || null,
        status: 'pending',
        source: source || 'webhook',
        submittedBy: submittedBy || null,
      },
    })

    // Build response message for the bot to relay back
    let message = ''
    if (matchA && matchB && matchedMatch) {
      message = `已识别: ${matchA.nickname} ${parsed.scoreA}:${parsed.scoreB} ${matchB.nickname} (第${matchedMatch.round}轮)，等待管理员审核`
    } else if (matchA && matchB) {
      message = `已识别: ${matchA.nickname} ${parsed.scoreA}:${parsed.scoreB} ${matchB.nickname}，但未找到对应比赛，已提交人工审核`
    } else {
      const unknowns = []
      if (!matchA) unknowns.push(parsed.playerA)
      if (!matchB) unknowns.push(parsed.playerB)
      message = `比分已识别 (${parsed.scoreA}:${parsed.scoreB})，但未找到选手: ${unknowns.join('、')}，已提交人工审核`
    }

    return NextResponse.json({
      success: true,
      parsed: {
        playerA: parsed.playerA,
        playerB: parsed.playerB,
        scoreA: parsed.scoreA,
        scoreB: parsed.scoreB,
        confidence: parsed.confidence,
      },
      matchedPlayerA: matchA ? { id: matchA.id, nickname: matchA.nickname } : null,
      matchedPlayerB: matchB ? { id: matchB.id, nickname: matchB.nickname } : null,
      matchedMatch,
      submissionId: submission.id,
      message,
    })
  } catch (err) {
    console.error('Webhook report error:', err)
    return NextResponse.json(
      { success: false, error: '服务器错误' },
      { status: 500 }
    )
  }
}
