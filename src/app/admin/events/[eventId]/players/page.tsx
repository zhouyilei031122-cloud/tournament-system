'use client'

import { useState, useEffect, useRef, FormEvent, use } from 'react'
import Link from 'next/link'
import * as XLSX from 'xlsx'

interface Player {
  id: string
  nickname: string
  gameId: string
  tier: number
  totalPoints: number
  played: number
  createdAt: string
}

interface EventInfo {
  id: string
  name: string
  playerCount: number
}

const tierLabels: Record<number, { label: string; color: string }> = {
  1: { label: '第1档', color: 'bg-red-100 text-red-700' },
  2: { label: '第2档', color: 'bg-orange-100 text-orange-700' },
  3: { label: '第3档', color: 'bg-blue-100 text-blue-700' },
  4: { label: '第4档', color: 'bg-green-100 text-green-700' },
}

export default function PlayersPage({
  params,
}: {
  params: Promise<{ eventId: string }>
}) {
  const { eventId } = use(params)
  const [event, setEvent] = useState<EventInfo | null>(null)
  const [players, setPlayers] = useState<Player[]>([])
  const [loading, setLoading] = useState(true)
  const [filterTier, setFilterTier] = useState<number | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)

  // Import state
  const [showImportModal, setShowImportModal] = useState(false)
  const [importPreview, setImportPreview] = useState<
    { nickname: string; gameId: string; tier: number; notes?: string }[]
  >([])
  const [importErrors, setImportErrors] = useState<string[]>([])
  const [importing, setImporting] = useState(false)
  const [importResult, setImportResult] = useState<{
    imported: number
    errors?: string[]
  } | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Form state
  const [formNickname, setFormNickname] = useState('')
  const [formGameId, setFormGameId] = useState('')
  const [formTier, setFormTier] = useState(1)

  useEffect(() => {
    fetchData()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId])

  async function fetchData() {
    setLoading(true)
    try {
      const [evtRes, plRes] = await Promise.all([
        fetch(`/api/events/${eventId}`),
        fetch(`/api/events/${eventId}/players`),
      ])
      if (evtRes.ok) {
        const evtData = await evtRes.json()
        setEvent(evtData)
      }
      if (plRes.ok) {
        const plData = await plRes.json()
        if (Array.isArray(plData)) setPlayers(plData)
      }
    } catch {
      // ignore
    } finally {
      setLoading(false)
    }
  }

  function resetForm() {
    setFormNickname('')
    setFormGameId('')
    setFormTier(1)
    setEditingId(null)
    setShowForm(false)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setSubmitting(true)

    try {
      if (editingId) {
        // Update existing player
        const res = await fetch(
          `/api/events/${eventId}/players/${editingId}`,
          {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              nickname: formNickname,
              gameId: formGameId,
              tier: formTier,
            }),
          }
        )
        if (res.ok) {
          const updated = await res.json()
          setPlayers((prev) =>
            prev.map((p) => (p.id === editingId ? updated : p))
          )
          resetForm()
        } else {
          const data = await res.json()
          alert(data.error || '更新失败')
        }
      } else {
        // Create new player
        const res = await fetch(`/api/events/${eventId}/players`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            nickname: formNickname,
            gameId: formGameId,
            tier: formTier,
          }),
        })
        if (res.ok) {
          const newPlayer = await res.json()
          setPlayers((prev) => [...prev, newPlayer])
          resetForm()
        } else {
          const data = await res.json()
          alert(data.error || '添加失败')
        }
      }
    } catch {
      alert('网络错误')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDelete(playerId: string, nickname: string) {
    if (!confirm(`确定要删除选手「${nickname}」吗？`)) return

    try {
      const res = await fetch(
        `/api/events/${eventId}/players/${playerId}`,
        { method: 'DELETE' }
      )
      if (res.ok) {
        setPlayers((prev) => prev.filter((p) => p.id !== playerId))
      } else {
        const data = await res.json()
        alert(data.error || '删除失败')
      }
    } catch {
      alert('网络错误')
    }
  }

  function startEdit(player: Player) {
    setEditingId(player.id)
    setFormNickname(player.nickname)
    setFormGameId(player.gameId)
    setFormTier(player.tier)
    setShowForm(true)
  }

  // ========== Excel Import ==========

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return

    setImportErrors([])
    setImportResult(null)

    const reader = new FileReader()
    reader.onload = (evt) => {
      try {
        const data = new Uint8Array(evt.target?.result as ArrayBuffer)
        const workbook = XLSX.read(data, { type: 'array' })
        const sheetName = workbook.SheetNames[0]
        const sheet = workbook.Sheets[sheetName]
        const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet)

        if (json.length === 0) {
          setImportErrors(['Excel 文件中没有数据'])
          setImportPreview([])
          return
        }

        const parsed: typeof importPreview = []
        const errors: string[] = []

        for (let i = 0; i < json.length; i++) {
          const row = json[i]
          const rowNum = i + 2 // Excel row (header is row 1)

          // Try multiple possible column names (Chinese & English)
          const nickname =
            String(row['昵称'] ?? row['nickname'] ?? row['选手昵称'] ?? row['姓名'] ?? row['名字'] ?? '').trim()
          const gameId =
            String(row['游戏ID'] ?? row['gameId'] ?? row['游戏id'] ?? row['ID'] ?? row['id'] ?? '').trim()
          const tierRaw = row['档位'] ?? row['tier'] ?? row['分档'] ?? ''
          const notes =
            String(row['备注'] ?? row['notes'] ?? '').trim() || undefined

          if (!nickname) {
            errors.push(`第 ${rowNum} 行：缺少昵称`)
            continue
          }
          if (!gameId) {
            errors.push(`第 ${rowNum} 行（${nickname}）：缺少游戏ID`)
            continue
          }

          // Parse tier: support "第1档", "1档", "1", 1
          let tier = 0
          const tierStr = String(tierRaw).trim()
          const tierMatch = tierStr.match(/(\d)/)
          if (tierMatch) {
            tier = parseInt(tierMatch[1], 10)
          }
          if (tier < 1 || tier > 4) {
            errors.push(`第 ${rowNum} 行（${nickname}）：档位 "${tierStr}" 无效，需为 1-4`)
            continue
          }

          parsed.push({ nickname, gameId, tier, notes })
        }

        setImportPreview(parsed)
        setImportErrors(errors)
      } catch {
        setImportErrors(['解析 Excel 文件失败，请检查文件格式'])
        setImportPreview([])
      }
    }
    reader.readAsArrayBuffer(file)

    // Reset file input so the same file can be re-selected
    e.target.value = ''
  }

  async function handleImportConfirm() {
    if (importPreview.length === 0) return

    setImporting(true)
    setImportResult(null)

    try {
      const res = await fetch(`/api/events/${eventId}/players/batch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ players: importPreview }),
      })

      const data = await res.json()

      if (res.ok) {
        setImportResult({
          imported: data.imported,
          errors: data.errors,
        })
        // Refresh player list
        await fetchData()
        // Clear preview after successful import
        setImportPreview([])
      } else {
        setImportErrors([data.error || '导入失败', ...(data.details || [])])
      }
    } catch {
      setImportErrors(['网络错误，导入失败'])
    } finally {
      setImporting(false)
    }
  }

  function closeImportModal() {
    setShowImportModal(false)
    setImportPreview([])
    setImportErrors([])
    setImportResult(null)
  }

  function handleDownloadTemplate() {
    const templateData = [
      { '昵称': 'Player1', '游戏ID': 'game_id_001', '档位': 1, '备注': '' },
      { '昵称': 'Player2', '游戏ID': 'game_id_002', '档位': 2, '备注': '' },
    ]
    const ws = XLSX.utils.json_to_sheet(templateData)
    // Set column widths
    ws['!cols'] = [{ wch: 15 }, { wch: 20 }, { wch: 8 }, { wch: 20 }]
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, '选手名单')
    XLSX.writeFile(wb, '选手导入模板.xlsx')
  }

  // Filter players
  const filteredPlayers = filterTier
    ? players.filter((p) => p.tier === filterTier)
    : players

  // Tier distribution
  const tierCounts = [1, 2, 3, 4].map((t) => ({
    tier: t,
    count: players.filter((p) => p.tier === t).length,
  }))

  return (
    <div>
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-gray-500 mb-4">
        <Link href="/admin/events" className="hover:text-blue-600">
          赛事管理
        </Link>
        <span>/</span>
        <Link href={`/admin/events/${eventId}`} className="hover:text-blue-600">
          {event?.name || '...'}
        </Link>
        <span>/</span>
        <span className="text-gray-800">选手管理</span>
      </div>

      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold text-gray-900">
          选手管理
          {event && (
            <span className="text-lg font-normal text-gray-500 ml-2">
              - {event.name}
            </span>
          )}
        </h2>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowImportModal(true)}
            className="bg-green-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-green-700 transition-colors flex items-center gap-2"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M9 19l3 3m0 0l3-3m-3 3V10" />
            </svg>
            Excel 导入
          </button>
          <button
            onClick={() => {
              resetForm()
              setShowForm(!showForm)
            }}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors"
          >
            {showForm ? '取消' : '添加选手'}
          </button>
        </div>
      </div>

      {/* Tier distribution */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        {tierCounts.map(({ tier, count }) => {
          const t = tierLabels[tier]
          return (
            <div key={tier} className="bg-white rounded-lg shadow p-4">
              <span
                className={`inline-block px-2 py-0.5 text-xs font-medium rounded ${t.color}`}
              >
                {t.label}
              </span>
              <p className="text-2xl font-bold text-gray-900 mt-1">{count} 人</p>
            </div>
          )
        })}
      </div>

      {/* Balance warning */}
      {players.length > 0 && (() => {
        const counts = tierCounts.map(tc => tc.count)
        const max = Math.max(...counts)
        const min = Math.min(...counts.filter(c => c > 0))
        if (max > 0 && min > 0 && max / min > 2) {
          return (
            <div className="bg-yellow-50 border border-yellow-200 text-yellow-700 text-sm px-4 py-3 rounded-lg mb-4">
              档位分布不均衡，建议调整选手档位以确保抽签公平性。
            </div>
          )
        }
        return null
      })()}

      {/* Add/Edit form */}
      {showForm && (
        <div className="bg-white rounded-lg shadow p-6 mb-6">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">
            {editingId ? '编辑选手' : '添加选手'}
          </h3>
          <form onSubmit={handleSubmit} className="flex items-end gap-4 flex-wrap">
            <div className="flex-1 min-w-[160px]">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                昵称 <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={formNickname}
                onChange={(e) => setFormNickname(e.target.value)}
                required
                placeholder="选手昵称"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
              />
            </div>
            <div className="flex-1 min-w-[160px]">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                游戏ID <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={formGameId}
                onChange={(e) => setFormGameId(e.target.value)}
                required
                placeholder="游戏内ID"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
              />
            </div>
            <div className="w-32">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                档位 <span className="text-red-500">*</span>
              </label>
              <select
                value={formTier}
                onChange={(e) => setFormTier(parseInt(e.target.value))}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
              >
                <option value={1}>第1档</option>
                <option value={2}>第2档</option>
                <option value={3}>第3档</option>
                <option value={4}>第4档</option>
              </select>
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="bg-blue-600 text-white px-5 py-2 rounded-lg font-medium hover:bg-blue-700 disabled:opacity-50 transition-colors"
            >
              {submitting
                ? '提交中...'
                : editingId
                ? '保存修改'
                : '添加'}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="px-4 py-2 text-gray-500 hover:text-gray-700"
              >
                取消编辑
              </button>
            )}
          </form>
        </div>
      )}

      {/* Filter tabs */}
      <div className="flex gap-2 mb-4">
        <button
          onClick={() => setFilterTier(null)}
          className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-colors ${
            filterTier === null
              ? 'bg-blue-600 text-white'
              : 'bg-white text-gray-600 hover:bg-gray-100'
          }`}
        >
          全部 ({players.length})
        </button>
        {[1, 2, 3, 4].map((t) => {
          const count = players.filter((p) => p.tier === t).length
          return (
            <button
              key={t}
              onClick={() => setFilterTier(t)}
              className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                filterTier === t
                  ? 'bg-blue-600 text-white'
                  : 'bg-white text-gray-600 hover:bg-gray-100'
              }`}
            >
              第{t}档 ({count})
            </button>
          )
        })}
      </div>

      {/* Player table */}
      <div className="bg-white rounded-lg shadow overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-gray-400">加载中...</div>
        ) : filteredPlayers.length === 0 ? (
          <div className="p-12 text-center text-gray-400">
            {players.length === 0 ? '暂无选手，请点击"添加选手"' : '当前筛选无结果'}
          </div>
        ) : (
          <table className="w-full text-left">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                <th className="px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
                  编号
                </th>
                <th className="px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
                  昵称
                </th>
                <th className="px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
                  游戏ID
                </th>
                <th className="px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
                  档位
                </th>
                <th className="px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider text-right">
                  操作
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredPlayers.map((player, idx) => {
                const t = tierLabels[player.tier] || {
                  label: `第${player.tier}档`,
                  color: 'bg-gray-100 text-gray-700',
                }
                return (
                  <tr key={player.id} className="hover:bg-gray-50">
                    <td className="px-6 py-3 text-sm text-gray-500">
                      {idx + 1}
                    </td>
                    <td className="px-6 py-3 text-sm font-medium text-gray-900">
                      {player.nickname}
                    </td>
                    <td className="px-6 py-3 text-sm text-gray-600">
                      {player.gameId}
                    </td>
                    <td className="px-6 py-3">
                      <span
                        className={`inline-block px-2 py-0.5 text-xs font-medium rounded ${t.color}`}
                      >
                        {t.label}
                      </span>
                    </td>
                    <td className="px-6 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => startEdit(player)}
                          className="text-sm text-blue-600 hover:text-blue-800"
                        >
                          编辑
                        </button>
                        <button
                          onClick={() =>
                            handleDelete(player.id, player.nickname)
                          }
                          className="text-sm text-red-500 hover:text-red-700"
                        >
                          删除
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Summary */}
      {!loading && (
        <div className="mt-4 text-sm text-gray-500">
          共 {players.length} 名选手
          {event && ` / 目标 ${event.playerCount} 人`}
        </div>
      )}

      {/* ========== Excel Import Modal ========== */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-black/50"
            onClick={closeImportModal}
          />
          {/* Modal content */}
          <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-3xl max-h-[85vh] flex flex-col mx-4">
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
              <h3 className="text-lg font-bold text-gray-900">
                Excel 批量导入选手
              </h3>
              <button
                onClick={closeImportModal}
                className="text-gray-400 hover:text-gray-600 text-2xl leading-none"
              >
                &times;
              </button>
            </div>

            {/* Body */}
            <div className="px-6 py-5 overflow-y-auto flex-1">
              {/* Step 1: Upload */}
              {!importResult && (
                <>
                  <div className="mb-5">
                    <p className="text-sm text-gray-600 mb-3">
                      上传包含选手信息的 Excel 文件（.xlsx / .xls / .csv），系统会自动识别以下列名：
                    </p>
                    <div className="bg-gray-50 rounded-lg p-4 text-sm">
                      <table className="w-full">
                        <thead>
                          <tr className="text-left text-gray-500">
                            <th className="pb-2 font-medium">列名</th>
                            <th className="pb-2 font-medium">必填</th>
                            <th className="pb-2 font-medium">说明</th>
                          </tr>
                        </thead>
                        <tbody className="text-gray-700">
                          <tr>
                            <td className="py-1"><code className="bg-gray-200 px-1.5 py-0.5 rounded text-xs">昵称</code></td>
                            <td className="py-1"><span className="text-red-500">*</span></td>
                            <td className="py-1 text-gray-500">选手显示名称</td>
                          </tr>
                          <tr>
                            <td className="py-1"><code className="bg-gray-200 px-1.5 py-0.5 rounded text-xs">游戏ID</code></td>
                            <td className="py-1"><span className="text-red-500">*</span></td>
                            <td className="py-1 text-gray-500">游戏内唯一标识</td>
                          </tr>
                          <tr>
                            <td className="py-1"><code className="bg-gray-200 px-1.5 py-0.5 rounded text-xs">档位</code></td>
                            <td className="py-1"><span className="text-red-500">*</span></td>
                            <td className="py-1 text-gray-500">1-4 的数字，或 &quot;第1档&quot; 格式</td>
                          </tr>
                          <tr>
                            <td className="py-1"><code className="bg-gray-200 px-1.5 py-0.5 rounded text-xs">备注</code></td>
                            <td className="py-1 text-gray-400">-</td>
                            <td className="py-1 text-gray-500">可选备注信息</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 mb-5">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".xlsx,.xls,.csv"
                      onChange={handleFileSelect}
                      className="hidden"
                    />
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      className="bg-blue-600 text-white px-5 py-2.5 rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors flex items-center gap-2"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                      </svg>
                      选择文件
                    </button>
                    <button
                      onClick={handleDownloadTemplate}
                      className="text-blue-600 hover:text-blue-800 text-sm font-medium underline underline-offset-2"
                    >
                      下载导入模板
                    </button>
                  </div>
                </>
              )}

              {/* Import Errors */}
              {importErrors.length > 0 && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-5">
                  <p className="text-sm font-medium text-red-700 mb-2">
                    解析问题（以下行已跳过）：
                  </p>
                  <ul className="text-sm text-red-600 space-y-1 max-h-32 overflow-y-auto">
                    {importErrors.map((err, i) => (
                      <li key={i}>- {err}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Preview table */}
              {importPreview.length > 0 && !importResult && (
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <p className="text-sm font-medium text-gray-700">
                      预览：共识别到 <span className="text-blue-600 font-bold">{importPreview.length}</span> 名选手
                    </p>
                    <div className="flex gap-3 text-xs text-gray-500">
                      {[1, 2, 3, 4].map((t) => {
                        const c = importPreview.filter((p) => p.tier === t).length
                        return c > 0 ? (
                          <span key={t}>
                            <span className={`inline-block w-2 h-2 rounded-full mr-1 ${
                              t === 1 ? 'bg-red-400' : t === 2 ? 'bg-orange-400' : t === 3 ? 'bg-blue-400' : 'bg-green-400'
                            }`} />
                            第{t}档: {c}人
                          </span>
                        ) : null
                      })}
                    </div>
                  </div>
                  <div className="border border-gray-200 rounded-lg overflow-hidden max-h-64 overflow-y-auto">
                    <table className="w-full text-sm text-left">
                      <thead className="bg-gray-50 sticky top-0">
                        <tr>
                          <th className="px-4 py-2 text-xs font-medium text-gray-500">#</th>
                          <th className="px-4 py-2 text-xs font-medium text-gray-500">昵称</th>
                          <th className="px-4 py-2 text-xs font-medium text-gray-500">游戏ID</th>
                          <th className="px-4 py-2 text-xs font-medium text-gray-500">档位</th>
                          <th className="px-4 py-2 text-xs font-medium text-gray-500">备注</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {importPreview.map((p, i) => {
                          const t = tierLabels[p.tier]
                          return (
                            <tr key={i} className="hover:bg-gray-50">
                              <td className="px-4 py-2 text-gray-400">{i + 1}</td>
                              <td className="px-4 py-2 font-medium text-gray-900">{p.nickname}</td>
                              <td className="px-4 py-2 text-gray-600">{p.gameId}</td>
                              <td className="px-4 py-2">
                                <span className={`inline-block px-2 py-0.5 text-xs font-medium rounded ${t?.color || 'bg-gray-100 text-gray-700'}`}>
                                  {t?.label || `第${p.tier}档`}
                                </span>
                              </td>
                              <td className="px-4 py-2 text-gray-400">{p.notes || '-'}</td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Import Result */}
              {importResult && (
                <div className="bg-green-50 border border-green-200 rounded-lg p-5 text-center">
                  <svg className="w-12 h-12 text-green-500 mx-auto mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <p className="text-lg font-semibold text-green-800">
                    成功导入 {importResult.imported} 名选手
                  </p>
                  {importResult.errors && importResult.errors.length > 0 && (
                    <p className="text-sm text-yellow-600 mt-2">
                      有 {importResult.errors.length} 条数据跳过
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-200 bg-gray-50 rounded-b-xl">
              {importResult ? (
                <button
                  onClick={closeImportModal}
                  className="bg-blue-600 text-white px-5 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors"
                >
                  完成
                </button>
              ) : (
                <>
                  <button
                    onClick={closeImportModal}
                    className="px-5 py-2 text-sm text-gray-600 hover:text-gray-800 rounded-lg hover:bg-gray-100 transition-colors"
                  >
                    取消
                  </button>
                  <button
                    onClick={handleImportConfirm}
                    disabled={importPreview.length === 0 || importing}
                    className="bg-green-600 text-white px-5 py-2 rounded-lg text-sm font-medium hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
                  >
                    {importing ? (
                      <>
                        <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                        </svg>
                        导入中...
                      </>
                    ) : (
                      <>确认导入 {importPreview.length} 名选手</>
                    )}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
