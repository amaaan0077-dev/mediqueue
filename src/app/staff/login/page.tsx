'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { motion } from 'framer-motion'
import { createClient } from '@/lib/supabase/client'
import toast from 'react-hot-toast'
import { Activity, Eye, EyeOff, Loader2, Shield } from 'lucide-react'

export default function StaffLoginPage() {
  const router = useRouter()
  const [email, setEmail]       = useState('')
  const [password, setPassword] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [loading, setLoading]   = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    const supabase = createClient()
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) throw error

      const { data: staff, error: staffError } = await supabase
        .from('staff_users').select('*').eq('id', data.user.id).single()
      if (staffError || !staff) {
        await supabase.auth.signOut()
        throw new Error('You are not registered as a staff member.')
      }

      if (staff.role === 'admin') {
        toast.success('Welcome, Admin!')
        router.push('/admin')
      } else {
        toast.success('Welcome, ' + staff.name + '!')
        router.push('/staff/dashboard')
      }
      router.refresh()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Login failed'
      toast.error(msg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen gradient-bg flex items-center justify-center px-6">
      <motion.div
        initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }}
        transition={{ duration: .5, ease: [.22, 1, .36, 1] }}
        className="w-full max-w-md"
      >
        <Link href="/" className="flex items-center gap-2.5 justify-center mb-10">
          <div className="w-9 h-9 rounded-xl bg-[var(--brand-500)] flex items-center justify-center">
            <Activity size={18} className="text-white" />
          </div>
          <span className="text-xl font-bold" style={{ fontFamily: 'Space Grotesk' }}>MediQueue</span>
        </Link>

        <div className="card p-8">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center"
              style={{ background: 'hsl(210 88% 45% / .12)', border: '1px solid hsl(210 88% 45% / .2)' }}>
              <Shield size={18} style={{ color: 'var(--brand-400)' }} />
            </div>
            <div>
              <h1 className="text-lg font-bold leading-none">Staff & Admin Login</h1>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>Authorized personnel only</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="label">Work Email</label>
              <input id="staff-email" type="email" className="input" placeholder="staff@hospital.com"
                value={email} onChange={e => setEmail(e.target.value)} />
            </div>
            <div>
              <label className="label">Password</label>
              <div className="relative">
                <input id="staff-password" type={showPass ? 'text' : 'password'} className="input pr-12"
                  value={password} onChange={e => setPassword(e.target.value)} />
                <button type="button" onClick={() => setShowPass(s => !s)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }}>
                  {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
            <button type="submit" disabled={loading} className="btn-primary w-full py-3.5">
              {loading ? <><Loader2 size={16} className="animate-spin" /> Signing in…</> : 'Staff Sign In →'}
            </button>
          </form>
          <p className="text-center text-xs mt-6" style={{ color: 'var(--text-muted)' }}>
            Patient?{' '}
            <Link href="/login" style={{ color: 'var(--brand-300)' }} className="font-medium hover:underline">Patient login →</Link>
          </p>
        </div>
      </motion.div>
    </div>
  )
}