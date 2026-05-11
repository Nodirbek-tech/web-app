import { useEffect, useState, useCallback } from 'react'
import { Users, Gift, Star, AlertTriangle, TrendingUp, CheckCircle2 } from 'lucide-react'
import { AdminPageHeader } from '@/admin/components/AdminPageHeader'
import { AdminStatCard } from '@/admin/components/AdminStatCard'
import { AdminRefreshButton } from '@/admin/components/AdminRefreshButton'
import { adminReferralsApi, AdminReferralOverview } from '../api/admin-referrals.api'

export function AdminReferralOverviewPage() {
  const [data, setData] = useState<AdminReferralOverview | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const overview = await adminReferralsApi.getOverview()
      setData(overview)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  return (
    <div className="p-6">
      <AdminPageHeader
        title="Referral Overview"
        description="Referral program performance and statistics"
        actions={<AdminRefreshButton onClick={load} loading={loading} />}
      />

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <AdminStatCard title="Total Inviters" value={data?.totalReferralUsers ?? '—'} icon={<Users size={15} />} loading={loading} />
        <AdminStatCard title="Total Invited" value={data?.totalInvited ?? '—'} icon={<Gift size={15} />} loading={loading} color="info" />
        <AdminStatCard title="Converted" value={data?.totalCompleted ?? '—'} icon={<CheckCircle2 size={15} />} loading={loading} color="success" />
        <AdminStatCard title="Stars Issued" value={data?.totalRewardStarsIssued ?? '—'} icon={<Star size={15} />} loading={loading} color="warning" />
        <AdminStatCard
          title="Conversion Rate"
          value={data ? `${data.conversionRate}%` : '—'}
          icon={<TrendingUp size={15} />}
          loading={loading}
          color="info"
        />
        <AdminStatCard
          title="Open Fraud Flags"
          value={data?.openFraudFlags ?? '—'}
          icon={<AlertTriangle size={15} />}
          loading={loading}
          color={data && data.openFraudFlags > 0 ? 'danger' : undefined}
        />
      </div>

      {data && (
        <div className="mt-6 p-5 rounded-xl border border-zinc-800 bg-zinc-900">
          <p className="text-sm font-semibold text-white mb-3">Quick Summary</p>
          <div className="grid grid-cols-2 gap-y-3 text-sm">
            <span className="text-zinc-500">Total referral users</span>
            <span className="text-white font-medium">{data.totalReferralUsers.toLocaleString()}</span>
            <span className="text-zinc-500">Total invited users</span>
            <span className="text-white font-medium">{data.totalInvited.toLocaleString()}</span>
            <span className="text-zinc-500">Completed referrals</span>
            <span className="text-emerald-400 font-medium">{data.totalCompleted.toLocaleString()}</span>
            <span className="text-zinc-500">Total bonus Stars issued</span>
            <span className="text-amber-400 font-medium">{data.totalRewardStarsIssued.toLocaleString()} Stars</span>
            <span className="text-zinc-500">Conversion rate</span>
            <span className="text-white font-medium">{data.conversionRate}%</span>
            <span className="text-zinc-500">Open fraud flags</span>
            <span className={data.openFraudFlags > 0 ? 'text-red-400 font-medium' : 'text-zinc-400 font-medium'}>
              {data.openFraudFlags}
            </span>
          </div>
        </div>
      )}
    </div>
  )
}
