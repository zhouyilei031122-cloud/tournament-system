'use client'

import { useState, FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

export default function NewEventPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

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

  function updateField(field: string, value: string | number | boolean) {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const res = await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })

      if (!res.ok) {
        const data = await res.json()
        setError(data.error || '创建失败')
        return
      }

      router.push('/admin/events')
    } catch {
      setError('网络错误，请重试')
    } finally {
      setLoading(false)
    }
  }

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
                placeholder="例如：2026 春季赛"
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
            </div>
          </div>
        </div>

        {/* Scoring rules */}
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

        {/* Qualification & format */}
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
                  <option value="single">单场制</option>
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
                  <option value="single">单场制</option>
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
