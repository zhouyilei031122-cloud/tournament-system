'use client'

import { useState, useEffect, use } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

type EventCategory = 'swiss' | 'playoff' | 'knockout'

interface EventDetail {
  id: string
  name: string
  type: string
  status: string
  category?: EventCategory
  parentEventId?: string | null
  secondParentEventId?: string | null
  currentPhase: string | null
  playerCount: number
  swissRounds: number
  description: string | null
  createdAt: string
  config: {
    directQualifyCount: number
    playoffCount: number
    playoffFormat: string
    knockoutFormat: string
    allowSameTierMatch: boolean
    winPoints: number
    drawPoints: number
    lossPoints: number
  } | null
  _count: { players: number; matches: number }
}

interface ParentEvent {
  id: string
  name: string
}

const statusMap: Record<string, { label: string; color: string }> = {
  not_started: { label: '未开始', color: 'bg-gray-100 text-gray-700' },
  registration: { label: '报名中', color: 'bg-blue-100 text-blue-700' },
  importing_players: { label: '导入选手', color: 'bg-blue-100 text-blue-700' },
  draw_complete: { label: '抽签完成', color: 'bg-purple-100 text-purple-700' },
  swiss_in_progress: { label: '瑞士轮进行中', color: 'bg-yellow-100 text-yellow-700' },
  swiss_complete: { label: '瑞士轮结束', color: 'bg-orange-100 text-orange-700' },
  playoff_in_progress: { label: '附加赛进行中', color: 'bg-amber-100 text-amber-700' },
  playoff_complete: { label: '附加赛结束', color: 'bg-teal-100 text-teal-700' },
  knockout_draw: { label: '淘汰赛抽签', color: 'bg-indigo-100 text-indigo-700' },
  knockout_in_progress: { label: '淘汰赛进行中', color: 'bg-red-100 text-red-700' },
  in_progress: { label: '进行中', color: 'bg-yellow-100 text-yellow-700' },
  finished: { label: '已结束', color: 'bg-green-100 text-green-700' },
}

const typeMap: Record<string, string> = {
  pc: '端游',
  mobile: '手游',
  other: '其他',
}

const categoryMap: Record<string, { label: string; color: string }> = {
  swiss: { label: '瑞士轮', color: 'bg-blue-100 text-blue-700' },
  playoff: { label: '附加赛', color: 'bg-amber-100 text-amber-700' },
  knockout: { label: '淘汰赛', color: 'bg-purple-100 text-purple-700' },
}

// Phase definitions per category
function getPhasesForCategory(cat?: EventCategory) {
  switch (cat) {
    case 'playoff':
      return [
        { key: 'not_started', label: '创建完成' },
        { key: 'importing_players', label: '导入选手' },
        { key: 'in_progress', label: '进行中' },
        { key: 'finished', label: '已结束' },
      ]
    case 'knockout':
      return [
        { key: 'not_started', label: '创建完成' },
        { key: 'importing_players', label: '导入选手' },
        { key: 'knockout_draw', label: '抽签完成' },
        { key: 'in_progress', label: '进行中' },
        { key: 'finished', label: '已结束' },
      ]
    case 'swiss':
    default:
      return [
        { key: 'not_started', label: '创建完成' },
        { key: 'registration', label: '选手录入' },
        { key: 'draw_complete', label: '抽签完成' },
        { key: 'swiss_in_progress', label: '瑞士轮进行中' },
        { key: 'swiss_complete', label: '瑞士轮结束' },
        { key: 'finished', label: '已结束' },
      ]
  }
}

// Map current status to the correct advance API targetPhase
function getAdvanceTarget(
  currentStatus: string,
  category?: EventCategory
): { targetPhase: string; label: string } | null {
  if (category === 'playoff') {
    switch (currentStatus) {
      case 'not_started':
        return { targetPhase: 'importing_players', label: '导入选手' }
      case 'importing_players':
        return { targetPhase: 'in_progress', label: '进行中' }
      case 'in_progress':
        return { targetPhase: 'finished', label: '已结束' }
      default:
        return null
    }
  }

  if (category === 'knockout') {
    switch (currentStatus) {
      case 'not_started':
        return { targetPhase: 'importing_players', label: '导入选手' }
      case 'importing_players':
        return { targetPhase: 'knockout_draw', label: '淘汰赛抽签' }
      case 'knockout_draw':
        return { targetPhase: 'in_progress', label: '进行中' }
      case 'in_progress':
        // Knockout advancement is handled per-round in the scores page
        return null
      default:
        return null
    }
  }

  // Swiss (default)
  switch (currentStatus) {
    case 'not_started':
      return { targetPhase: 'registration', label: '选手录入' }
    case 'registration':
      // Registration → draw_complete is handled by the draw page
      return null
    case 'draw_complete':
      return { targetPhase: 'swiss_in_progress', label: '瑞士轮进行中' }
    case 'swiss_in_progress':
      return { targetPhase: 'swiss_complete', label: '瑞士轮结束' }
    case 'swiss_complete':
      return { targetPhase: 'finished', label: '已结束' }
    default:
      return null
  }
}

function getPhaseIndex(
  status: string,
  phases: { key: string; label: string }[]
): number {
  const idx = phases.findIndex((p) => p.key === status)
  return idx >= 0 ? idx : 0
}

export default function EventDetailPage({
  params,
}: {
  params: Promise<{ eventId: string }>
}) {
  const { eventId } = use(params)
  const router = useRouter()
  const [event, setEvent] = useState<EventDetail | null>(null)
  const [parentEvent, setParentEvent] = useState<ParentEvent | null>(null)
  const [secondParentEvent, setSecondParentEvent] = useState<ParentEvent | null>(null)
  const [loading, setLoading] = useState(true)
  const [advancing, setAdvancing] = useState(false)
  const [importing, setImporting] = useState(false)
  const [importMsg, setImportMsg] = useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)

  useEffect(() => {
    fetchEvent()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId])

  async function fetchEvent() {
    try {
      const res = await fetch(`/api/events/${eventId}`)
      if (!res.ok) throw new Error()
      const data = await res.json()
      setEvent(data)

      // Fetch parent event info if exists
      if (data.parentEventId) {
        try {
          const pRes = await fetch(`/api/events/${data.parentEventId}`)
          if (pRes.ok) {
            const pData = await pRes.json()
            setParentEvent({ id: pData.id, name: pData.name })
          }
        } catch {
          // ignore
        }
      }

      // Fetch second parent event info if exists (knockout)
      if (data.secondParentEventId) {
        try {
          const spRes = await fetch(`/api/events/${data.secondParentEventId}`)
          if (spRes.ok) {
            const spData = await spRes.json()
            setSecondParentEvent({ id: spData.id, name: spData.name })
          }
        } catch {
          // ignore
        }
      } else {
        setSecondParentEvent(null)
      }
    } catch {
      setEvent(null)
    } finally {
      setLoading(false)
    }
  }

  async function advancePhase() {
    if (!event) return
    const target = getAdvanceTarget(event.status, event.category)
    if (!target) return

    if (
      !confirm(`确定要将赛事推进到「${target.label}」阶段吗？`)
    )
      return

    setAdvancing(true)
    try {
      const res = await fetch(`/api/events/${eventId}/advance`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetPhase: target.targetPhase }),
      })
      if (res.ok) {
        await fetchEvent()
      } else {
        const data = await res.json()
        alert(data.error || '操作失败')
      }
    } catch {
      alert('网络错误')
    } finally {
      setAdvancing(false)
    }
  }

  async function handleImportPlayers() {
    if (!event) return
    if (event.category === 'knockout') {
      if (!event.parentEventId || !event.secondParentEventId) return
    } else {
      if (!event.parentEventId) return
    }
    if (!confirm('确定要从关联赛事导入选手吗？')) return

    setImporting(true)
    setImportMsg(null)
    try {
      let reqBody: Record<string, string>
      if (event.category === 'knockout') {
        reqBody = {
          importType: 'knockout',
          swissEventId: event.parentEventId!,
          playoffEventId: event.secondParentEventId!,
        }
      } else {
        reqBody = {
          sourceEventId: event.parentEventId!,
          importType: event.category!,
        }
      }

      const res = await fetch(`/api/events/${eventId}/import-players`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(reqBody),
      })
      if (res.ok) {
        const data = await res.json()
        setImportMsg({
          type: 'success',
          text: `导入成功${data.count ? `，共导入 ${data.count} 名选手` : ''}`,
        })
        await fetchEvent()
      } else {
        const data = await res.json()
        setImportMsg({
          type: 'error',
          text: data.error || '导入失败',
        })
      }
    } catch {
      setImportMsg({ type: 'error', text: '网络错误' })
    } finally {
      setImporting(false)
    }
  }

  async function handleKnockoutDraw(redraw = false) {
    if (!event) return
    const msg = redraw ? '确定要重新进行淘汰赛抽签吗？' : '确定要进行淘汰赛抽签吗？'
    if (!confirm(msg)) return

    try {
      const res = await fetch(`/api/events/${eventId}/knockout-draw`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ redraw }),
      })
      if (res.ok) {
        await fetchEvent()
      } else {
        const data = await res.json()
        alert(data.error || '抽签失败')
      }
    } catch {
      alert('网络错误')
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <span className="text-gray-400 text-lg">加载中...</span>
      </div>
    )
  }

  if (!event) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <p className="text-gray-500 mb-4">赛事不存在或加载失败</p>
        <Link href="/admin/events" className="text-blue-600 hover:underline">
          返回赛事列表
        </Link>
      </div>
    )
  }

  const eventCategory = event.category || 'swiss'
  const phases = getPhasesForCategory(eventCategory)
  const currentPhaseIdx = getPhaseIndex(event.status, phases)
  const st = statusMap[event.status] || {
    label: event.status,
    color: 'bg-gray-100 text-gray-700',
  }
  const catInfo = categoryMap[eventCategory] || categoryMap.swiss
  const advanceTarget = getAdvanceTarget(event.status, eventCategory)
  const isPlayoffOrKnockout = eventCategory === 'playoff' || eventCategory === 'knockout'

  return (
    <div>
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-gray-500 mb-4">
        <Link href="/admin/events" className="hover:text-blue-600">
          赛事管理
        </Link>
        <span>/</span>
        <span className="text-gray-800">{event.name}</span>
      </div>

      {/* Event info header */}
      <div className="bg-white rounded-lg shadow p-6 mb-6">
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <h2 className="text-2xl font-bold text-gray-900">{event.name}</h2>
              <span
                className={`inline-block px-2.5 py-0.5 text-xs font-medium rounded-full ${catInfo.color}`}
              >
                {catInfo.label}
              </span>
              <span
                className={`inline-block px-2.5 py-0.5 text-xs font-medium rounded-full ${st.color}`}
              >
                {st.label}
              </span>
            </div>
            <p className="text-sm text-gray-500">
              {typeMap[event.type] || event.type} · {event._count.players}/
              {event.playerCount} 选手
              {eventCategory === 'swiss' && ` · ${event.swissRounds} 轮瑞士轮`}
              {' · '}创建于{' '}
              {new Date(event.createdAt).toLocaleDateString('zh-CN')}
            </p>
            {parentEvent && eventCategory !== 'knockout' && (
              <p className="text-sm text-gray-600 mt-1">
                关联赛事：{' '}
                <Link
                  href={`/admin/events/${parentEvent.id}`}
                  className="text-blue-600 hover:underline"
                >
                  {parentEvent.name}
                </Link>
              </p>
            )}
            {eventCategory === 'knockout' && (parentEvent || secondParentEvent) && (
              <div className="text-sm text-gray-600 mt-1 space-y-0.5">
                {parentEvent && (
                  <p>
                    关联瑞士轮：{' '}
                    <Link
                      href={`/admin/events/${parentEvent.id}`}
                      className="text-blue-600 hover:underline"
                    >
                      {parentEvent.name}
                    </Link>
                  </p>
                )}
                {secondParentEvent && (
                  <p>
                    关联附加赛：{' '}
                    <Link
                      href={`/admin/events/${secondParentEvent.id}`}
                      className="text-blue-600 hover:underline"
                    >
                      {secondParentEvent.name}
                    </Link>
                  </p>
                )}
              </div>
            )}
            {event.description && (
              <p className="text-sm text-gray-600 mt-2">{event.description}</p>
            )}
          </div>
          <button
            onClick={() => router.push('/admin/events')}
            className="text-sm text-gray-400 hover:text-gray-600"
          >
            返回列表
          </button>
        </div>
      </div>

      {/* Phase progress */}
      <div className="bg-white rounded-lg shadow p-6 mb-6">
        <h3 className="text-lg font-semibold text-gray-800 mb-4">赛事阶段进度</h3>
        <div className="flex items-center overflow-x-auto pb-2">
          {phases.map((phase, idx) => {
            const isCompleted = idx < currentPhaseIdx
            const isCurrent = idx === currentPhaseIdx
            return (
              <div key={phase.key} className="flex items-center flex-shrink-0">
                {/* Step circle */}
                <div className="flex flex-col items-center">
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold border-2 ${
                      isCompleted
                        ? 'bg-green-500 border-green-500 text-white'
                        : isCurrent
                        ? 'bg-blue-600 border-blue-600 text-white'
                        : 'bg-white border-gray-300 text-gray-400'
                    }`}
                  >
                    {isCompleted ? '✓' : idx + 1}
                  </div>
                  <span
                    className={`text-xs mt-1 whitespace-nowrap ${
                      isCurrent
                        ? 'text-blue-600 font-semibold'
                        : isCompleted
                        ? 'text-green-600'
                        : 'text-gray-400'
                    }`}
                  >
                    {phase.label}
                  </span>
                </div>
                {/* Connector line */}
                {idx < phases.length - 1 && (
                  <div
                    className={`w-8 h-0.5 mx-1 mt-[-14px] ${
                      idx < currentPhaseIdx ? 'bg-green-500' : 'bg-gray-200'
                    }`}
                  />
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* Quick actions */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <Link
          href={`/admin/events/${eventId}/players`}
          className="bg-white rounded-lg shadow p-5 hover:shadow-md transition-shadow group"
        >
          <div className="text-2xl mb-2">👥</div>
          <h4 className="font-semibold text-gray-800 group-hover:text-blue-600">
            选手管理
          </h4>
          <p className="text-sm text-gray-500 mt-1">
            {event._count.players}/{event.playerCount} 已录入
          </p>
        </Link>

        {eventCategory === 'swiss' && (
          <Link
            href={`/admin/events/${eventId}/draw`}
            className="bg-white rounded-lg shadow p-5 hover:shadow-md transition-shadow group"
          >
            <div className="text-2xl mb-2">🎲</div>
            <h4 className="font-semibold text-gray-800 group-hover:text-blue-600">
              抽签管理
            </h4>
            <p className="text-sm text-gray-500 mt-1">瑞士轮抽签</p>
          </Link>
        )}

        <Link
          href={`/admin/events/${eventId}/scores`}
          className="bg-white rounded-lg shadow p-5 hover:shadow-md transition-shadow group"
        >
          <div className="text-2xl mb-2">📝</div>
          <h4 className="font-semibold text-gray-800 group-hover:text-blue-600">
            比分录入
          </h4>
          <p className="text-sm text-gray-500 mt-1">查看和录入比赛比分</p>
        </Link>

        <div className="bg-white rounded-lg shadow p-5">
          <div className="text-2xl mb-2">⚡</div>
          <h4 className="font-semibold text-gray-800 mb-2">阶段推进</h4>
          {event.status === 'finished' ? (
            <span className="text-sm text-green-600 font-medium">
              赛事已结束
            </span>
          ) : event.status === 'registration' && eventCategory === 'swiss' ? (
            <span className="text-sm text-gray-500">
              请前往抽签管理完成瑞士轮抽签
            </span>
          ) : advanceTarget ? (
            <button
              onClick={advancePhase}
              disabled={advancing}
              className="text-sm bg-blue-600 text-white px-4 py-1.5 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
            >
              {advancing
                ? '推进中...'
                : `推进到: ${advanceTarget.label}`}
            </button>
          ) : (
            <span className="text-sm text-gray-500">
              当前阶段无需手动推进
            </span>
          )}
        </div>
      </div>

      {/* Import players card - shown for playoff/knockout */}
      {isPlayoffOrKnockout &&
        ((eventCategory === 'knockout' && event.parentEventId && event.secondParentEventId) ||
         (eventCategory === 'playoff' && event.parentEventId)) && (
        <div className="bg-white rounded-lg shadow p-5 mb-6">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="font-semibold text-gray-800 text-lg mb-1">
                导入选手
              </h4>
              <p className="text-sm text-gray-500">
                {eventCategory === 'knockout'
                  ? `从瑞士轮赛事${parentEvent ? `「${parentEvent.name}」` : ''}和附加赛赛事${secondParentEvent ? `「${secondParentEvent.name}」` : ''}导入符合条件的选手`
                  : `从关联赛事${parentEvent ? `「${parentEvent.name}」` : ''}导入符合条件的选手`}
              </p>
              {importMsg && (
                <p
                  className={`text-sm mt-2 ${
                    importMsg.type === 'success'
                      ? 'text-green-600'
                      : 'text-red-600'
                  }`}
                >
                  {importMsg.text}
                </p>
              )}
            </div>
            <button
              onClick={handleImportPlayers}
              disabled={importing}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors flex-shrink-0"
            >
              {importing ? '导入中...' : '从关联赛事导入'}
            </button>
          </div>
        </div>
      )}

      {/* Knockout draw card - shown for knockout events */}
      {eventCategory === 'knockout' &&
        ['importing_players', 'knockout_draw', 'in_progress'].includes(
          event.status
        ) && (
          <div className="bg-white rounded-lg shadow p-5 mb-6">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="font-semibold text-gray-800 text-lg mb-1">
                  淘汰赛抽签
                </h4>
                <p className="text-sm text-gray-500">
                  {event.status === 'knockout_draw'
                    ? '淘汰赛已完成抽签，可以查看或重新抽签'
                    : event.status === 'in_progress'
                    ? '淘汰赛正在进行中，如需可重新抽签'
                    : '导入选手后可进行淘汰赛抽签'}
                </p>
              </div>
              <div className="flex gap-2 flex-shrink-0">
                {event.status === 'knockout_draw' ||
                event.status === 'in_progress' ? (
                  <button
                    onClick={() => handleKnockoutDraw(true)}
                    className="px-4 py-2 text-sm font-medium text-indigo-600 border border-indigo-300 rounded-lg hover:bg-indigo-50 transition-colors"
                  >
                    重新抽签
                  </button>
                ) : null}
                {event.status !== 'in_progress' && (
                  <button
                    onClick={() => handleKnockoutDraw(false)}
                    className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors"
                  >
                    {event.status === 'knockout_draw'
                      ? '查看抽签结果'
                      : '进行淘汰赛抽签'}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

      {/* Swiss-specific: Knockout draw card (old flow for swiss events that have playoff_complete) */}
      {eventCategory === 'swiss' &&
        ['playoff_complete', 'knockout_draw'].includes(event.status) && (
          <div className="bg-white rounded-lg shadow p-5 mb-6">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="font-semibold text-gray-800 text-lg mb-1">
                  淘汰赛抽签
                </h4>
                <p className="text-sm text-gray-500">
                  {event.status === 'playoff_complete'
                    ? '附加赛已结束，可以进行淘汰赛抽签'
                    : '淘汰赛已完成抽签，可以查看或重新抽签'}
                </p>
              </div>
              <Link
                href={`/admin/events/${eventId}/draw`}
                className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors"
              >
                {event.status === 'playoff_complete'
                  ? '进行淘汰赛抽签'
                  : '查看抽签结果'}
              </Link>
            </div>
          </div>
        )}

      {/* Event config details */}
      {event.config && (
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">赛事配置</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
            {eventCategory === 'swiss' && (
              <>
                <div>
                  <span className="text-gray-500">积分规则</span>
                  <p className="font-medium text-gray-800 mt-0.5">
                    胜{event.config.winPoints} / 平{event.config.drawPoints} / 负
                    {event.config.lossPoints}
                  </p>
                </div>
                <div>
                  <span className="text-gray-500">直接晋级</span>
                  <p className="font-medium text-gray-800 mt-0.5">
                    {event.config.directQualifyCount} 人
                  </p>
                </div>
                <div>
                  <span className="text-gray-500">附加赛名额</span>
                  <p className="font-medium text-gray-800 mt-0.5">
                    {event.config.playoffCount} 人
                  </p>
                </div>
              </>
            )}
            {(eventCategory === 'swiss' || eventCategory === 'playoff') && (
              <div>
                <span className="text-gray-500">附加赛赛制</span>
                <p className="font-medium text-gray-800 mt-0.5">
                  {event.config.playoffFormat === 'two_leg'
                    ? '两回合制'
                    : event.config.playoffFormat === 'bo3'
                    ? '三局两胜制 (BO3)'
                    : '单场制 (BO1)'}
                </p>
              </div>
            )}
            {(eventCategory === 'swiss' || eventCategory === 'knockout') && (
              <div>
                <span className="text-gray-500">淘汰赛赛制</span>
                <p className="font-medium text-gray-800 mt-0.5">
                  {event.config.knockoutFormat === 'two_leg'
                    ? '两回合制'
                    : event.config.knockoutFormat === 'bo3'
                    ? '三局两胜制 (BO3)'
                    : '单场制 (BO1)'}
                </p>
              </div>
            )}
            {eventCategory === 'swiss' && (
              <div>
                <span className="text-gray-500">允许同档交手</span>
                <p className="font-medium text-gray-800 mt-0.5">
                  {event.config.allowSameTierMatch ? '是' : '否'}
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
