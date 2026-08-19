'use client'
import { useEffect, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { motion } from 'framer-motion'
import { createClient } from '@/lib/supabase/client'
import type { Token } from '@/lib/types'
import { ArrowLeft, ChevronRight, Activity } from 'lucide-react'

const STATUS_BADGE: Record<string, string> = {
  waiting: 'badge-amber', called: 'badge-blue', serving: 'badge-green',
  done: 'badge-muted', no_show: 'badge-red', cancelled: 'badge-red', pending_return: 'badge-amber',
}

export default function MyTokensPage() {
  const router = useRouter()
  const supabase = createClient()
  const [tokens, setTokens] = useState<Token[]>([])
  const [loading, setLoading] = useState(true)

  const fetch = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { router.push('/login'); return }
    const { data } = await supabase.from('tokens')
      .select('*, services(name, hospitals(name))')
      .eq('booked_by', user.id)
      .order('created_at', { ascending: false })
      .limit(50)
    setTokens(data || [])
    setLoading(false)
  }, [supabase, router])

  useEffect(() => { fetch() }, [fetch])

  return (
    <div className="page-wrapper gradient-bg">
      <div className="max-w-2xl mx-auto px-4 py-8">
        <Link href="/dashboard" className="flex items-center gap-2 text-sm mb-8 hover:opacity-80"
          style={{ color: 'var(--text-secondary)' }}>
          <ArrowLeft size={16} /> Dashboard
        </Link>
        <h1 className="text-2xl font-bold mb-6">My Tokens</h1>

        {loading ? (
          <div className="space-y-4">
            {[1,2,3].map(i => <div key={i} className="card p-5 h-24 shimmer" />)}
          </div>
        ) : tokens.length === 0 ? (
          <div className="card p-12 text-center">
            <Activity size={32} className="mx-auto mb-3" style={{ color: 'var(--text-muted)' }} />
            <p className="font-semibold mb-2">No tokens yet</p>
            <p className="text-sm mb-6" style={{ color: 'var(--text-muted)' }}>Book your first appointment</p>
            <Link href="/dashboard" className="btn-primary">Browse Services</Link>
          </div>
        ) : (
          <div className="space-y-3">
            {tokens.map((t, i) => {
              const isActive = ['waiting','called','serving'].includes(t.status)
              return (
                <motion.div key={t.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * .05 }}>
                  <Link href={`/token/${t.id}`}
                    className="card card-hover p-5 flex items-center gap-4 block">
                    <div className="w-14 h-14 rounded-2xl flex items-center justify-center flex-shrink-0"
                      style={{ background: isActive ? 'hsl(210 88% 45% / .15)' : 'var(--surface-2)', border: `1px solid ${isActive ? 'hsl(210 88% 45% / .25)' : 'var(--border-subtle)'}` }}>
                      <span className="text-xl font-black" style={{ fontFamily: 'Space Grotesk', color: isActive ? 'var(--brand-300)' : 'var(--text-muted)' }}>
                        #{t.token_number}
                      </span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className={`badge ${STATUS_BADGE[t.status] || 'badge-muted'} text-xs`}>
                          <span className={`status-dot ${t.status}`} />
                          {t.status.replace('_', ' ')}
                        </span>
                      </div>
                      <p className="text-sm font-semibold truncate">{t.services?.name}</p>
                      <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                        {(t.services as Token['services'] & { hospitals?: { name: string } })?.hospitals?.name} · {t.num_patients} patient{t.num_patients > 1 ? 's' : ''}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1 flex-shrink-0">
                      <p className="text-sm font-semibold" style={{ color: t.total_fee > 0 ? 'var(--brand-300)' : 'var(--emerald-400)' }}>
                        {t.total_fee > 0 ? `₹${t.total_fee}` : 'Free'}
                      </p>
                      <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                        {new Date(t.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                      </p>
                      <ChevronRight size={14} style={{ color: 'var(--text-muted)' }} />
                    </div>
                  </Link>
                </motion.div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}