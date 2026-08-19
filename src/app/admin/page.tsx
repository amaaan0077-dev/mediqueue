'use client'
import { useEffect, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { AnimatePresence, motion } from 'framer-motion'
import { createClient } from '@/lib/supabase/client'
import type { Hospital, Service, StaffUser, RefundRequest } from '@/lib/types'
import toast from 'react-hot-toast'
import {
  Activity, Plus, Trash2, LogOut, Shield, Building2,
  Stethoscope, Users, DollarSign, RefreshCw, Loader2, X, Check, ChevronDown
} from 'lucide-react'

type Tab = 'hospitals' | 'services' | 'staff' | 'refunds'

export default function AdminPage() {
  const router = useRouter()
  const supabase = createClient()
  const [tab, setTab]           = useState<Tab>('hospitals')
  const [loading, setLoading]   = useState(true)
  const [admin, setAdmin]       = useState<StaffUser | null>(null)
  const [hospitals, setHospitals] = useState<Hospital[]>([])
  const [services, setServices]   = useState<(Service & { hospitals?: { name: string } })[]>([])
  const [staffList, setStaffList] = useState<StaffUser[]>([])
  const [refunds, setRefunds]     = useState<(RefundRequest & { tokens?: { token_number: number; total_fee: number }; profiles?: { full_name: string; phone: string } })[]>([])
  const [modal, setModal]         = useState<string | null>(null)

  const [hForm, setHForm] = useState({ name: '', address: '', latitude: '', longitude: '', phone: '' })
  const [sForm, setSForm] = useState({ hospital_id: '', name: '', description: '', fee_per_person: '0', avg_duration_minutes: '15' })
  const [stForm, setStForm] = useState({ name: '', email: '', password: '', hospital_id: '', role: 'staff' })

  const fetchAll = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { router.push('/staff/login'); return }

    const { data: adminData, error } = await supabase.from('staff_users').select('*, hospitals(*)').eq('id', user.id).single()
    if (error || !adminData || adminData.role !== 'admin') { router.push('/staff/login'); return }
    setAdmin(adminData)

    const [h, s, st, r] = await Promise.all([
      supabase.from('hospitals').select('*').order('created_at', { ascending: false }),
      supabase.from('services').select('*, hospitals(name)').order('created_at', { ascending: false }),
      supabase.from('staff_users').select('*, hospitals(name)').order('created_at', { ascending: false }),
      supabase.from('refund_requests').select('*, tokens(token_number, total_fee), profiles(full_name, phone)').order('created_at', { ascending: false }),
    ])
    setHospitals(h.data || [])
    setServices(s.data || [])
    setStaffList(st.data || [])
    setRefunds(r.data || [])
    setLoading(false)
  }, [supabase, router])

  useEffect(() => { fetchAll() }, [fetchAll])

  const addHospital = async (e: React.FormEvent) => {
    e.preventDefault()
    const { error } = await supabase.from('hospitals').insert({
      ...hForm, latitude: parseFloat(hForm.latitude), longitude: parseFloat(hForm.longitude),
    })
    if (error) { toast.error(error.message); return }
    toast.success('Hospital added!'); setModal(null); setHForm({ name: '', address: '', latitude: '', longitude: '', phone: '' })
    fetchAll()
  }

  const addService = async (e: React.FormEvent) => {
    e.preventDefault()
    const { error } = await supabase.from('services').insert({
      ...sForm, fee_per_person: parseFloat(sForm.fee_per_person), avg_duration_minutes: parseInt(sForm.avg_duration_minutes),
    })
    if (error) { toast.error(error.message); return }
    toast.success('Service added!'); setModal(null); fetchAll()
  }

  const addStaff = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const res = await fetch('/api/admin/create-staff', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(stForm),
      })
      if (!res.ok) { const d = await res.json(); throw new Error(d.error) }
      toast.success('Staff member added!'); setModal(null)
      setStForm({ name: '', email: '', password: '', hospital_id: '', role: 'staff' })
      fetchAll()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed')
    }
  }

  const approveRefund = async (refundId: string, tokenId: string) => {
    await supabase.from('refund_requests').update({ status: 'approved' }).eq('id', refundId)
    await supabase.from('tokens').update({ payment_status: 'refunded' }).eq('id', tokenId)
    toast.success('Refund approved!')
    fetchAll()
  }

  const rejectRefund = async (refundId: string) => {
    await supabase.from('refund_requests').update({ status: 'rejected' }).eq('id', refundId)
    toast.success('Refund rejected')
    fetchAll()
  }

  const deleteHospital = async (id: string) => {
    if (!confirm('Delete this hospital? All services will also be deleted.')) return
    await supabase.from('hospitals').delete().eq('id', id)
    toast.success('Hospital deleted'); fetchAll()
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    router.push('/staff/login')
  }

  const TABS = [
    { id: 'hospitals', label: 'Hospitals', icon: Building2, count: hospitals.length },
    { id: 'services',  label: 'Services',  icon: Stethoscope, count: services.length },
    { id: 'staff',     label: 'Staff',     icon: Users, count: staffList.length },
    { id: 'refunds',   label: 'Refunds',   icon: DollarSign, count: refunds.filter(r => r.status === 'pending').length },
  ]

  if (loading) return (
    <div className="min-h-screen gradient-bg flex items-center justify-center">
      <Loader2 size={32} className="animate-spin" style={{ color: 'var(--brand-400)' }} />
    </div>
  )

  return (
    <div className="page-wrapper gradient-bg">
      <nav className="glass sticky top-0 z-50 border-b border-[var(--border-subtle)]">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-[var(--brand-500)] flex items-center justify-center">
              <Activity size={16} className="text-white" />
            </div>
            <div>
              <p className="text-sm font-bold leading-none">Admin Panel</p>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{admin?.name}</p>
            </div>
            <div className="badge badge-blue ml-2"><Shield size={11} /> Admin</div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={fetchAll} className="btn-ghost py-2 px-3 text-xs">
              <RefreshCw size={13} /> Refresh
            </button>
            <button onClick={handleLogout} className="btn-ghost py-2 px-3">
              <LogOut size={14} />
            </button>
          </div>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        <div className="flex gap-2 mb-8 overflow-x-auto pb-2">
          {TABS.map(t => (
            <button key={t.id} onClick={() => setTab(t.id as Tab)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-all whitespace-nowrap flex-shrink-0"
              style={{
                background: tab === t.id ? 'hsl(210 88% 45% / .15)' : 'var(--surface-2)',
                border: `1px solid ${tab === t.id ? 'var(--brand-500)' : 'var(--border-subtle)'}`,
                color: tab === t.id ? 'var(--brand-300)' : 'var(--text-secondary)',
              }}>
              <t.icon size={15} />
              {t.label}
              {t.count > 0 && (
                <span className="badge badge-blue text-xs">{t.count}</span>
              )}
            </button>
          ))}
        </div>

        {tab === 'hospitals' && (
          <div>
            <div className="flex items-center justify-between mb-5">
              <h2 className="section-title">Hospitals</h2>
              <button onClick={() => setModal('hospital')} className="btn-primary py-2 px-4 text-sm">
                <Plus size={15} /> Add Hospital
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {hospitals.map(h => (
                <div key={h.id} className="card p-5 flex flex-col gap-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-sm">{h.name}</p>
                      <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>{h.address}</p>
                    </div>
                    <button onClick={() => deleteHospital(h.id)} className="p-2 rounded-lg hover:bg-red-500/10 transition-colors flex-shrink-0">
                      <Trash2 size={14} style={{ color: 'var(--rose-500)' }} />
                    </button>
                  </div>
                  <div className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
                    {h.latitude}°N, {h.longitude}°E
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'services' && (
          <div>
            <div className="flex items-center justify-between mb-5">
              <h2 className="section-title">Services</h2>
              <button onClick={() => setModal('service')} className="btn-primary py-2 px-4 text-sm">
                <Plus size={15} /> Add Service
              </button>
            </div>
            <div className="card overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-subtle)', background: 'var(--surface-2)' }}>
                    {['Service', 'Hospital', 'Fee', 'Avg Time', 'Status'].map(h => (
                      <th key={h} className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {services.map(s => (
                    <tr key={s.id} style={{ borderBottom: '1px solid var(--border-subtle)' }}
                      className="hover:bg-[var(--surface-2)] transition-colors">
                      <td className="px-4 py-3.5 font-medium">{s.name}</td>
                      <td className="px-4 py-3.5 text-xs" style={{ color: 'var(--text-muted)' }}>{s.hospitals?.name}</td>
                      <td className="px-4 py-3.5">
                        {s.fee_per_person === 0
                          ? <span className="badge badge-green text-xs">Free</span>
                          : <span className="font-semibold" style={{ color: 'var(--brand-300)' }}>₹{s.fee_per_person}</span>
                        }
                      </td>
                      <td className="px-4 py-3.5 text-xs" style={{ color: 'var(--text-muted)' }}>{s.avg_duration_minutes} min</td>
                      <td className="px-4 py-3.5">
                        <span className={`badge text-xs ${s.is_active ? 'badge-green' : 'badge-red'}`}>{s.is_active ? 'Active' : 'Off'}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'staff' && (
          <div>
            <div className="flex items-center justify-between mb-5">
              <h2 className="section-title">Staff Members</h2>
              <button onClick={() => setModal('staff')} className="btn-primary py-2 px-4 text-sm">
                <Plus size={15} /> Add Staff
              </button>
            </div>
            <div className="card overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-subtle)', background: 'var(--surface-2)' }}>
                    {['Name', 'Email', 'Hospital', 'Role', 'Joined'].map(h => (
                      <th key={h} className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {staffList.map(s => (
                    <tr key={s.id} style={{ borderBottom: '1px solid var(--border-subtle)' }}
                      className="hover:bg-[var(--surface-2)] transition-colors">
                      <td className="px-4 py-3.5 font-medium">{s.name}</td>
                      <td className="px-4 py-3.5 text-xs" style={{ color: 'var(--text-muted)' }}>{s.email}</td>
                      <td className="px-4 py-3.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                        {(s as StaffUser & { hospitals?: { name: string } }).hospitals?.name || '—'}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className={`badge text-xs ${s.role === 'admin' ? 'badge-blue' : 'badge-muted'}`}>{s.role}</span>
                      </td>
                      <td className="px-4 py-3.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                        {new Date(s.created_at).toLocaleDateString('en-IN')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'refunds' && (
          <div>
            <h2 className="section-title mb-5">Refund Requests</h2>
            <div className="space-y-3">
              {refunds.map(r => (
                <div key={r.id} className="card p-5 flex items-center gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1.5">
                      <span className={`badge text-xs ${r.status === 'pending' ? 'badge-amber' : r.status === 'approved' ? 'badge-green' : 'badge-red'}`}>
                        {r.status}
                      </span>
                      <span className="text-sm font-semibold">Token #{r.tokens?.token_number}</span>
                    </div>
                    <p className="text-sm">{(r as typeof r & { profiles?: { full_name?: string } }).profiles?.full_name}</p>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                      {r.reason} · ₹{r.tokens?.total_fee}
                    </p>
                  </div>
                  {r.status === 'pending' && (
                    <div className="flex gap-2 flex-shrink-0">
                      <button onClick={() => approveRefund(r.id, r.token_id)} className="btn-success py-2 px-3 text-xs">
                        <Check size={13} /> Approve
                      </button>
                      <button onClick={() => rejectRefund(r.id)} className="btn-danger py-2 px-3 text-xs">
                        <X size={13} /> Reject
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <AnimatePresence>
        {modal && (
          <motion.div className="fixed inset-0 z-50 flex items-center justify-center p-4"
            style={{ background: 'hsl(220 20% 4% / .85)', backdropFilter: 'blur(8px)' }}
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={e => { if (e.target === e.currentTarget) setModal(null) }}>
            <motion.div className="card w-full max-w-md p-6 relative"
              initial={{ scale: .95, opacity: 0, y: 16 }} animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: .95, opacity: 0, y: 16 }}>
              <button onClick={() => setModal(null)} className="absolute top-4 right-4 p-1.5 rounded-lg hover:bg-[var(--surface-3)] transition-colors">
                <X size={16} style={{ color: 'var(--text-muted)' }} />
              </button>

              {modal === 'hospital' && (
                <form onSubmit={addHospital} className="space-y-4">
                  <h3 className="font-bold text-lg mb-4">Add Hospital</h3>
                  {[['Hospital Name', 'name', 'City General Hospital'],
                    ['Full Address', 'address', '123 Main Street, Mumbai'],
                    ['Latitude', 'latitude', '19.0760'],
                    ['Longitude', 'longitude', '72.8777'],
                    ['Phone', 'phone', '+91-22-12345678']].map(([label, key, placeholder]) => (
                    <div key={key}>
                      <label className="label">{label}</label>
                      <input className="input" placeholder={placeholder}
                        value={hForm[key as keyof typeof hForm]}
                        onChange={e => setHForm(p => ({ ...p, [key]: e.target.value }))} />
                    </div>
                  ))}
                  <button type="submit" className="btn-primary w-full mt-2">Add Hospital</button>
                </form>
              )}

              {modal === 'service' && (
                <form onSubmit={addService} className="space-y-4">
                  <h3 className="font-bold text-lg mb-4">Add Service</h3>
                  <div>
                    <label className="label">Hospital</label>
                    <div className="relative">
                      <select className="input appearance-none pr-8"
                        value={sForm.hospital_id}
                        onChange={e => setSForm(p => ({ ...p, hospital_id: e.target.value }))}>
                        <option value="">Select hospital…</option>
                        {hospitals.map(h => <option key={h.id} value={h.id}>{h.name}</option>)}
                      </select>
                      <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: 'var(--text-muted)' }} />
                    </div>
                  </div>
                  {[['Service Name', 'name', 'Blood Donation'],
                    ['Description', 'description', 'Voluntary blood donation'],
                    ['Fee per Person (₹, 0 = Free)', 'fee_per_person', '200'],
                    ['Avg Duration (minutes)', 'avg_duration_minutes', '15']].map(([label, key, placeholder]) => (
                    <div key={key}>
                      <label className="label">{label}</label>
                      <input className="input" placeholder={placeholder} type={key.includes('fee') || key.includes('avg') ? 'number' : 'text'}
                        value={sForm[key as keyof typeof sForm]}
                        onChange={e => setSForm(p => ({ ...p, [key]: e.target.value }))} />
                    </div>
                  ))}
                  <button type="submit" className="btn-primary w-full mt-2">Add Service</button>
                </form>
              )}

              {modal === 'staff' && (
                <form onSubmit={addStaff} className="space-y-4">
                  <h3 className="font-bold text-lg mb-4">Add Staff Member</h3>
                  <div>
                    <label className="label">Hospital</label>
                    <div className="relative">
                      <select className="input appearance-none pr-8"
                        value={stForm.hospital_id}
                        onChange={e => setStForm(p => ({ ...p, hospital_id: e.target.value }))}>
                        <option value="">Select hospital…</option>
                        {hospitals.map(h => <option key={h.id} value={h.id}>{h.name}</option>)}
                      </select>
                      <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: 'var(--text-muted)' }} />
                    </div>
                  </div>
                  <div>
                    <label className="label">Role</label>
                    <div className="relative">
                      <select className="input appearance-none pr-8"
                        value={stForm.role}
                        onChange={e => setStForm(p => ({ ...p, role: e.target.value }))}>
                        <option value="staff">Staff</option>
                        <option value="admin">Admin</option>
                      </select>
                      <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: 'var(--text-muted)' }} />
                    </div>
                  </div>
                  {[['Full Name', 'name', 'Dr. Sharma'],
                    ['Work Email', 'email', 'dr.sharma@hospital.com'],
                    ['Temporary Password', 'password', '']].map(([label, key, placeholder]) => (
                    <div key={key}>
                      <label className="label">{label}</label>
                      <input className="input" placeholder={placeholder}
                        type={key === 'password' ? 'password' : key === 'email' ? 'email' : 'text'}
                        value={stForm[key as keyof typeof stForm]}
                        onChange={e => setStForm(p => ({ ...p, [key]: e.target.value }))} />
                    </div>
                  ))}
                  <button type="submit" className="btn-primary w-full mt-2">Create Staff Account</button>
                </form>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}