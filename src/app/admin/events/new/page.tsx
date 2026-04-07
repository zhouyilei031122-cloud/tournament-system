'use client'

import { useState, useEffect, FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

type EventCategory = 'swiss' | 'playoff' | 'knockout'

interface ParentEventOption {
  id: string
  name: string
  status: string
  category?: string
}

const categoryOptions: { value: EventCategory; label: string; desc: string }[] = [
  { value: 'swiss', label: '瑞士轮小组赛', desc: '标准瑞士轮赛制，含抽签、积分和晋级' },
  { value: 'playoff', label: '附加赛', desc: '从瑞士轮赛事导入选手进行附加赛' },
  { value: 'knockout', label: '淘汰赛', desc: '从附加赛导入选手进行淘汰赛' },
]

export default function NewEventPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [category, setCategory] = useState<EventCategory>('swiss')
  const [parentEventId, setParentEventId] = useState('')
  const [secondParentEventId, setSecondParentEventId] = useState('')
  const [parentEvents, setParentEvents] = useState<ParentEventOption[]>([])
  const [swissParentEvents, setSwissParentEvents] = useState<ParentEventOption[]>([])
  const [playoffParentEvents, setPlayoffParentEvents] = useState<ParentEventOption[]>([])
  const [loadingParents, setLoadingParents] = useState(false)

  const [form, setForm] = useState({
    name: '',
    type: 'pc',
    description: '',
    playerCount: 32,
    swissRounds: 8,
    winPoints: 3,
    drawPoints: 1,
    lossPoints: 0,
    directQualifyCount: 8,
    playoffCount: 16,
    playoffFormat: 'two_leg',
    knockoutFormat: 'single',
    allowSameTierMatch: true,
  })

  // Fetch parent events when category changes to playoff or knockout
  useEffect(() => {
    if (category === 'swiss') {
      setParentEvents([])
      setSwissParentEvents([])
      setPlayoffParentEvents([])
      setParentEventId('')
      setSecondParentEventId('')
      return
    }

    async function fetchParentEvents() {
      setLoadingParents(true)
      try {
        const res = await fetch('/api/events')
        if (!res.ok) return
        const data: ParentEventOption[] = await res.json()
        if (!Array.isArray(data)) return

        if (category === 'playoff') {
          // Show swiss events that are finished or swiss_complete
          const filtered = data.filter(
            (e) =>
              (e.category === 'swiss' || !e.category) &&
              ['swiss_complete', 'finished'].includes(e.status)
          )
          setParentEvents(filtered)
          setSwissParentEvents([])
          setPlayoffParentEvents([])
        } else {
          // knockout: show BOTH swiss events and playoff events
          const swissFiltered = data.filter(
            (e) =>
              (e.category === 'swiss' || !e.category) &&
              ['swiss_complete', 'finished'].includes(e.status)
          )
          const playoffFiltered = data.filter(
            (e) => e.category === 'playoff' && e.status === 'finished'
          )
          setParentEvents([])
          setSwissParentEvents(swissFiltered)
          setPlayoffParentEvents(playoffFiltered)
        }
        setParentEventId('')
        setSecondParentEventId('')
      } catch {
        setParentEvents([])
        setSwissParentEvents([])
        setPlayoffParentEvents([])
      } finally {
        setLoadingParents(false)
      }
    }

    fetchParentEvents()
  }, [category])

  function updateField(field: string, value: string | number | boolean) {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')

    if (category === 'playoff' && !parentEventId) {
      setError('请选择关联瑞士轮赛事')
      return
    }
    if (category === 'knockout' && (!parentEventId || !secondParentEventId)) {
      setError('淘汰赛需要同时选择关联瑞士轮赛事和关联附加赛赛事')
      return
    }

    setLoading(true)

    try {
      const body: Record<string, unknown> = {
        ...form,
        category,
      }
      if (parentEventId) {
        body.parentEventId = parentEventId
      }
      if (secondParentEventId) {
        body.secondParentEventId = secondParentEventId
      }

      const res = await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })

      if (!res.ok) {
        const data = await res.json()
        setError(data.error || '创建失败')
        return
      }

      const created = await res.json()
      // Redirect to event detail page where they can import players
      router.push(`/admin/events/${created.id}`)
    } catch {
      setError('网络错误，请重试')
    } finally {
      setLoading(false)
    }
  }

  const isSwiss = category === 'swiss'
  const needsParent = category === 'playoff' || category === 'knockout'

  return (
    <div className="max-w-3xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <Link
          href="/admin/events"
          className="text-gray-400 hover:text-gray-600 transition-colors"
        >
          ← 返回
        </Link>
        <h2 className="text-2xl font-bold text-gray-900">创建赛事</h2>
      </div>

      <form onSubmit={handleSubmit}>
        {/* Category selector */}
        <div className="bg-white rounded-lg shadow p-6 mb-6">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">赛事类别</h3>
          <div className="grid grid-cols-3 gap-3">
            {categoryOptions.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setCategory(opt.value)}
                className={`p-4 rounded-lg border-2 text-left transition-all ${
                  category === opt.value
                    ? 'border-blue-500 bg-blue-50'
                    : 'border-gray-200 hover:border-gray-300 bg-white'
                }`}
              >
                <div
                  className={`text-sm font-semibold ${
                    category === opt.value ? 'text-blue-700' : 'text-gray-800'
                  }`}
                >
                  {opt.label}
                </div>
                <div className="text-xs text-gray-500 mt-1">{opt.desc}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Parent event selector */}
        {needsParent && category === 'playoff' && (
          <div className="bg-white rounded-lg shadow p-6 mb-6">
            <h3 className="text-lg font-semibold text-gray-800 mb-4">
              关联赛事 <span className="text-red-500">*</span>
            </h3>
            <p className="text-sm text-gray-500 mb-3">
              选择已完成瑞士轮的赛事，创建后可从该赛事导入选手
            </p>
            {loadingParents ? (
              <div className="text-sm text-gray-400 py-2">加载赛事列表...</div>
            ) : parentEvents.length === 0 ? (
              <div className="text-sm text-amber-600 bg-amber-50 px-4 py-3 rounded-lg">
                暂无已完成瑞士轮的赛事可供关联
              </div>
            ) : (
              <select
                value={parentEventId}
                onChange={(e) => setParentEventId(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
              >
                <option value="">-- 请选择关联赛事 --</option>
                {parentEvents.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.name}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}

        {/* Knockout: dual parent event selectors */}
        {needsParent && category === 'knockout' && (
          <div className="bg-white rounded-lg shadow p-6 mb-6">
            <h3 className="text-lg font-semibold text-gray-800 mb-4">
              关联赛事 <span className="text-red-500">*</span>
            </h3>
            <p className="text-sm text-gray-500 mb-3">
              淘汰赛需要同时关联瑞士轮赛事（直接晋级选手）和附加赛赛事（附加赛晋级选手）
            </p>
            {loadingParents ? (
              <div className="text-sm text-gray-400 py-2">加载赛事列表...</div>
            ) : (
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    关联瑞士轮赛事 <span className="text-red-500">*</span>
                  </label>
                  {swissParentEvents.length === 0 ? (
                    <div className="text-sm text-amber-600 bg-amber-50 px-4 py-3 rounded-lg">
                      暂无已完成瑞士轮的赛事可供关联
                    </div>
                  ) : (
                    <select
                      value={parentEventId}
                      onChange={(e) => setParentEventId(e.target.value)}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                    >
                      <option value="">-- 请选择瑞士轮赛事 --</option>
                      {swissParentEvents.map((ev) => (
                        <option key={ev.id} value={ev.id}>
                          {ev.name}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    关联附加赛赛事 <span className="text-red-500">*</span>
                  </label>
                  {playoffParentEvents.length === 0 ? (
                    <div className="text-sm text-amber-600 bg-amber-50 px-4 py-3 rounded-lg">
                      暂无已完成的附加赛可供关联
                    </div>
                  ) : (
                    <select
                      value={secondParentEventId}
                      onChange={(e) => setSecondParentEventId(e.target.value)}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                    >
                      <option value="">-- 请选择附加赛赛事 --</option>
                      {playoffParentEvents.map((ev) => (
                        <option key={ev.id} value={ev.id}>
                          {ev.name}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Basic info */}
        <div className="bg-white rounded-lg shadow p-6 mb-6">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">基本信息</h3>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                赛事名称 <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => updateField('name', e.target.value)}
                required
                placeholder={
                  isSwiss
                    ? '例如：2026 春季赛 - 瑞士轮'
                    : category === 'playoff'
                    ? '例如：2026 春季赛 - 附加赛'
                    : '例如：2026 春季赛 - 淘汰赛'
                }
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                赛事类型 <span className="text-red-500">*</span>
              </label>
              <select
                value={form.type}
                onChange={(e) => updateField('type', e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
              >
                <option value="pc">端游</option>
                <option value="mobile">手游</option>
                <option value="other">其他</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                赛事简介
              </label>
              <textarea
                value={form.description}
                onChange={(e) => updateField('description', e.target.value)}
                rows={3}
                placeholder="赛事介绍（选填）"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none resize-y"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  参赛人数 <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  value={form.playerCount}
                  onChange={(e) =>
                    updateField('playerCount', parseInt(e.target.value) || 0)
                  }
                  required
                  min={2}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                />
              </div>
              {isSwiss && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    瑞士轮轮次 <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    value={form.swissRounds}
                    onChange={(e) =>
                      updateField('swissRounds', parseInt(e.target.value) || 0)
                    }
                    required
                    min={1}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                  />
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Scoring rules - Swiss only */}
        {isSwiss && (
          <div className="bg-white rounded-lg shadow p-6 mb-6">
            <h3 className="text-lg font-semibold text-gray-800 mb-4">积分规则</h3>
            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  胜场积分
                </label>
                <input
                  type="number"
                  value={form.winPoints}
                  onChange={(e) =>
                    updateField('winPoints', parseInt(e.target.value) || 0)
                  }
                  min={0}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  平场积分
                </label>
                <input
                  type="number"
                  value={form.drawPoints}
                  onChange={(e) =>
                    updateField('drawPoints', parseInt(e.target.value) || 0)
                  }
                  min={0}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  负场积分
                </label>
                <input
                  type="number"
                  value={form.lossPoints}
                  onChange={(e) =>
                    updateField('lossPoints', parseInt(e.target.value) || 0)
                  }
                  min={0}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                />
              </div>
            </div>
          </div>
        )}

        {/* Qualification & format - Swiss only */}
        {isSwiss && (
          <div className="bg-white rounded-lg shadow p-6 mb-6">
            <h3 className="text-lg font-semibold text-gray-800 mb-4">
              晋级与赛制设置
            </h3>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    直接晋级名额
                  </label>
                  <input
                    type="number"
                    value={form.directQualifyCount}
                    onChange={(e) =>
                      updateField(
                        'directQualifyCount',
                        parseInt(e.target.value) || 0
                      )
                    }
                    min={0}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    附加赛名额
                  </label>
                  <input
                    type="number"
                    value={form.playoffCount}
                    onChange={(e) =>
                      updateField('playoffCount', parseInt(e.target.value) || 0)
                    }
                    min={0}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    附加赛赛制
                  </label>
                  <select
                    value={form.playoffFormat}
                    onChange={(e) => updateField('playoffFormat', e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                  >
                    <option value="single">单场制 (BO1)</option>
                    <option value="bo3">三局两胜制 (BO3)</option>
                    <option value="two_leg">两回合制</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    淘汰赛赛制
                  </label>
                  <select
                    value={form.knockoutFormat}
                    onChange={(e) => updateField('knockoutFormat', e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                  >
                    <option value="single">单场制 (BO1)</option>
                    <option value="bo3">三局两胜制 (BO3)</option>
                    <option value="two_leg">两回合制</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <input
                  id="allowSameTier"
                  type="checkbox"
                  checked={form.allowSameTierMatch}
                  onChange={(e) =>
                    updateField('allowSameTierMatch', e.target.checked)
                  }
                  className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                />
                <label
                  htmlFor="allowSameTier"
                  className="text-sm font-medium text-gray-700"
                >
                  是否允许同档交手
                </label>
              </div>
            </div>
          </div>
        )}

        {/* Format settings - Playoff / Knockout */}
        {!isSwiss && (
          <div className="bg-white rounded-lg shadow p-6 mb-6">
            <h3 className="text-lg font-semibold text-gray-800 mb-4">赛制设置</h3>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {category === 'playoff' ? '附加赛赛制' : '淘汰赛赛制'}
              </label>
              <select
                value={
                  category === 'playoff' ? form.playoffFormat : form.knockoutFormat
                }
                onChange={(e) =>
                  updateField(
                    category === 'playoff' ? 'playoffFormat' : 'knockoutFormat',
                    e.target.value
                  )
                }
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
              >
                <option value="single">单场制 (BO1)</option>
                <option value="bo3">三局两胜制 (BO3)</option>
                <option value="two_leg">两回合制</option>
              </select>
            </div>
          </div>
        )}

        {/* Error + Submit */}
        {error && (
          <div className="bg-red-50 text-red-600 text-sm px-4 py-3 rounded-lg mb-4">
            {error}
          </div>
        )}

        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={loading}
            className="bg-blue-600 text-white px-6 py-2.5 rounded-lg font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {loading ? '创建中...' : '创建赛事'}
          </button>
          <Link
            href="/admin/events"
            className="px-6 py-2.5 text-gray-600 hover:text-gray-800 transition-colors"
          >
            取消
          </Link>
        </div>
      </form>
    </div>
  )
}
