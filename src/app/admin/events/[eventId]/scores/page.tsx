'use client'

import { useState, useEffect, use, useMemo } from 'react'
import Link from 'next/link'

interface Player {
  id: string
  nickname: string
  tier: number
}

interface Match {
  id: string
  round: number
  phase: string
  matchOrder: number
  playerAId: string
  playerBId: string
  scoreA: number | null
  scoreB: number | null
  winnerId: string | null
  status: string
}

interface EventInfo {
  id: string
  name: string
  status: string
  swissRounds: number
  category?: string
}

const tierConfig: Record<number, { label: string; bg: string; text: string; border: string }> = {
  1: { label: '1档', bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-300' },
  2: { label: '2档', bg: 'bg-purple-50', text: 'text-purple-700', border: 'border-purple-300' },
  3: { label: '3档', bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-300' },
  4: { label: '4档', bg: 'bg-slate-50', text: 'text-slate-600', border: 'border-slate-300' },
}

const quickScores = [
  [0, 0], [1, 0], [2, 0], [2, 1], [3, 0],
]

type ViewMode = 'all' | 'pending' | 'completed' | 'player'

export default function ScoresPage({
  params,
}: {
  params: Promise<{ eventId: string }>
}) {
  const { eventId } = use(params)
  const [event, setEvent] = useState<EventInfo | null>(null)
  const [players, setPlayers] = useState<Player[]>([])
  const [allMatches, setAllMatches] = useState<Match[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState<string | null>(null)
  const [savingAll, setSavingAll] = useState(false)
  const [advancing, setAdvancing] = useState(false)

  // Filters
  const [viewMode, setViewMode] = useState<ViewMode>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedRound, setSelectedRound] = useState<number | 'all'>('all')
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null)

  // Local score edits
  const [scoreEdits, setScoreEdits] = useState<
    Record<string, { scoreA: string; scoreB: string }>
  >({})

  // Success flash animation
  const [flashSuccess, setFlashSuccess] = useState<string | null>(null)
  // Editing mode for completed matches
  const [editingMatchId, setEditingMatchId] = useState<string | null>(null)

  useEffect(() => {
    fetchAll()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId])

  async function fetchAll() {
    setLoading(true)
    try {
      const [evtRes, plRes] = await Promise.all([
        fetch(`/api/events/${eventId}`),
        fetch(`/api/events/${eventId}/players`),
      ])

      let evtData: EventInfo | null = null
      if (evtRes.ok) {
        evtData = await evtRes.json()
        setEvent(evtData)
      }
      if (plRes.ok) {
        const d = await plRes.json()
        if (Array.isArray(d)) setPlayers(d)
      }

      // Fetch matches based on event category
      if (evtData) {
        const cat = evtData.category || 'swiss'
        const phase = cat === 'playoff' ? 'playoff' : cat === 'knockout' ? 'knockout' : 'swiss'
        const matchRes = await fetch(`/api/events/${eventId}/matches?phase=${phase}`)
        if (matchRes.ok) {
          const d = await matchRes.json()
          if (Array.isArray(d)) {
            setAllMatches(d)
            initEdits(d)
          }
        }
      }
    } catch { /* ignore */ }
    finally { setLoading(false) }
  }

  function initEdits(matches: Match[]) {
    const edits: Record<string, { scoreA: string; scoreB: string }> = {}
    matches.forEach((m) => {
      edits[m.id] = {
        scoreA: m.scoreA !== null ? String(m.scoreA) : '',
        scoreB: m.scoreB !== null ? String(m.scoreB) : '',
      }
    })
    setScoreEdits(edits)
  }

  // Derived data
  const playerMap = useMemo(() => {
    const map: Record<string, Player> = {}
    players.forEach((p) => { map[p.id] = p })
    return map
  }, [players])

  const rounds = useMemo(() => {
    const set = new Set(allMatches.map((m) => m.round))
    return Array.from(set).sort((a, b) => a - b)
  }, [allMatches])

  const roundStats = useMemo(() => {
    const stats: Record<number, { total: number; completed: number }> = {}
    allMatches.forEach((m) => {
      if (!stats[m.round]) stats[m.round] = { total: 0, completed: 0 }
      stats[m.round].total++
      if (m.status === 'completed') stats[m.round].completed++
    })
    return stats
  }, [allMatches])

  // Filtered matches
  const filteredMatches = useMemo(() => {
    let result = [...allMatches]

    // Round filter — always show ALL matches for the selected round
    if (selectedRound !== 'all') {
      result = result.filter((m) => m.round === selectedRound)
    }

    // View mode filter — only apply when no specific round is selected
    if (selectedRound === 'all') {
      if (viewMode === 'pending') {
        result = result.filter((m) => m.status !== 'completed')
      } else if (viewMode === 'completed') {
        result = result.filter((m) => m.status === 'completed')
      } else if (viewMode === 'player' && selectedPlayerId) {
        result = result.filter(
          (m) => m.playerAId === selectedPlayerId || m.playerBId === selectedPlayerId
        )
      }
    }

    // Player mode works regardless of round
    if (viewMode === 'player' && selectedPlayerId) {
      result = result.filter(
        (m) => m.playerAId === selectedPlayerId || m.playerBId === selectedPlayerId
      )
    }

    // Search
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()
      result = result.filter((m) => {
        const pA = playerMap[m.playerAId]
        const pB = playerMap[m.playerBId]
        return (
          pA?.nickname.toLowerCase().includes(q) ||
          pB?.nickname.toLowerCase().includes(q)
        )
      })
    }

    return result.sort((a, b) => a.round - b.round || a.id.localeCompare(b.id))
  }, [allMatches, selectedRound, viewMode, selectedPlayerId, searchQuery, playerMap])

  const pendingCount = allMatches.filter((m) => m.status !== 'completed').length
  const completedCount = allMatches.filter((m) => m.status === 'completed').length

  // Actions
  function updateScore(matchId: string, field: 'scoreA' | 'scoreB', value: string) {
    setScoreEdits((prev) => ({
      ...prev,
      [matchId]: { ...prev[matchId], [field]: value },
    }))
  }

  function applyQuickScore(matchId: string, a: number, b: number) {
    setScoreEdits((prev) => ({
      ...prev,
      [matchId]: { scoreA: String(a), scoreB: String(b) },
    }))
  }

  function swapScore(matchId: string) {
    setScoreEdits((prev) => {
      const cur = prev[matchId]
      if (!cur) return prev
      return { ...prev, [matchId]: { scoreA: cur.scoreB, scoreB: cur.scoreA } }
    })
  }

  async function saveMatch(matchId: string) {
    const edit = scoreEdits[matchId]
    if (!edit) return
    const sA = parseInt(edit.scoreA)
    const sB = parseInt(edit.scoreB)
    if (isNaN(sA) || isNaN(sB)) { alert('请输入有效的比分'); return }

    setSaving(matchId)
    try {
      const res = await fetch(`/api/events/${eventId}/matches/${matchId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scoreA: sA, scoreB: sB }),
      })
      if (res.ok) {
        const updated = await res.json()
        setAllMatches((prev) => prev.map((m) => (m.id === matchId ? updated : m)))
        setFlashSuccess(matchId)
        setEditingMatchId(null)
        setTimeout(() => setFlashSuccess(null), 1500)
      } else {
        const data = await res.json()
        alert(data.error || '保存失败')
      }
    } catch { alert('网络错误') }
    finally { setSaving(null) }
  }

  async function submitAllVisible() {
    const pending = filteredMatches.filter((m) => m.status !== 'completed')
    if (pending.length === 0) return
    if (!confirm(`确定提交当前显示的 ${pending.length} 场未完成比赛的比分？`)) return

    setSavingAll(true)
    let ok = 0
    for (const m of pending) {
      const edit = scoreEdits[m.id]
      if (!edit) continue
      const sA = parseInt(edit.scoreA)
      const sB = parseInt(edit.scoreB)
      if (isNaN(sA) || isNaN(sB)) continue
      try {
        const res = await fetch(`/api/events/${eventId}/matches/${m.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ scoreA: sA, scoreB: sB }),
        })
        if (res.ok) {
          const updated = await res.json()
          setAllMatches((prev) => prev.map((x) => (x.id === m.id ? updated : x)))
          ok++
        }
      } catch { /* continue */ }
    }
    setSavingAll(false)
    alert(`成功提交 ${ok} 场比赛`)
  }

  function selectPlayer(playerId: string) {
    setSelectedPlayerId(playerId)
    setViewMode('player')
    setSelectedRound('all')
    setSearchQuery('')
  }

  // Advance to next phase
  async function advancePhase(targetPhase: string, confirmMsg: string) {
    if (!confirm(confirmMsg)) return
    setAdvancing(true)
    try {
      const res = await fetch(`/api/events/${eventId}/advance`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetPhase }),
      })
      const data = await res.json()
      if (res.ok) {
        // Refresh event
        const evtRes = await fetch(`/api/events/${eventId}`)
        if (evtRes.ok) {
          const evtData = await evtRes.json()
          setEvent(evtData)
          // Refresh matches for correct phase
          const cat = evtData.category || 'swiss'
          const phase = cat === 'playoff' ? 'playoff' : cat === 'knockout' ? 'knockout' : 'swiss'
          const matchRes = await fetch(`/api/events/${eventId}/matches?phase=${phase}`)
          if (matchRes.ok) {
            const d = await matchRes.json()
            if (Array.isArray(d)) { setAllMatches(d); initEdits(d) }
          }
        }
        if (data.currentPhase === 'finished') {
          alert('赛事已结束！')
        } else {
          alert('阶段推进成功！')
        }
      } else {
        alert(data.error || '推进失败')
      }
    } catch { alert('网络错误') }
    finally { setAdvancing(false) }
  }

  // Phase action config
  function getPhaseAction(): { label: string; target: string; confirm: string; color: string; description: string } | null {
    if (!event) return null
    const cat = event.category || 'swiss'
    const s = event.status

    if (cat === 'swiss') {
      if (s === 'not_started' || s === 'registration' || s === 'draw_complete') {
        return { label: '开始瑞士轮', target: 'swiss_in_progress', confirm: '确定开始瑞士轮比赛？', color: 'bg-blue-600 hover:bg-blue-700', description: '开始后选手即可进行比赛' }
      }
      if (s === 'swiss_in_progress') {
        if (pendingCount === 0 && allMatches.length > 0) {
          return { label: '结束瑞士轮 → 进入附加赛阶段', target: 'swiss_complete', confirm: '所有比赛已完成，确定结束瑞士轮？系统将计算最终排名。', color: 'bg-green-600 hover:bg-green-700', description: `全部 ${allMatches.length} 场比赛已完成，可以结束瑞士轮` }
        }
        return null
      }
      if (s === 'swiss_complete') {
        return { label: '结束赛事', target: 'finished', confirm: '确定结束此赛事？', color: 'bg-gray-600 hover:bg-gray-700', description: '瑞士轮已结束，可以关闭此赛事' }
      }
    }

    if (cat === 'playoff') {
      if (s === 'not_started' || s === 'registration') {
        return { label: '开始附加赛', target: 'in_progress', confirm: '确定开始附加赛？', color: 'bg-amber-600 hover:bg-amber-700', description: '开始后选手即可进行比赛' }
      }
      if (s === 'in_progress') {
        if (pendingCount === 0 && allMatches.length > 0) {
          return { label: '结束附加赛 → 进入淘汰赛阶段', target: 'finished', confirm: '所有比赛已完成，确定结束附加赛？', color: 'bg-green-600 hover:bg-green-700', description: `全部 ${allMatches.length} 场比赛已完成，可以结束附加赛` }
        }
        return null
      }
    }

    if (cat === 'knockout') {
      if (s === 'not_started' || s === 'registration' || s === 'knockout_draw') {
        return { label: '开始淘汰赛', target: 'in_progress', confirm: '确定开始淘汰赛？', color: 'bg-purple-600 hover:bg-purple-700', description: '开始后选手即可进行比赛' }
      }
      if (s === 'in_progress') {
        if (pendingCount === 0 && allMatches.length > 0) {
          return { label: '推进到下一轮', target: 'next_round', confirm: '当前轮次所有比赛已完成，确定推进到下一轮？', color: 'bg-purple-600 hover:bg-purple-700', description: '本轮比赛已全部完成，推进后将生成下一轮对阵' }
        }
        return null
      }
    }

    return null
  }

  const phaseAction = getPhaseAction()

  // Render helpers
  function TierBadge({ tier }: { tier: number }) {
    const c = tierConfig[tier] || tierConfig[4]
    return (
      <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold ${c.bg} ${c.text} border ${c.border}`}>
        {c.label}
      </span>
    )
  }

  function PlayerName({ player, side }: { player?: Player; side: 'A' | 'B' }) {
    if (!player) return <span className="text-gray-400">未知</span>
    const tc = tierConfig[player.tier] || tierConfig[4]
    return (
      <button
        onClick={() => selectPlayer(player.id)}
        className={`group flex items-center gap-1.5 hover:text-blue-600 transition-colors ${side === 'A' ? 'flex-row-reverse text-right' : 'text-left'}`}
      >
        <div>
          <div className="text-sm font-semibold text-gray-900 group-hover:text-blue-600 leading-tight">
            {player.nickname}
          </div>
          <div className="flex items-center gap-1 mt-0.5">
            <span className={`inline-block px-1 py-px rounded text-[9px] font-semibold ${tc.bg} ${tc.text}`}>{tc.label}</span>
          </div>
        </div>
      </button>
    )
  }

  if (loading) {
    return <div className="flex items-center justify-center py-20 text-gray-400">加载中...</div>
  }

  return (
    <div>
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-gray-500 mb-4">
        <Link href="/admin/events" className="hover:text-blue-600">赛事管理</Link>
        <span>/</span>
        <Link href={`/admin/events/${eventId}`} className="hover:text-blue-600">{event?.name || '...'}</Link>
        <span>/</span>
        <span className="text-gray-800">比分录入</span>
      </div>

      {/* Header with stats */}
      <div className="flex items-center justify-between mb-5">
        <h2 className="text-2xl font-bold text-gray-900">比分录入</h2>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 text-sm">
            <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-green-50 border border-green-200">
              <span className="w-2 h-2 rounded-full bg-green-500" />
              <span className="text-green-700 font-medium">{completedCount}</span>
            </span>
            <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200">
              <span className="w-2 h-2 rounded-full bg-amber-500" />
              <span className="text-amber-700 font-medium">{pendingCount}</span>
            </span>
          </div>
        </div>
      </div>

      {/* Controls bar */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 mb-5 space-y-3">
        {/* Top row: search + view modes */}
        <div className="flex items-center gap-3 flex-wrap">
          {/* Search */}
          <div className="relative flex-1 min-w-[200px]">
            <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              placeholder="搜索选手名称或游戏ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400 outline-none"
            />
            {searchQuery && (
              <button onClick={() => setSearchQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            )}
          </div>

          {/* View modes */}
          <div className="flex bg-gray-100 rounded-lg p-0.5">
            {([
              { key: 'pending' as ViewMode, label: '待录入', count: pendingCount },
              { key: 'all' as ViewMode, label: '全部', count: allMatches.length },
              { key: 'completed' as ViewMode, label: '已完成', count: completedCount },
            ]).map((v) => (
              <button
                key={v.key}
                onClick={() => { setViewMode(v.key); setSelectedPlayerId(null) }}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all ${
                  viewMode === v.key
                    ? 'bg-white text-gray-900 shadow-sm'
                    : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                {v.label} ({v.count})
              </button>
            ))}
          </div>
        </div>

        {/* Bottom row: round pills + player mode info */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-medium text-gray-500 mr-1">轮次:</span>
          <button
            onClick={() => setSelectedRound('all')}
            className={`px-2.5 py-1 rounded-full text-xs font-medium transition-all ${
              selectedRound === 'all'
                ? 'bg-blue-600 text-white'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            全部
          </button>
          {rounds.map((r) => {
            const st = roundStats[r]
            const done = st ? st.completed === st.total : false
            const partial = st ? st.completed > 0 && !done : false
            return (
              <button
                key={r}
                onClick={() => setSelectedRound(r)}
                className={`px-2.5 py-1 rounded-full text-xs font-medium transition-all flex items-center gap-1 ${
                  selectedRound === r
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                R{r}
                <span className={`w-1.5 h-1.5 rounded-full ${
                  done ? 'bg-green-400' : partial ? 'bg-amber-400' : 'bg-gray-300'
                } ${selectedRound === r ? 'opacity-80' : ''}`} />
              </button>
            )
          })}

          {/* Player mode indicator */}
          {viewMode === 'player' && selectedPlayerId && (
            <div className="ml-auto flex items-center gap-2 bg-blue-50 border border-blue-200 rounded-lg px-3 py-1">
              <span className="text-xs text-blue-700 font-medium">
                查看选手: {playerMap[selectedPlayerId]?.nickname}
              </span>
              <button
                onClick={() => { setViewMode('pending'); setSelectedPlayerId(null) }}
                className="text-blue-400 hover:text-blue-600"
              >
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Match cards */}
      {filteredMatches.length === 0 ? (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-16 text-center">
          <div className="text-gray-300 text-4xl mb-3">
            <svg className="w-12 h-12 mx-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
          <p className="text-gray-400 text-sm">没有找到匹配的比赛</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredMatches.map((match) => {
            const pA = playerMap[match.playerAId]
            const pB = playerMap[match.playerBId]
            const edit = scoreEdits[match.id] || { scoreA: '', scoreB: '' }
            const isCompleted = match.status === 'completed'
            const isEditing = editingMatchId === match.id
            const showInputs = !isCompleted || isEditing
            const isSaving = saving === match.id
            const isFlash = flashSuccess === match.id

            const sA = match.scoreA ?? 0
            const sB = match.scoreB ?? 0
            const aWin = isCompleted && sA > sB
            const bWin = isCompleted && sB > sA
            const isDraw = isCompleted && sA === sB

            return (
              <div
                key={match.id}
                className={`rounded-xl border overflow-hidden transition-all duration-300 ${
                  isFlash
                    ? 'border-green-400 bg-green-50 shadow-md shadow-green-100'
                    : isCompleted
                    ? 'border-gray-200 bg-white'
                    : 'border-blue-200 bg-white shadow-sm'
                }`}
              >
                {/* Round tag */}
                <div className={`flex items-center justify-between px-4 py-1.5 text-[11px] font-medium ${
                  match.matchOrder === -1
                    ? (isCompleted ? 'bg-orange-50 text-orange-400' : 'bg-orange-50 text-orange-600')
                    : (isCompleted ? 'bg-gray-50 text-gray-400' : 'bg-blue-50 text-blue-600')
                }`}>
                  <span>{match.matchOrder === -1 ? '三四名决赛' : `第 ${match.round} 轮`}</span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                    isCompleted
                      ? isDraw ? 'bg-gray-200 text-gray-600' : 'bg-green-100 text-green-700'
                      : 'bg-amber-100 text-amber-700'
                  }`}>
                    {isCompleted ? (isDraw ? '平局' : '已完成') : '待录入'}
                  </span>
                </div>

                {/* Match content */}
                <div className="px-4 py-3">
                  {/* Player A vs Score vs Player B */}
                  <div className="flex items-center gap-3">
                    {/* Player A */}
                    <div className={`flex-1 flex justify-end ${aWin ? 'opacity-100' : isCompleted && !isDraw ? 'opacity-50' : ''}`}>
                      <PlayerName player={pA} side="A" />
                    </div>

                    {/* Score zone */}
                    <div className="flex flex-col items-center shrink-0">
                      {isCompleted && !isEditing ? (
                        <div className="flex items-center gap-1">
                          <span className={`text-2xl font-black w-10 text-center ${aWin ? 'text-blue-600' : isDraw ? 'text-gray-600' : 'text-gray-400'}`}>
                            {sA}
                          </span>
                          <span className="text-gray-300 text-lg font-bold">:</span>
                          <span className={`text-2xl font-black w-10 text-center ${bWin ? 'text-blue-600' : isDraw ? 'text-gray-600' : 'text-gray-400'}`}>
                            {sB}
                          </span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number" min={0}
                            value={edit.scoreA}
                            onChange={(e) => updateScore(match.id, 'scoreA', e.target.value)}
                            className="w-12 h-10 text-center text-lg font-bold border-2 border-gray-200 rounded-lg outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all"
                          />
                          <button onClick={() => swapScore(match.id)} title="交换" className="text-gray-300 hover:text-blue-500 transition-colors">
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M7 16V4m0 0L3 8m4-4l4 4m6 0v12m0 0l4-4m-4 4l-4-4" />
                            </svg>
                          </button>
                          <input
                            type="number" min={0}
                            value={edit.scoreB}
                            onChange={(e) => updateScore(match.id, 'scoreB', e.target.value)}
                            className="w-12 h-10 text-center text-lg font-bold border-2 border-gray-200 rounded-lg outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all"
                          />
                        </div>
                      )}
                    </div>

                    {/* Player B */}
                    <div className={`flex-1 ${bWin ? 'opacity-100' : isCompleted && !isDraw ? 'opacity-50' : ''}`}>
                      <PlayerName player={pB} side="B" />
                    </div>
                  </div>

                  {/* Quick scores + save — for pending or editing */}
                  {showInputs && (
                    <div className="mt-3 pt-3 border-t border-gray-100">
                      <div className="flex flex-wrap items-center justify-center gap-1 mb-2.5">
                        {quickScores.map(([a, b]) => {
                          const active = edit.scoreA === String(a) && edit.scoreB === String(b)
                          const activeR = edit.scoreA === String(b) && edit.scoreB === String(a)
                          return (
                            <button
                              key={`${a}-${b}`}
                              onClick={() => applyQuickScore(match.id, a, b)}
                              className={`px-2 py-1 rounded-md text-xs font-semibold transition-all ${
                                active
                                  ? 'bg-blue-600 text-white shadow-sm scale-105'
                                  : activeR
                                  ? 'bg-blue-100 text-blue-600 ring-1 ring-blue-300'
                                  : 'bg-gray-100 text-gray-500 hover:bg-blue-50 hover:text-blue-600'
                              }`}
                            >
                              {a}:{b}
                            </button>
                          )
                        })}
                      </div>
                      <div className="flex justify-center gap-2">
                        {isEditing && (
                          <button
                            onClick={() => setEditingMatchId(null)}
                            className="px-5 py-2 text-sm font-medium text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200 transition-all"
                          >
                            取消
                          </button>
                        )}
                        <button
                          onClick={() => saveMatch(match.id)}
                          disabled={isSaving || !edit.scoreA || !edit.scoreB}
                          className="px-6 py-2 bg-blue-600 text-white text-sm font-semibold rounded-lg hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed transition-all flex items-center gap-1.5"
                        >
                          {isSaving ? (
                            <><svg className="w-3.5 h-3.5 animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg> 保存中...</>
                          ) : (
                            <><svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg> 确认保存</>
                          )}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Edit button — for completed matches (not in editing mode) */}
                  {isCompleted && !isEditing && (
                    <div className="mt-3 pt-3 border-t border-gray-100 flex justify-center">
                      <button
                        onClick={() => {
                          setEditingMatchId(match.id)
                          setScoreEdits((prev) => ({
                            ...prev,
                            [match.id]: {
                              scoreA: match.scoreA !== null ? String(match.scoreA) : '',
                              scoreB: match.scoreB !== null ? String(match.scoreB) : '',
                            },
                          }))
                        }}
                        className="px-4 py-1.5 text-xs font-medium text-gray-500 bg-gray-50 border border-gray-200 rounded-lg hover:bg-gray-100 hover:text-gray-700 transition-all flex items-center gap-1"
                      >
                        <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                        </svg>
                        修改比分
                      </button>
                    </div>
                  )}
                </div>

                {/* Win indicator bar */}
                {isCompleted && !isDraw && (
                  <div className="h-0.5 flex">
                    <div className={`${aWin ? 'flex-1 bg-blue-500' : 'flex-1 bg-transparent'}`} />
                    <div className={`${bWin ? 'flex-1 bg-blue-500' : 'flex-1 bg-transparent'}`} />
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Phase action bar — always visible at bottom when action available */}
      {phaseAction && (
        <div className="mt-6 bg-gradient-to-r from-green-50 to-emerald-50 border-2 border-green-200 rounded-xl p-5">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <h4 className="text-sm font-bold text-green-800">{phaseAction.description}</h4>
              <p className="text-xs text-green-600 mt-0.5">点击右侧按钮推进到下一阶段</p>
            </div>
            <button
              onClick={() => advancePhase(phaseAction.target, phaseAction.confirm)}
              disabled={advancing}
              className={`${phaseAction.color} text-white px-6 py-2.5 text-sm font-bold rounded-lg disabled:opacity-50 transition-all flex items-center gap-2 shadow-sm`}
            >
              {advancing ? (
                <><svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg> 推进中...</>
              ) : (
                <>{phaseAction.label} →</>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Bottom action bar — for bulk submit */}
      {filteredMatches.some((m) => m.status !== 'completed') && (
        <div className="sticky bottom-0 mt-4 bg-white/90 backdrop-blur-sm border border-gray-200 rounded-xl shadow-lg p-4 flex items-center justify-between">
          <span className="text-sm text-gray-500">
            当前显示 {filteredMatches.filter((m) => m.status !== 'completed').length} 场待录入
          </span>
          <button
            onClick={submitAllVisible}
            disabled={savingAll}
            className="bg-blue-600 text-white px-5 py-2 text-sm font-semibold rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-all"
          >
            {savingAll ? '提交中...' : '全部提交'}
          </button>
        </div>
      )}

      {/* Event finished state */}
      {event?.status === 'finished' && (
        <div className="mt-6 bg-gray-50 border border-gray-200 rounded-xl p-5 text-center">
          <span className="text-lg">🏁</span>
          <p className="text-sm font-semibold text-gray-600 mt-1">赛事已结束</p>
        </div>
      )}
    </div>
  )
}
