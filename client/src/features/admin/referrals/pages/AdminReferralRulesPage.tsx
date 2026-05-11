import { useEffect, useState, useCallback } from 'react'
import { Plus, Pencil, Trash2, Check, X } from 'lucide-react'
import { AdminPageHeader } from '@/admin/components/AdminPageHeader'
import { AdminRefreshButton } from '@/admin/components/AdminRefreshButton'
import { adminReferralsApi, AdminReferralRule } from '../api/admin-referrals.api'
import { toast } from 'sonner'

export function AdminReferralRulesPage() {
  const [rules, setRules] = useState<AdminReferralRule[]>([])
  const [loading, setLoading] = useState(true)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editValues, setEditValues] = useState<Partial<AdminReferralRule>>({})
  const [deleting, setDeleting] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await adminReferralsApi.getRules()
      setRules(data)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const handleToggleActive = async (rule: AdminReferralRule) => {
    try {
      await adminReferralsApi.updateRule(rule.id, { isActive: !rule.isActive })
      toast.success(`Rule ${rule.isActive ? 'disabled' : 'enabled'}`)
      load()
    } catch {
      toast.error('Failed to update rule')
    }
  }

  const handleSaveEdit = async (id: string) => {
    try {
      await adminReferralsApi.updateRule(id, editValues)
      toast.success('Rule updated')
      setEditingId(null)
      load()
    } catch {
      toast.error('Failed to update rule')
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this rule?')) return
    setDeleting(id)
    try {
      await adminReferralsApi.deleteRule(id)
      toast.success('Rule deleted')
      load()
    } catch {
      toast.error('Failed to delete rule')
    } finally {
      setDeleting(null)
    }
  }

  return (
    <div className="p-6">
      <AdminPageHeader
        title="Referral Rules"
        description="Configure reward rules for the referral program"
        actions={<AdminRefreshButton onClick={load} loading={loading} />}
      />

      <div className="rounded-xl border border-zinc-800 bg-zinc-900 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-zinc-800">
                <th className="px-4 py-3 text-left text-xs font-semibold text-zinc-500 uppercase tracking-wider">Name</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-zinc-500 uppercase tracking-wider">Product</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-zinc-500 uppercase tracking-wider">Min Stars</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-zinc-500 uppercase tracking-wider">Reward Stars</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-zinc-500 uppercase tracking-wider">Mode</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-zinc-500 uppercase tracking-wider">Priority</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-zinc-500 uppercase tracking-wider">Active</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-zinc-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800">
              {loading ? (
                <tr><td colSpan={8} className="px-4 py-8 text-center text-zinc-600 text-sm">Loading…</td></tr>
              ) : rules.length === 0 ? (
                <tr><td colSpan={8} className="px-4 py-8 text-center text-zinc-600 text-sm">No rules configured</td></tr>
              ) : rules.map((rule) => (
                <tr key={rule.id} className="hover:bg-zinc-800/40 transition-colors">
                  {editingId === rule.id ? (
                    <>
                      <td className="px-4 py-2"><input value={editValues.name ?? rule.name} onChange={e => setEditValues(v => ({ ...v, name: e.target.value }))} className="w-full bg-zinc-800 text-white text-sm px-2 py-1 rounded-lg border border-zinc-700" /></td>
                      <td className="px-4 py-2 text-zinc-400 text-xs">{rule.productType}</td>
                      <td className="px-4 py-2"><input type="number" value={editValues.minStarsAmount ?? rule.minStarsAmount ?? ''} onChange={e => setEditValues(v => ({ ...v, minStarsAmount: parseInt(e.target.value) || undefined }))} className="w-20 bg-zinc-800 text-white text-sm px-2 py-1 rounded-lg border border-zinc-700" /></td>
                      <td className="px-4 py-2"><input type="number" value={editValues.rewardStars ?? rule.rewardStars} onChange={e => setEditValues(v => ({ ...v, rewardStars: parseInt(e.target.value) || 0 }))} className="w-20 bg-zinc-800 text-white text-sm px-2 py-1 rounded-lg border border-zinc-700" /></td>
                      <td className="px-4 py-2 text-zinc-400 text-xs">{rule.rewardMode}</td>
                      <td className="px-4 py-2"><input type="number" value={editValues.priority ?? rule.priority} onChange={e => setEditValues(v => ({ ...v, priority: parseInt(e.target.value) || 0 }))} className="w-16 bg-zinc-800 text-white text-sm px-2 py-1 rounded-lg border border-zinc-700" /></td>
                      <td className="px-4 py-2 text-zinc-400 text-xs">{rule.isActive ? 'Yes' : 'No'}</td>
                      <td className="px-4 py-2">
                        <div className="flex gap-1">
                          <button onClick={() => handleSaveEdit(rule.id)} className="p-1.5 rounded bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30"><Check size={12} /></button>
                          <button onClick={() => setEditingId(null)} className="p-1.5 rounded bg-zinc-700 text-zinc-400 hover:bg-zinc-600"><X size={12} /></button>
                        </div>
                      </td>
                    </>
                  ) : (
                    <>
                      <td className="px-4 py-3 text-zinc-200 font-medium">{rule.name}</td>
                      <td className="px-4 py-3 text-xs text-zinc-400">{rule.productType === 'TELEGRAM_STARS' ? '⭐ Stars' : '👑 Premium'}</td>
                      <td className="px-4 py-3 text-zinc-300">{rule.minStarsAmount ?? '—'}</td>
                      <td className="px-4 py-3 text-amber-400 font-semibold">{rule.rewardStars}</td>
                      <td className="px-4 py-3 text-xs text-zinc-400">{rule.rewardMode}</td>
                      <td className="px-4 py-3 text-zinc-400">{rule.priority}</td>
                      <td className="px-4 py-3">
                        <button onClick={() => handleToggleActive(rule)} className={`text-xs font-medium px-2 py-0.5 rounded-full ${rule.isActive ? 'bg-emerald-500/10 text-emerald-400' : 'bg-zinc-700 text-zinc-500'}`}>
                          {rule.isActive ? 'Active' : 'Disabled'}
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1">
                          <button onClick={() => { setEditingId(rule.id); setEditValues({}) }} className="p-1.5 rounded bg-zinc-800 text-zinc-400 hover:bg-zinc-700"><Pencil size={12} /></button>
                          <button disabled={deleting === rule.id} onClick={() => handleDelete(rule.id)} className="p-1.5 rounded bg-zinc-800 text-zinc-400 hover:bg-red-500/20 hover:text-red-400 disabled:opacity-50"><Trash2 size={12} /></button>
                        </div>
                      </td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
