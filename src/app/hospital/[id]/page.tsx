'use client'
import { useEffect, useState, useCallback } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { motion } from 'framer-motion'
import { createClient } from '@/lib/supabase/client'
import type { Hospital, Service, QueueStatus } from '@/lib/types'
import {
  Activity, MapPin, Phone, ArrowLeft, Droplets, Stethoscope,
  FlaskConical, Users, Clock, ChevronRight, Loader2
} from 'lucide-react'

const SERVICE_ICONS: Record<string, React.ElementType> = {
  'Blood Donation': Droplets,
  'OPD': Stethoscope,
  'Lab Tests': FlaskConical,
  default: Activity,
}

export default function HospitalDetailPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const supabase = createClient()

  const [hospital, setHospital] = useState<Hospital | null>(null)
  const [services, setServices] = useState<Service[]>([])
  const [queues, setQueues] = useState<Record<string, QueueStatus>>({})
  const [loading, setLoading] = useState(true)

  const fetchData = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { router.push('/login'); return }

    const [hRes, sRes, qRes] = await Promise.all([
      supabase.from('hospitals').select('*').eq('id', id).single(),
      supabase.from('services').select('*').eq('hospital_id', id).eq('is_active', true),
      supabase.from('queue_status').select('*').eq('hospital_id', id),
    ])

    if (hRes.data) setHospital(hRes.data)
    if (sRes.data) setServices(sRes.data)
    if (qRes.data) {
      const map: Record<string, QueueStatus> = {}
      qRes.data.forEach((q: QueueStatus) => { map[q.service_id] = q })
      setQueues(map)
    }
    setLoading(false)
  }, [supabase, router, id])

  useEffect(() => { fetchData() }, [fetchData])

  if (loading) {
    return (
      <div className="min-h-screen gradient-bg flex items-center justify-center">
        <Loader2 size={32} className="animate-spin" style={{ color: 'var(--brand-400)' }} />
      </div>
    )
  }

  if (!hospital) {
    return (
      <div className="page-wrapper gradient-bg flex items-center justify-center p-6">
        <div className="card p-8 text-center max-w-md">
          <p className="text-lg font-bold mb-2">Hospital not found</p>
          <Link href="/dashboard" className="btn-primary mt-4">Return to Dashboard</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="page-wrapper gradient-bg">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
        <Link href="/dashboard" className="flex items-center gap-2 text-sm mb-6 hover:opacity-80"
          style={{ color: 'var(--text-secondary)' }}>
          <ArrowLeft size={16} /> Back to Dashboard
        </Link>

        <div className="card p-6 md:p-8 mb-8 relative overflow-hidden"
          style={{ background: 'linear-gradient(135deg, hsl(210 88% 45% / .15) 0%, hsl(210 88% 45% / .03) 100%)', borderColor: 'hsl(210 88% 45% / .25)' }}>
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
            <div className="w-16 h-16 rounded-2xl flex items-center justify-center flex-shrink-0"
              style={{ background: 'hsl(210 88% 45% / .2)', border: '1px solid hsl(210 88% 45% / .3)' }}>
              <Activity size={32} style={{ color: 'var(--brand-400)' }} />
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-1">
                <h1 className="text-2xl sm:text-3xl font-bold">{hospital.name}</h1>
                <span className="badge badge-green text-xs">Open</span>
              </div>
              <p className="text-sm flex items-center gap-1.5" style={{ color: 'var(--text-secondary)' }}>
                <MapPin size={14} style={{ color: 'var(--brand-400)' }} /> {hospital.address}
              </p>
              {hospital.phone && (
                <p className="text-xs flex items-center gap-1.5 mt-1" style={{ color: 'var(--text-muted)' }}>
                  <Phone size={12} /> {hospital.phone}
                </p>
              )}
            </div>
          </div>
        </div>

        <div>
          <h2 className="section-title mb-2">Available Services & Live Queue</h2>
          <p className="section-subtitle mb-6">Select a service to check live waiting times and book your token.</p>

          {services.length === 0 ? (
            <div className="card p-12 text-center">
              <Activity size={32} className="mx-auto mb-3" style={{ color: 'var(--text-muted)' }} />
              <p style={{ color: 'var(--text-muted)' }}>No services available at this time.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {services.map((s, idx) => {
                const isFree = s.fee_per_person === 0 || s.name.toLowerCase().includes('blood')
                const Icon = SERVICE_ICONS[s.name] || SERVICE_ICONS.default
                const q = queues[s.id]
                const waitingCount = q?.waiting_count ?? 0
                const estimatedWait = q?.estimated_wait_minutes ?? (waitingCount * s.avg_duration_minutes)

                return (
                  <motion.div key={s.id}
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.05 }}
                    className="card card-hover p-6 flex flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-2 mb-3">
                        <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                          style={{ background: isFree ? 'hsl(350 89% 60% / .12)' : 'hsl(210 88% 45% / .12)', border: `1px solid ${isFree ? 'hsl(350 89% 60% / .2)' : 'hsl(210 88% 45% / .2)'}` }}>
                          <Icon size={18} style={{ color: isFree ? 'var(--rose-500)' : 'var(--brand-400)' }} />
                        </div>
                        {isFree ? (
                          <span className="badge badge-green">Free Service</span>
                        ) : (
                          <span className="text-sm font-bold" style={{ color: 'var(--brand-300)' }}>₹{s.fee_per_person} <span className="text-xs font-normal text-muted">/ person</span></span>
                        )}
                      </div>

                      <h3 className="text-base font-bold mb-1">{s.name}</h3>
                      {s.description && (
                        <p className="text-xs mb-4 leading-relaxed line-clamp-2" style={{ color: 'var(--text-secondary)' }}>
                          {s.description}
                        </p>
                      )}

                      <div className="grid grid-cols-2 gap-2 p-3 rounded-xl mb-4" style={{ background: 'var(--surface-2)' }}>
                        <div className="flex items-center gap-2">
                          <Users size={14} style={{ color: 'var(--amber-400)' }} />
                          <div>
                            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Waiting</p>
                            <p className="text-xs font-bold">{waitingCount} patients</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Clock size={14} style={{ color: 'var(--brand-400)' }} />
                          <div>
                            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Est. Wait</p>
                            <p className="text-xs font-bold">~{estimatedWait} mins</p>
                          </div>
                        </div>
                      </div>
                    </div>

                    <Link href={`/book/${s.id}`} className="btn-primary w-full py-2.5 text-xs">
                      Book Token <ChevronRight size={14} />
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