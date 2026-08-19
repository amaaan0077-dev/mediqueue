'use client'
import { useEffect, useState, useCallback } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { motion, AnimatePresence } from 'framer-motion'
import { createClient } from '@/lib/supabase/client'
import type { Token, QueueStatus } from '@/lib/types'
import toast from 'react-hot-toast'
import {
  ArrowLeft, Clock, Users, Hash, AlertTriangle,
  RefreshCw, CheckCircle, XCircle, Loader2, Bell, Zap
} from 'lucide-react'

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string; icon: React.ElementType }> = {
  waiting:        { label: 'Waiting',        color: 'var(--amber-400)',   bg: 'hsl(38 92% 58% / .1)', icon: Clock },
  called:         { label: 'Called!',        color: 'var(--brand-400)',   bg: 'hsl(210 88% 45% / .1)', icon: Bell },
  serving:        { label: 'Being Served',   color: 'var(--emerald-400)', bg: 'hsl(152 75% 50% / .1)', icon: CheckCircle },
  done:           { label: 'Done',           color: 'var(--text-muted)',  bg: 'var(--surface-2)', icon: CheckCircle },
  no_show:        { label: 'No Show',        color: 'var(--rose-500)',    bg: 'hsl(350 89% 60% / .1)', icon: XCircle },
  cancelled:      { label: 'Cancelled',      color: 'var(--rose-500)',    bg: 'hsl(350 89% 60% / .1)', icon: XCircle },
  pending_return: { label: 'Pending Return', color: 'var(--amber-400)',   bg: 'hsl(38 92% 58% / .1)', icon: RefreshCw },
}

export default function TokenTrackingPage() {
  const { tokenId } = useParams<{ tokenId: string }>()
  const router = useRouter()
  const supabase = createClient()

  const [token, setToken] = useState<Token | null>(null)
  const [queue, setQueue] = useState<QueueStatus | null>(null)
  const [allWaiting, setAllWaiting] = useState<{ token_number: number; status: string }[]>([])
  const [loading, setLoading] = useState(true)
  const [cancelling, setCancelling] = useState(false)
  const [returnTimer, setReturnTimer] = useState<number | null>(null)

  const fetchToken = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { router.push('/login'); return }

    const { data } = await supabase.from('tokens')
      .select('*, services(*, hospitals(*))')
      .eq('id', tokenId)
      .single()

    if (data) {
      setToken(data)
      const [queueRes, waitingRes] = await Promise.all([
        supabase.from('queue_status').select('*').eq('service_id', data.service_id).single(),
        supabase.from('tokens').select('token_number, status')
          .eq('service_id', data.service_id)
          .in('status', ['waiting', 'called', 'serving'])
          .order('token_number'),
      ])
      if (queueRes.data) setQueue(queueRes.data)
      if (waitingRes.data) setAllWaiting(waitingRes.data)
    }
    setLoading(false)
  }, [supabase, router, tokenId])

  useEffect(() => { fetchToken() }, [fetchToken])

  useEffect(() => {
    const channel = supabase.channel('token-' + tokenId)
      .on('postgres_changes', {
        event: 'UPDATE', schema: 'public', table: 'tokens', filter: `id=eq.${tokenId}`
      }, payload => {
        setToken(prev => prev ? { ...prev, ...payload.new } : null)
        if (payload.new.status === 'called') {
          toast('🔔 Your token has been called! Please proceed to the counter.', { duration: 8000 })
        }
        if (payload.new.status === 'no_show') {
          toast.error('You were marked as No Show. You can rejoin after 15 minutes.')
        }
        fetchToken()
      })
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [supabase, tokenId, fetchToken])

  useEffect(() => {
    if (token?.status === 'no_show' && token.return_eligible_at) {
      const interval = setInterval(() => {
        const remaining = new Date(token.return_eligible_at!).getTime() - Date.now()
        if (remaining <= 0) { setReturnTimer(0); clearInterval(interval) }
        else setReturnTimer(Math.ceil(remaining / 1000))
      }, 1000)
      return () => clearInterval(interval)
    }
  }, [token])

  const handleCancel = async () => {
    if (!token) return
    const confirm = window.confirm('Are you sure you want to cancel this token?')
    if (!confirm) return
    setCancelling(true)
    await supabase.from('tokens').update({ status: 'cancelled' }).eq('id', tokenId)
    if (token.payment_status === 'paid' && token.total_fee > 0) {
      await supabase.from('refund_requests').insert({
        token_id: tokenId,
        requested_by: token.booked_by,
        reason: 'User cancelled the token',
      })
      toast.success('Token cancelled. Refund request submitted automatically.')
    } else {
      toast.success('Token cancelled.')
    }
    setCancelling(false)
    await fetchToken()
  }

  const handleRejoin = async () => {
    if (!token || returnTimer !== 0) return
    await supabase.from('tokens').update({ status: 'waiting', no_show_at: null, return_eligible_at: null }).eq('id', tokenId)
    toast.success('You\'ve re-joined the queue!')
    await fetchToken()
  }

  if (loading) return (
    <div className="min-h-screen gradient-bg flex items-center justify-center">
      <Loader2 size={32} className="animate-spin" style={{ color: 'var(--brand-400)' }} />
    </div>
  )
  if (!token) return (
    <div className="min-h-screen gradient-bg flex items-center justify-center">
      <p style={{ color: 'var(--text-muted)' }}>Token not found.</p>
    </div>
  )

  const cfg = STATUS_CONFIG[token.status] || STATUS_CONFIG.waiting
  const Icon = cfg.icon
  const myPosition = allWaiting.findIndex(t => t.token_number === token.token_number) + 1
  const tokensAhead = myPosition > 0 ? myPosition - 1 : 0
  const currentToken = allWaiting.find(t => t.status === 'called' || t.status === 'serving')

  return (
    <div className="page-wrapper gradient-bg">
      <div className="max-w-lg mx-auto px-4 py-8">
        <Link href="/my-tokens" className="flex items-center gap-2 text-sm mb-8 hover:opacity-80 transition-opacity"
          style={{ color: 'var(--text-secondary)' }}>
          <ArrowLeft size={16} /> My Tokens
        </Link>

        <motion.div className="card p-8 text-center mb-6"
          style={{ background: cfg.bg }}
          initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
          <div className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4"
            style={{ background: `${cfg.color}22`, border: `1px solid ${cfg.color}44` }}>
            <Icon size={28} style={{ color: cfg.color }} />
          </div>
          <div className="badge mx-auto mb-4" style={{ background: `${cfg.color}20`, color: cfg.color, border: `1px solid ${cfg.color}30` }}>
            <span className="status-dot" style={{ background: cfg.color, boxShadow: `0 0 6px ${cfg.color}` }} />
            {cfg.label}
          </div>
          <div className="token-number">#{token.token_number}</div>
          <p className="text-sm mt-3" style={{ color: 'var(--text-secondary)' }}>
            {(token.services as Token['services'] & { hospitals?: { name: string } })?.hospitals?.name} — {token.services?.name}
          </p>
        </motion.div>

        <div className="grid grid-cols-3 gap-3 mb-6">
          {[
            { icon: Hash, label: 'Now Serving', value: currentToken ? `#${currentToken.token_number}` : '—', color: 'var(--emerald-400)' },
            { icon: Users, label: 'In Queue', value: allWaiting.filter(t => t.status === 'waiting').length, color: 'var(--amber-400)' },
            { icon: Clock, label: 'Est. Wait', value: `${tokensAhead * (queue?.avg_duration_minutes ?? 15)}m`, color: 'var(--brand-400)' },
          ].map(s => (
            <div key={s.label} className="card p-4 text-center">
              <s.icon size={16} className="mx-auto mb-1" style={{ color: s.color }} />
              <p className="text-xl font-black" style={{ fontFamily: 'Space Grotesk', color: s.color }}>{s.value}</p>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{s.label}</p>
            </div>
          ))}
        </div>

        <div className="card p-5 mb-6">
          <h3 className="text-sm font-semibold mb-4">Live Queue</h3>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {allWaiting.length === 0 ? (
              <p className="text-xs text-center py-4" style={{ color: 'var(--text-muted)' }}>Queue is empty</p>
            ) : allWaiting.map(t => (
              <div key={t.token_number}
                className={`flex items-center gap-3 p-3 rounded-xl transition-all ${t.token_number === token.token_number ? 'ring-1 ring-[var(--brand-500)]' : ''}`}
                style={{ background: t.token_number === token.token_number ? 'hsl(210 88% 45% / .1)' : 'var(--surface-2)' }}>
                <span className={`status-dot ${t.status}`} />
                <span className="text-sm font-semibold flex-1">#{t.token_number}</span>
                {t.token_number === token.token_number && (
                  <span className="badge badge-blue text-xs">You</span>
                )}
                <span className="badge badge-muted text-xs capitalize">{t.status}</span>
              </div>
            ))}
          </div>
        </div>

        <AnimatePresence>
          {token.status === 'no_show' && (
            <motion.div className="card p-5 mb-6"
              style={{ background: 'hsl(38 92% 58% / .1)', borderColor: 'hsl(38 92% 58% / .2)' }}
              initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <div className="flex items-start gap-3">
                <AlertTriangle size={18} style={{ color: 'var(--amber-400)' }} className="flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <p className="text-sm font-semibold mb-1" style={{ color: 'var(--amber-400)' }}>You missed your turn</p>
                  {returnTimer !== null && returnTimer > 0 ? (
                    <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                      You can rejoin the queue in <strong>{Math.floor(returnTimer / 60)}:{String(returnTimer % 60).padStart(2, '0')}</strong>
                    </p>
                  ) : (
                    <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>You can now rejoin the queue.</p>
                  )}
                  <button onClick={handleRejoin} disabled={returnTimer !== null && returnTimer > 0}
                    className="btn-success text-xs py-2 px-4 mt-3 w-full disabled:opacity-50">
                    <RefreshCw size={13} /> Re-join Queue
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {['waiting', 'called'].includes(token.status) && (
          <button onClick={handleCancel} disabled={cancelling} className="btn-danger w-full py-3">
            {cancelling ? <Loader2 size={15} className="animate-spin" /> : <XCircle size={15} />}
            Cancel Token {token.total_fee > 0 ? '& Request Refund' : ''}
          </button>
        )}

        <p className="text-xs text-center mt-4" style={{ color: 'var(--text-muted)' }}>
          {token.num_patients} patient{token.num_patients > 1 ? 's' : ''} · Total paid: {token.total_fee > 0 ? `₹${token.total_fee}` : 'Free'}
        </p>
      </div>
    </div>
  )
}