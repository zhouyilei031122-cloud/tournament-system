import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { isAuthenticated } from '@/lib/auth'

// GET: List submissions for an event
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ eventId: string }> }
) {
  try {
    const { eventId } = await params
    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status') // "pending" | "approved" | "rejected" | null (all)

    const where: Record<string, unknown> = { eventId }
    if (status) where.status = status

    const submissions = await prisma.matchSubmission.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    })

    return NextResponse.json(submissions)
  } catch {
    return NextResponse.json({ error: '获取报分列表失败' }, { status: 500 })
  }
}

// POST: Approve or reject a submission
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
    const { submissionId, action, reviewNote, scoreA, scoreB, matchId } = body
    // action: "approve" | "reject"

    if (!submissionId || !action) {
      return NextResponse.json(
        { error: '缺少 submissionId 或 action' },
        { status: 400 }
      )
    }

    const submission = await prisma.matchSubmission.findFirst({
      where: { id: submissionId, eventId },
    })

    if (!submission) {
      return NextResponse.json({ error: '报分记录不存在' }, { status: 404 })
    }

    if (submission.status !== 'pending') {
      return NextResponse.json({ error: '该报分已处理' }, { status: 400 })
    }

    if (action === 'reject') {
      await prisma.matchSubmission.update({
        where: { id: submissionId },
        data: {
          status: 'rejected',
          reviewNote: reviewNote || null,
        },
      })
      return NextResponse.json({ success: true, message: '已拒绝' })
    }

    if (action === 'approve') {
      // Use provided scores or fall back to parsed scores
      const finalScoreA = scoreA ?? submission.scoreA
      const finalScoreB = scoreB ?? submission.scoreB
      const finalMatchId = matchId ?? submission.matchId

      if (finalScoreA === null || finalScoreB === null) {
        return NextResponse.json(
          { error: '缺少比分数据，请手动指定 scoreA 和 scoreB' },
          { status: 400 }
        )
      }

      if (!finalMatchId) {
        return NextResponse.json(
          { error: '未关联比赛，请手动指定 matchId' },
          { status: 400 }
        )
      }

      // Verify the match exists and belongs to this event
      const match = await prisma.match.findFirst({
        where: { id: finalMatchId, eventId },
      })

      if (!match) {
        return NextResponse.json({ error: '关联的比赛不存在' }, { status: 404 })
      }

      // Determine winner
      let winnerId: string | null = null
      if (finalScoreA > finalScoreB) winnerId = match.playerAId
      else if (finalScoreB > finalScoreA) winnerId = match.playerBId

      // Update the match with the scores
      await prisma.match.update({
        where: { id: finalMatchId },
        data: {
          scoreA: finalScoreA,
          scoreB: finalScoreB,
          winnerId,
          status: 'completed',
        },
      })

      // Mark submission as approved
      await prisma.matchSubmission.update({
        where: { id: submissionId },
        data: {
          status: 'approved',
          matchId: finalMatchId,
          scoreA: finalScoreA,
          scoreB: finalScoreB,
          reviewNote: reviewNote || null,
        },
      })

      return NextResponse.json({ success: true, message: '已通过并录入比分' })
    }

    return NextResponse.json({ error: '无效的 action' }, { status: 400 })
  } catch (err) {
    console.error('Review submission error:', err)
    return NextResponse.json({ error: '处理失败' }, { status: 500 })
  }
}
