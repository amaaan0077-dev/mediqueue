'use client'
import { useEffect, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import dynamic from 'next/dynamic'
import { motion } from 'framer-motion'
import { createClient } from '@/lib/supabase/client'
import type { Profile, Hospital, QueueStatus } from '@/lib/types'
import {
  Activity, MapPin, Clock, Users, ChevronRight, LogOut,
  Droplets, Stethoscope, FlaskConical, Plus, Bell, User, Search
} from 'lucide-react'

const MapView = dynamic(() => import('@/components/MapView'), { ssr: false })

const SERVICE_ICONS: Record<string, React.ElementType> = {
  'Blood Donation': Droplets,
  'OPD': Stethoscope,
  'Lab Tests': FlaskConical,
  default: Activity,
}

export default function DashboardPage() {
  const router = useRouter()
  const supabase = createClient()
  const [profile, setProfile] = useState<Profile | null>(null)
  const [hospitals, setHospitals] = useState<Hospital[]>([])
  const [queueMap, setQueueMap] = useState<Record<string, QueueStatus[]>>({})
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [userLoc, setUserLoc] = useState<[number, number] | null>(null)

  const fetchData = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { router.push('/login'); return }

    const [profileRes, hospitalsRes, queueRes] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', user.id).single(),
      supabase.from('hospitals').select('*').eq('is_active', true),
      supabase.from('queue_status').select('*'),
    ])

    if (profileRes.data)  setProfile(profileRes.data)
    if (hospitalsRes.data) setHospitals(hospitalsRes.data)
    if (queueRes.data) {
      const map: Record<string, QueueStatus[]> = {}
      queueRes.data.forEach((q: QueueStatus) => {
        if (!map[q.hospital_id]) map[q.hospital_id] = []
        map[q.hospital_id].push(q)
      })
      setQueueMap(map)
    }
    setLoading(false)
  }, [supabase, router])

  useEffect(() => {
    fetchData()
    navigator.geolocation.getCurrentPosition(
      p => setUserLoc([p.coords.latitude, p.coords.longitude]),
      () => setUserLoc([19.076, 72.877]) // default fallback
    )
  }, [fetchData])

  const handleLogout = async () => {
    await supabase.auth.signOut()
    router.push('/')
  }

  const filtered = hospitals.filter(h =>
    h.name.toLowerCase().includes(search.toLowerCase()) ||
    h.address.toLowerCase().includes(search.toLowerCase())
  )

  const totalWaiting = Object.values(queueMap).flat().reduce((s, q) => s + q.waiting_count, 0)

  if (loading) {
    return (
      <div className="min-h-screen gradient-bg flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[var(--brand-500)] flex items-center justify-center">
            <Activity size={22} className="text-white" />
          </div>
          <p style={{ color: 'var(--text-muted)' }}>Loading your dashboard…</p>
        </div>
      </div>
    )
  }

  return (
    <div className="page-wrapper gradient-bg">
      <nav className="glass sticky top-0 z-50 border-b border-[var(--border-subtle)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 flex-shrink-0">
            <div className="w-8 h-8 rounded-lg bg-[var(--brand-500)] flex items-center justify-center">
              <Activity size={16} className="text-white" />
            </div>
            <span className="font-bold text-base hidden sm:block" style={{ fontFamily: 'Space Grotesk' }}>MediQueue</span>
          </div>

          <div className="flex-1 max-w-sm relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
            <input className="input pl-9 py-2 text-sm w-full" placeholder="Search hospitals…"
              value={search} onChange={e => setSearch(e.target.value)} />
          </div>

          <div className="flex items-center gap-2">
            <Link href="/my-tokens" className="btn-ghost py-2 px-3 text-xs hidden sm:flex">
              <Bell size={14} /> My Tokens
            </Link>
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl cursor-pointer"
              style={{ background: 'var(--surface-2)', border: '1px solid var(--border-subtle)' }}>
              <div className="w-6 h-6 rounded-full bg-[var(--brand-500)] flex items-center justify-center flex-shrink-0">
                <User size={12} className="text-white" />
              </div>
              <div className="hidden sm:block">
                <p className="text-xs font-semibold leading-none">{profile?.full_name?.split(' ')[0]}</p>
                <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)', fontFamily: 'monospace' }}>{profile?.user_id}</p>
              </div>
            </div>
            <button onClick={handleLogout} className="btn-ghost py-2 px-3">
              <LogOut size={14} />
            </button>
          </div>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .5 }}>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
            <div>
              <h1 className="text-2xl font-bold">Good day,{' '}
                <span style={{ color: 'var(--brand-300)' }}>{profile?.full_name?.split(' ')[0]}</span> 👋
              </h1>
              <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
                Your Patient ID: <span className="font-mono font-semibold" style={{ color: 'var(--brand-300)' }}>{profile?.user_id}</span>
              </p>
            </div>
            <Link href="/my-tokens" className="btn-ghost text-sm self-start sm:self-auto">
              View My Tokens <ChevronRight size={14} />
            </Link>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: 'Hospitals Nearby', value: hospitals.length, icon: MapPin, color: 'var(--brand-400)' },
              { label: 'Total Waiting Now', value: totalWaiting, icon: Users, color: 'var(--amber-400)' },
              { label: 'Services Available', value: Object.values(queueMap).flat().length, icon: Activity, color: 'var(--emerald-400)' },
              { label: 'Blood Donation', value: 'Free', icon: Droplets, color: 'var(--rose-500)' },
            ].map((s, i) => (
              <motion.div key={s.label} className="stat-card"
                initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * .07, duration: .4 }}>
                <div className="flex items-center justify-between mb-3">
                  <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>{s.label}</p>
                  <s.icon size={16} style={{ color: s.color }} />
                </div>
                <p className="text-2xl font-black" style={{ fontFamily: 'Space Grotesk', color: s.color }}>{s.value}</p>
              </motion.div>
            ))}
          </div>
        </motion.div>

        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: .2, duration: .5 }}>
          <h2 className="section-title mb-4">Hospitals Near You</h2>
          <div className="card overflow-hidden" style={{ height: 320 }}>
            {userLoc && <MapView hospitals={hospitals} userLoc={userLoc} />}
          </div>
        </motion.div>

        <div>
          <h2 className="section-title mb-4">
            {search ? `Results for "${search}"` : 'All Hospitals'} 
            <span className="text-sm font-normal ml-2" style={{ color: 'var(--text-muted)' }}>({filtered.length})</span>
          </h2>
          {filtered.length === 0 ? (
            <div className="card p-12 text-center">
              <MapPin size={32} className="mx-auto mb-3" style={{ color: 'var(--text-muted)' }} />
              <p style={{ color: 'var(--text-muted)' }}>No hospitals found.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {filtered.map((h, i) => {
                const services = queueMap[h.id] || []
                const totalQ = services.reduce((s, q) => s + q.waiting_count, 0)
                return (
                  <motion.div key={h.id}
                    initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }} transition={{ delay: i * .06 }}
                    className="card card-hover p-6 flex flex-col gap-4">
                    <div className="flex items-start gap-3">
                      <div className="w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0"
                        style={{ background: 'hsl(210 88% 45% / .12)', border: '1px solid hsl(210 88% 45% / .2)' }}>
                        <Activity size={20} style={{ color: 'var(--brand-400)' }} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-semibold text-sm leading-snug">{h.name}</h3>
                        <p className="text-xs mt-0.5 truncate" style={{ color: 'var(--text-muted)' }}>
                          <MapPin size={10} className="inline mr-1" />{h.address}
                        </p>
                      </div>
                      <div className="badge badge-amber flex-shrink-0">
                        <Users size={10} />{totalQ} waiting
                      </div>
                    </div>

                    <div className="space-y-2">
                      {services.length === 0 ? (
                        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>No active services</p>
                      ) : services.map(s => {
                        const Icon = SERVICE_ICONS[s.service_name] || SERVICE_ICONS.default
                        const isFree = s.service_name.toLowerCase().includes('blood')
                        return (
                          <Link key={s.service_id} href={`/book/${s.service_id}`}
                            className="queue-item group flex items-center gap-3 hover:bg-[hsl(210_88%_45%_/_0.08)] rounded-xl p-2.5">
                            <Icon size={15} style={{ color: isFree ? 'var(--rose-500)' : 'var(--brand-400)' }} />
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-semibold">{s.service_name}</p>
                              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                                ~{s.estimated_wait_minutes} min wait · {s.waiting_count} in queue
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              {isFree
                                ? <span className="badge badge-green text-xs">Free</span>
                                : <span className="text-xs font-semibold" style={{ color: 'var(--brand-300)' }}>₹200</span>
                              }
                              <ChevronRight size={13} style={{ color: 'var(--text-muted)' }}
                                className="group-hover:translate-x-0.5 transition-transform" />
                            </div>
                          </Link>
                        )
                      })}
                    </div>

                    <Link href={`/hospital/${h.id}`} className="btn-ghost text-xs py-2 w-full text-center mt-auto">
                      View All Services <Plus size={12} />
                    </Link>
                  </motion.div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}