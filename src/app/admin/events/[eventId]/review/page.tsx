'use client'

import { useState, useEffect, use } from 'react'
import Link from 'next/link'

interface Submission {
  id: string
  rawText: string
  playerAName: string | null
  playerBName: string | null
  scoreA: number | null
  scoreB: number | null
  matchId: string | null
  status: string
  source: string
  submittedBy: string | null
  reviewNote: string | null
  createdAt: string
}

interface Player {
  id: string
  nickname: string
  gameId: string
  tier: number
}

interface Match {
  id: string
  round: number
  phase: string
  playerAId: string
  playerBId: string
  scoreA: number | null
  scoreB: number | null
  status: string
}

interface EventInfo {
  id: string
  name: string
}

const statusConfig: Record<string, { label: string; color: string }> = {
  pending: { label: '待审核', color: 'bg-yellow-100 text-yellow-700' },
  approved: { label: '已通过', color: 'bg-green-100 text-green-700' },
  rejected: { label: '已拒绝', color: 'bg-red-100 text-red-700' },
}

const sourceLabels: Record<string, string> = {
  webhook: 'Webhook',
  qq: 'QQ',
  wechat: '微信',
  discord: 'Discord',
  telegram: 'Telegram',
  feishu: '飞书',
  web: '网页',
}

export default function ReviewPage({
  params,
}: {
  params: Promise<{ eventId: string }>
}) {
  const { eventId } = use(params)
  const [event, setEvent] = useState<EventInfo | null>(null)
  const [submissions, setSubmissions] = useState<Submission[]>([])
  const [players, setPlayers] = useState<Player[]>([])
  const [matches, setMatches] = useState<Match[]>([])
  const [loading, setLoading] = useState(true)
  const [filterStatus, setFilterStatus] = useState<string>('pending')
  const [processing, setProcessing] = useState<string | null>(null)

  // For manual correction modal
  const [editingSub, setEditingSub] = useState<Submission | null>(null)
  const [editScoreA, setEditScoreA] = useState('')
  const [editScoreB, setEditScoreB] = useState('')
  const [editMatchId, setEditMatchId] = useState('')

  useEffect(() => {
    fetchAll()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId, filterStatus])

  async function fetchAll() {
    setLoading(true)
    try {
      const [evtRes, subRes, plRes, matchRes] = await Promise.all([
        fetch(`/api/events/${eventId}`),
        fetch(`/api/events/${eventId}/submissions?status=${filterStatus}`),
        fetch(`/api/events/${eventId}/players`),
        fetch(`/api/events/${eventId}/matches?phase=swiss`),
      ])
      if (evtRes.ok) setEvent(await evtRes.json())
      if (subRes.ok) {
        const data = await subRes.json()
        if (Array.isArray(data)) setSubmissions(data)
      }
      if (plRes.ok) {
        const data = await plRes.json()
        if (Array.isArray(data)) setPlayers(data)
      }
      if (matchRes.ok) {
        const data = await matchRes.json()
        if (Array.isArray(data)) setMatches(data)
      }
    } catch {
      // ignore
    } finally {
      setLoading(false)
    }
  }

  function getPlayerName(id: string): string {
    return players.find(p => p.id === id)?.nickname || '未知'
  }

  function getMatchLabel(matchId: string): string {
    const m = matches.find(x => x.id === matchId)
    if (!m) return '未匹配'
    const pA = getPlayerName(m.playerAId)
    const pB = getPlayerName(m.playerBId)
    return `第${m.round}轮: ${pA} vs ${pB}`
  }

  async function handleQuickApprove(sub: Submission) {
    if (!sub.matchId || sub.scoreA === null || sub.scoreB === null) {
      // Need manual editing
      openEditModal(sub)
      return
    }

    setProcessing(sub.id)
    try {
      const res = await fetch(`/api/events/${eventId}/submissions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          submissionId: sub.id,
          action: 'approve',
        }),
      })
      if (res.ok) {
        setSubmissions(prev => prev.filter(s => s.id !== sub.id))
      } else {
        const data = await res.json()
        alert(data.error || '操作失败')
      }
    } catch {
      alert('网络错误')
    } finally {
      setProcessing(null)
    }
  }

  async function handleReject(subId: string) {
    setProcessing(subId)
    try {
      const res = await fetch(`/api/events/${eventId}/submissions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          submissionId: subId,
          action: 'reject',
        }),
      })
      if (res.ok) {
        setSubmissions(prev => prev.filter(s => s.id !== subId))
      } else {
        const data = await res.json()
        alert(data.error || '操作失败')
      }
    } catch {
      alert('网络错误')
    } finally {
      setProcessing(null)
    }
  }

  function openEditModal(sub: Submission) {
    setEditingSub(sub)
    setEditScoreA(sub.scoreA !== null ? String(sub.scoreA) : '')
    setEditScoreB(sub.scoreB !== null ? String(sub.scoreB) : '')
    setEditMatchId(sub.matchId || '')
  }

  async function handleEditApprove() {
    if (!editingSub) return

    const sA = parseInt(editScoreA)
    const sB = parseInt(editScoreB)
    if (isNaN(sA) || isNaN(sB)) {
      alert('请输入有效的比分')
      return
    }
    if (!editMatchId) {
      alert('请选择关联的比赛')
      return
    }

    setProcessing(editingSub.id)
    try {
      const res = await fetch(`/api/events/${eventId}/submissions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          submissionId: editingSub.id,
          action: 'approve',
          scoreA: sA,
          scoreB: sB,
          matchId: editMatchId,
        }),
      })
      if (res.ok) {
        setSubmissions(prev => prev.filter(s => s.id !== editingSub!.id))
        setEditingSub(null)
      } else {
        const data = await res.json()
        alert(data.error || '操作失败')
      }
    } catch {
      alert('网络错误')
    } finally {
      setProcessing(null)
    }
  }

  // Filter pending matches for the match selector
  const pendingMatches = matches.filter(m => m.status !== 'completed')

  const pendingCount = filterStatus === 'pending' ? submissions.length : 0

  return (
    <div>
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-gray-500 mb-4">
        <Link href="/admin/events" className="hover:text-blue-600">赛事管理</Link>
        <span>/</span>
        <Link href={`/admin/events/${eventId}`} className="hover:text-blue-600">
          {event?.name || '...'}
        </Link>
        <span>/</span>
        <span className="text-gray-800">报分审核</span>
      </div>

      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <h2 className="text-2xl font-bold text-gray-900">报分审核</h2>
          {filterStatus === 'pending' && submissions.length > 0 && (
            <span className="bg-red-500 text-white text-xs font-bold px-2 py-0.5 rounded-full">
              {submissions.length}
            </span>
          )}
        </div>
      </div>

      {/* Webhook info box */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
        <h3 className="text-sm font-semibold text-blue-800 mb-2">机器人报分接口</h3>
        <p className="text-xs text-blue-700 mb-2">
          在群聊机器人中调用以下接口，选手 @机器人 报分后自动提交到此审核队列：
        </p>
        <div className="bg-white rounded p-3 text-xs font-mono text-gray-700 overflow-x-auto">
          <div className="text-blue-600 font-semibold">POST /api/webhook/report</div>
          <div className="mt-1 text-gray-500">Content-Type: application/json</div>
          <pre className="mt-2 text-gray-800">{`{
  "eventId": "${eventId}",
  "text": "张三 3:1 李四",
  "source": "qq",
  "submittedBy": "群成员昵称"
}`}</pre>
        </div>
        <p className="text-xs text-blue-600 mt-2">
          支持格式: &quot;张三 3:1 李四&quot; / &quot;张三 3-1 李四&quot; / &quot;张三 3比1 李四&quot; / &quot;张三 vs 李四 3:1&quot;
        </p>
      </div>

      {/* Filter tabs */}
      <div className="flex gap-2 mb-4">
        {['pending', 'approved', 'rejected'].map(s => {
          const cfg = statusConfig[s]
          return (
            <button
              key={s}
              onClick={() => setFilterStatus(s)}
              className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                filterStatus === s
                  ? 'bg-blue-600 text-white'
                  : 'bg-white text-gray-600 hover:bg-gray-100'
              }`}
            >
              {cfg.label}
            </button>
          )
        })}
      </div>

      {/* Submissions list */}
      <div className="space-y-3">
        {loading ? (
          <div className="bg-white rounded-lg shadow p-12 text-center text-gray-400">
            加载中...
          </div>
        ) : submissions.length === 0 ? (
          <div className="bg-white rounded-lg shadow p-12 text-center text-gray-400">
            {filterStatus === 'pending' ? '暂无待审核的报分' : '暂无记录'}
          </div>
        ) : (
          submissions.map(sub => {
            const st = statusConfig[sub.status] || statusConfig.pending
            const isProcessing = processing === sub.id
            const hasParsed = sub.scoreA !== null && sub.scoreB !== null
            const hasMatch = !!sub.matchId
            const canQuickApprove = hasParsed && hasMatch

            return (
              <div
                key={sub.id}
                className="bg-white rounded-lg shadow p-5 flex flex-col md:flex-row md:items-center gap-4"
              >
                {/* Left: submission info */}
                <div className="flex-1 min-w-0">
                  {/* Raw text */}
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-xs text-gray-400 bg-gray-100 px-2 py-0.5 rounded">
                      {sourceLabels[sub.source] || sub.source}
                    </span>
                    {sub.submittedBy && (
                      <span className="text-xs text-gray-400">
                        来自: {sub.submittedBy}
                      </span>
                    )}
                    <span className="text-xs text-gray-400">
                      {new Date(sub.createdAt).toLocaleString('zh-CN')}
                    </span>
                  </div>
                  <p className="text-sm font-medium text-gray-800 bg-gray-50 rounded px-3 py-2 mb-2">
                    &ldquo;{sub.rawText}&rdquo;
                  </p>

                  {/* Parsed result */}
                  <div className="flex items-center gap-4 text-sm">
                    {hasParsed ? (
                      <div className="flex items-center gap-2">
                        <span className="text-green-600 font-medium">识别结果:</span>
                        <span className="font-semibold text-gray-900">
                          {sub.playerAName}
                        </span>
                        <span className="bg-blue-100 text-blue-700 font-bold px-2 py-0.5 rounded text-xs">
                          {sub.scoreA} : {sub.scoreB}
                        </span>
                        <span className="font-semibold text-gray-900">
                          {sub.playerBName}
                        </span>
                      </div>
                    ) : (
                      <span className="text-yellow-600 text-xs">
                        未能自动识别，需人工审核
                      </span>
                    )}

                    {hasMatch && (
                      <span className="text-xs text-gray-500 bg-gray-100 px-2 py-0.5 rounded">
                        匹配: {getMatchLabel(sub.matchId!)}
                      </span>
                    )}
                    {!hasMatch && hasParsed && (
                      <span className="text-xs text-orange-500">
                        未匹配到比赛
                      </span>
                    )}
                  </div>
                </div>

                {/* Right: actions */}
                {sub.status === 'pending' && (
                  <div className="flex items-center gap-2 shrink-0">
                    {canQuickApprove ? (
                      <button
                        onClick={() => handleQuickApprove(sub)}
                        disabled={isProcessing}
                        className="bg-green-600 text-white px-4 py-2 text-sm font-medium rounded-lg hover:bg-green-700 disabled:opacity-50 transition-colors"
                      >
                        {isProcessing ? '处理中...' : '通过'}
                      </button>
                    ) : (
                      <button
                        onClick={() => openEditModal(sub)}
                        disabled={isProcessing}
                        className="bg-blue-600 text-white px-4 py-2 text-sm font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
                      >
                        手动审核
                      </button>
                    )}
                    <button
                      onClick={() => handleReject(sub.id)}
                      disabled={isProcessing}
                      className="px-4 py-2 text-sm font-medium text-red-600 bg-white border border-red-300 rounded-lg hover:bg-red-50 disabled:opacity-50 transition-colors"
                    >
                      拒绝
                    </button>
                  </div>
                )}

                {sub.status !== 'pending' && (
                  <span className={`px-3 py-1 text-xs font-medium rounded-full ${st.color}`}>
                    {st.label}
                  </span>
                )}
              </div>
            )
          })
        )}
      </div>

      {/* ========== Edit / Manual Review Modal ========== */}
      {editingSub && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/50" onClick={() => setEditingSub(null)} />
          <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-lg mx-4 p-6">
            <h3 className="text-lg font-bold text-gray-900 mb-4">手动审核报分</h3>

            <div className="bg-gray-50 rounded-lg p-3 mb-4 text-sm text-gray-700">
              原始消息: &ldquo;{editingSub.rawText}&rdquo;
            </div>

            <div className="grid grid-cols-2 gap-4 mb-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  选手A名称
                </label>
                <input
                  type="text"
                  value={editingSub.playerAName || ''}
                  readOnly
                  className="w-full px-3 py-2 bg-gray-100 border border-gray-200 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  选手B名称
                </label>
                <input
                  type="text"
                  value={editingSub.playerBName || ''}
                  readOnly
                  className="w-full px-3 py-2 bg-gray-100 border border-gray-200 rounded-lg text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 mb-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  选手A比分 <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  min={0}
                  value={editScoreA}
                  onChange={e => setEditScoreA(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  选手B比分 <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  min={0}
                  value={editScoreB}
                  onChange={e => setEditScoreB(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                />
              </div>
            </div>

            <div className="mb-5">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                关联比赛 <span className="text-red-500">*</span>
              </label>
              <select
                value={editMatchId}
                onChange={e => setEditMatchId(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
              >
                <option value="">-- 请选择 --</option>
                {pendingMatches.map(m => (
                  <option key={m.id} value={m.id}>
                    第{m.round}轮: {getPlayerName(m.playerAId)} vs {getPlayerName(m.playerBId)}
                    {m.status === 'completed' ? ' (已完成)' : ''}
                  </option>
                ))}
                {/* Also show completed matches in case admin needs to override */}
                {matches
                  .filter(m => m.status === 'completed')
                  .map(m => (
                    <option key={m.id} value={m.id}>
                      第{m.round}轮: {getPlayerName(m.playerAId)} vs {getPlayerName(m.playerBId)} (已完成)
                    </option>
                  ))}
              </select>
            </div>

            <div className="flex items-center justify-end gap-3">
              <button
                onClick={() => setEditingSub(null)}
                className="px-4 py-2 text-sm text-gray-600 hover:text-gray-800 rounded-lg hover:bg-gray-100"
              >
                取消
              </button>
              <button
                onClick={handleEditApprove}
                disabled={processing === editingSub.id}
                className="bg-green-600 text-white px-5 py-2 text-sm font-medium rounded-lg hover:bg-green-700 disabled:opacity-50 transition-colors"
              >
                {processing === editingSub.id ? '处理中...' : '确认通过并录入'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
