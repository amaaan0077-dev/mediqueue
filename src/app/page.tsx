'use client'
import Link from 'next/link'
import { motion } from 'framer-motion'
import { Activity, ArrowRight, Clock, Shield, MapPin, Users, ChevronRight, Zap, Star } from 'lucide-react'

const features = [
  { icon: Clock,   title: 'AI Wait Time',        desc: 'Real-time predictions so you know exactly when to arrive.' },
  { icon: MapPin,  title: 'Nearby Hospitals',     desc: 'Find hospitals on an interactive map and see their live queues.' },
  { icon: Shield,  title: 'Secure Payments',      desc: 'Pay for your appointment online with instant confirmation.' },
  { icon: Users,   title: 'Family Booking',       desc: 'Book tokens for multiple registered patients at once.' },
  { icon: Zap,     title: 'Live Queue Tracking',  desc: 'Track your token status in real-time — no refreshing needed.' },
  { icon: Star,    title: 'SMS Alerts',           desc: 'Get an SMS when only 5 tokens remain before yours.' },
]

const stats = [
  { value: '15k+', label: 'Patients Served' },
  { value: '98%',  label: 'On-time Rate' },
  { value: '40+',  label: 'Hospitals' },
  { value: '4.9★', label: 'Avg Rating' },
]

export default function HomePage() {
  return (
    <div className="page-wrapper gradient-bg">
      <nav className="glass sticky top-0 z-50 border-b border-[var(--border-subtle)]">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[var(--brand-500)] flex items-center justify-center">
              <Activity className="w-4.5 h-4.5 text-white" size={18} />
            </div>
            <span className="font-bold text-lg tracking-tight" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
              Medi<span style={{ color: 'var(--brand-400)' }}>Queue</span>
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/login" className="btn-ghost text-sm py-2">Log in</Link>
            <Link href="/register" className="btn-primary text-sm py-2">Get Started</Link>
          </div>
        </div>
      </nav>

      <section className="max-w-6xl mx-auto px-6 pt-24 pb-20 text-center">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: .6, ease: [.22, 1, .36, 1] }}
        >
          <div className="badge badge-blue mx-auto mb-6">
            <span className="status-dot waiting" />
            Now serving hospitals across India
          </div>
          <h1 className="text-5xl md:text-7xl font-black mb-6 max-w-4xl mx-auto" style={{ letterSpacing: '-0.03em', lineHeight: 1.05 }}>
            Skip the wait.{' '}
            <span style={{ color: 'var(--brand-400)' }}>Book smart.</span>
          </h1>
          <p className="text-lg md:text-xl max-w-2xl mx-auto mb-10" style={{ color: 'var(--text-secondary)', lineHeight: 1.7 }}>
            AI-powered hospital queue management. Book tokens online, track your position in real-time, and arrive only when it&apos;s your turn.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link href="/register" className="btn-primary px-8 py-4 text-base">
              Create Free Account <ArrowRight size={18} />
            </Link>
            <Link href="/login" className="btn-ghost px-8 py-4 text-base">
              I already have an account <ChevronRight size={16} />
            </Link>
          </div>
        </motion.div>

        <motion.div
          className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-20"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: .3, duration: .6 }}
        >
          {stats.map((s) => (
            <div key={s.label} className="card p-5 text-center">
              <div className="text-3xl font-black mb-1" style={{ fontFamily: 'Space Grotesk, sans-serif', color: 'var(--brand-300)' }}>
                {s.value}
              </div>
              <div className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>{s.label}</div>
            </div>
          ))}
        </motion.div>
      </section>

      <section className="max-w-6xl mx-auto px-6 pb-24">
        <div className="text-center mb-14">
          <h2 className="text-3xl md:text-4xl font-bold mb-3">Everything you need</h2>
          <p className="text-base" style={{ color: 'var(--text-secondary)' }}>
            One platform. Every hospital service.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {features.map((f, i) => (
            <motion.div
              key={f.title}
              className="card card-hover p-6 relative overflow-hidden"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * .07, duration: .5, ease: [.22, 1, .36, 1] }}
            >
              <div
                className="w-11 h-11 rounded-xl flex items-center justify-center mb-4"
                style={{ background: 'hsl(210 88% 45% / .12)', border: '1px solid hsl(210 88% 45% / .2)' }}
              >
                <f.icon size={20} style={{ color: 'var(--brand-400)' }} />
              </div>
              <h3 className="font-semibold text-base mb-2">{f.title}</h3>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{f.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      <footer className="border-t border-[var(--border-subtle)] py-8">
        <div className="max-w-6xl mx-auto px-6 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Activity size={16} style={{ color: 'var(--brand-400)' }} />
            <span className="text-sm font-medium">MediQueue</span>
          </div>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            © 2025 MediQueue. Smart hospital token management.
          </p>
          <div className="flex gap-4 text-xs" style={{ color: 'var(--text-muted)' }}>
            <Link href="/staff/login" className="hover:text-white transition-colors">Staff Login</Link>
            <Link href="/admin/login" className="hover:text-white transition-colors">Admin</Link>
          </div>
        </div>
      </footer>
    </div>
  )
}