'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { motion } from 'framer-motion'
import { createClient } from '@/lib/supabase/client'
import toast from 'react-hot-toast'
import {
  Activity,
  Eye,
  EyeOff,
  User,
  Phone,
  MapPin,
  Calendar,
  ChevronRight,
  Loader2,
  CheckCircle
} from 'lucide-react'

const STEPS = ['Personal Info', 'Contact & Address', 'Account Security']

export default function RegisterPage() {
  const router = useRouter()

  const [step, setStep] = useState(0)
  const [loading, setLoading] = useState(false)
  const [showPass, setShowPass] = useState(false)

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    password: '',
    phone: '',
    address: '',
    date_of_birth: '',
    gender: '',
  })

  // ---------------------------------------------------------
  // UPDATE FORM
  // ---------------------------------------------------------

  const set = (k: string, v: string) => {
    setForm((p) => ({
      ...p,
      [k]: v
    }))
  }

  // ---------------------------------------------------------
  // VALIDATE CURRENT STEP
  // ---------------------------------------------------------

  const validateStep = () => {
    // STEP 1
    if (step === 0) {
      if (!form.full_name.trim()) {
        toast.error('Please enter your full name')
        return false
      }

      if (!form.date_of_birth) {
        toast.error('Please select your date of birth')
        return false
      }

      if (!form.gender) {
        toast.error('Please select your gender')
        return false
      }
    }

    // STEP 2
    if (step === 1) {
      if (!/^[6-9]\d{9}$/.test(form.phone)) {
        toast.error('Enter a valid 10-digit Indian mobile number')
        return false
      }

      if (!form.address.trim()) {
        toast.error('Please enter your address')
        return false
      }
    }

    // STEP 3
    if (step === 2) {
      if (!form.email.trim().includes('@')) {
        toast.error('Enter a valid email address')
        return false
      }

      if (form.password.length < 8) {
        toast.error('Password must be at least 8 characters')
        return false
      }
    }

    return true
  }

  // ---------------------------------------------------------
  // NEXT STEP
  // ---------------------------------------------------------

  const next = () => {
    if (validateStep()) {
      setStep((s) => s + 1)
    }
  }

  // ---------------------------------------------------------
  // SUBMIT REGISTRATION
  // ---------------------------------------------------------

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!validateStep()) return

    setLoading(true)

    const supabase = createClient()

    try {
      // Store complete Indian number with country code.
      const fullPhone = `+91${form.phone}`

      const { data, error } = await supabase.auth.signUp({
        email: form.email.trim().toLowerCase(),
        password: form.password,

        options: {
          data: {
            full_name: form.full_name.trim(),
            phone: fullPhone,
            address: form.address.trim(),
            date_of_birth: form.date_of_birth,
            gender: form.gender,
          },
        },
      })

      if (error) {
        throw error
      }

      console.log('ACCOUNT CREATED:', data)

      toast.success(
        'Account created successfully!'
      )

      setTimeout(() => {
        router.push('/dashboard')
      }, 1500)

    } catch (err: unknown) {
      console.error('REGISTRATION ERROR:', err)

      const msg =
        err instanceof Error
          ? err.message
          : 'Registration failed'

      toast.error(msg)

    } finally {
      setLoading(false)
    }
  }

  // ---------------------------------------------------------
  // PAGE
  // ---------------------------------------------------------

  return (
    <div className="min-h-screen gradient-bg flex">

      {/* =====================================================
          LEFT SIDE
      ====================================================== */}

      <div
        className="hidden lg:flex flex-col justify-between w-[45%] p-12 relative overflow-hidden"
        style={{
          background:
            'linear-gradient(160deg, hsl(210 88% 20%) 0%, hsl(210 88% 10%) 100%)',
          borderRight:
            '1px solid hsl(210 88% 45% / .15)'
        }}
      >

        <div className="absolute inset-0 noise pointer-events-none" />

        {/* LOGO */}

        <Link
          href="/"
          className="flex items-center gap-2.5 z-10 relative"
        >
          <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center backdrop-blur-sm">
            <Activity
              size={18}
              className="text-white"
            />
          </div>

          <span
            className="text-xl font-bold text-white tracking-tight"
            style={{
              fontFamily: 'Space Grotesk'
            }}
          >
            MediQueue
          </span>
        </Link>

        {/* CONTENT */}

        <div className="z-10 relative">

          <motion.div
            className="w-32 h-32 rounded-3xl flex items-center justify-center mb-10 float"
            style={{
              background:
                'hsl(210 88% 45% / .15)',
              border:
                '1px solid hsl(210 88% 45% / .25)'
            }}
            initial={{
              scale: 0.8,
              opacity: 0
            }}
            animate={{
              scale: 1,
              opacity: 1
            }}
            transition={{
              duration: 0.6
            }}
          >
            <User
              size={56}
              style={{
                color: 'hsl(210 88% 70%)'
              }}
            />
          </motion.div>

          <h2 className="text-4xl font-black text-white mb-4 leading-tight">
            Your health,
            <br />
            on your terms.
          </h2>

          <p
            className="text-base leading-relaxed"
            style={{
              color: 'hsl(210 40% 75%)'
            }}
          >
            Register once. Get a permanent Patient ID.
            Book tokens at any hospital — instantly.
          </p>

          {[
            'Permanent Patient ID (USR-XXXXXX)',
            'Real-time queue tracking',
            'SMS alerts before your turn',
            'Free blood donation booking'
          ].map((p) => (
            <div
              key={p}
              className="flex items-center gap-3 mt-4"
            >
              <CheckCircle
                size={16}
                style={{
                  color: 'hsl(152 75% 55%)'
                }}
                className="flex-shrink-0"
              />

              <span
                className="text-sm"
                style={{
                  color: 'hsl(210 40% 80%)'
                }}
              >
                {p}
              </span>
            </div>
          ))}
        </div>

        {/* LOGIN */}

        <p
          className="text-xs z-10 relative"
          style={{
            color: 'hsl(210 40% 60%)'
          }}
        >
          Already have an account?{' '}

          <Link
            href="/login"
            className="text-white font-medium hover:underline"
          >
            Sign in →
          </Link>
        </p>

      </div>

      {/* =====================================================
          RIGHT SIDE
      ====================================================== */}

      <div className="flex-1 flex flex-col justify-center px-6 py-12 lg:px-16 xl:px-24">

        {/* MOBILE LOGO */}

        <Link
          href="/"
          className="flex items-center gap-2 mb-10 lg:hidden"
        >
          <div className="w-8 h-8 rounded-lg bg-[var(--brand-500)] flex items-center justify-center">
            <Activity
              size={16}
              className="text-white"
            />
          </div>

          <span
            className="font-bold text-base"
            style={{
              fontFamily: 'Space Grotesk'
            }}
          >
            MediQueue
          </span>
        </Link>

        <div className="max-w-md w-full mx-auto">

          {/* HEADER */}

          <div className="mb-8">

            <h1 className="text-3xl font-bold mb-2">
              Create your account
            </h1>

            <p
              className="text-sm"
              style={{
                color: 'var(--text-secondary)'
              }}
            >
              Step {step + 1} of 3 — {STEPS[step]}
            </p>

          </div>

          {/* PROGRESS BAR */}

          <div className="flex gap-2 mb-10">

            {STEPS.map((_, i) => (

              <div
                key={i}
                className="flex-1 h-1 rounded-full overflow-hidden"
                style={{
                  background: 'var(--surface-3)'
                }}
              >

                <motion.div
                  className="h-full rounded-full"
                  style={{
                    background: 'var(--brand-500)'
                  }}
                  initial={{
                    width: 0
                  }}
                  animate={{
                    width:
                      i <= step
                        ? '100%'
                        : '0%'
                  }}
                  transition={{
                    duration: 0.4,
                    ease: [0.22, 1, 0.36, 1]
                  }}
                />

              </div>
            ))}

          </div>

          {/* =================================================
              FORM
          ================================================== */}

          <form onSubmit={handleSubmit}>

            <motion.div
              key={step}
              initial={{
                opacity: 0,
                x: 30
              }}
              animate={{
                opacity: 1,
                x: 0
              }}
              transition={{
                duration: 0.35,
                ease: [0.22, 1, 0.36, 1]
              }}
              className="space-y-5"
            >

              {/* =================================================
                  STEP 0
              ================================================== */}

              {step === 0 && (
                <>
                  {/* FULL NAME */}

                  <div>

                    <label className="label">
                      Full Name
                    </label>

                    <div className="relative">

                      <User
                        size={15}
                        className="absolute left-3.5 top-1/2 -translate-y-1/2"
                        style={{
                          color: 'var(--text-muted)'
                        }}
                      />

                      <input
                        id="full_name"
                        type="text"
                        autoComplete="name"
                        className="input pl-10"
                        placeholder="Rahul Kumar Singh"
                        value={form.full_name}
                        onChange={(e) =>
                          set(
                            'full_name',
                            e.target.value
                          )
                        }
                      />

                    </div>

                  </div>

                  {/* DATE OF BIRTH */}

                  <div>

                    <label className="label">
                      Date of Birth
                    </label>

                    <div className="relative">

                      <Calendar
                        size={15}
                        className="absolute left-3.5 top-1/2 -translate-y-1/2"
                        style={{
                          color: 'var(--text-muted)'
                        }}
                      />

                      <input
                        id="dob"
                        type="date"
                        className="input pl-10"
                        value={
                          form.date_of_birth
                        }
                        onChange={(e) =>
                          set(
                            'date_of_birth',
                            e.target.value
                          )
                        }
                        max={
                          new Date()
                            .toISOString()
                            .split('T')[0]
                        }
                      />

                    </div>

                  </div>

                  {/* GENDER */}

                  <div>

                    <label className="label">
                      Gender
                    </label>

                    <div className="grid grid-cols-3 gap-3">

                      {(
                        [
                          'Male',
                          'Female',
                          'Other'
                        ] as const
                      ).map((g) => (

                        <button
                          key={g}
                          type="button"
                          id={`gender-${g}`}
                          onClick={() =>
                            set(
                              'gender',
                              g
                            )
                          }
                          className="py-3 rounded-xl text-sm font-medium transition-all duration-200"
                          style={{
                            background:
                              form.gender === g
                                ? 'hsl(210 88% 45% / .15)'
                                : 'var(--surface-2)',
                            border:
                              `1px solid ${
                                form.gender === g
                                  ? 'var(--brand-500)'
                                  : 'var(--border-default)'
                              }`,
                            color:
                              form.gender === g
                                ? 'var(--brand-300)'
                                : 'var(--text-secondary)'
                          }}
                        >
                          {g}
                        </button>

                      ))}

                    </div>

                  </div>
                </>
              )}

              {/* =================================================
                  STEP 1
              ================================================== */}

              {step === 1 && (
                <>

                  {/* MOBILE NUMBER */}

                  <div>

                    <label
                      htmlFor="phone"
                      className="label"
                    >
                      Mobile Number
                    </label>

                    {/* IMPORTANT:
                        This wrapper keeps +91 and the
                        input together and prevents the
                        input from collapsing.
                    */}

                    <div
                      className="flex w-full overflow-hidden rounded-xl"
                      style={{
                        border:
                          '1px solid var(--border-default)',
                        background:
                          'var(--surface-2)'
                      }}
                    >

                      {/* COUNTRY CODE */}

                      <div
                        className="flex h-12 shrink-0 items-center gap-2 px-4 border-r"
                        style={{
                          color:
                            'var(--text-muted)',
                          background:
                            'var(--surface-3)',
                          borderColor:
                            'var(--border-default)'
                        }}
                      >

                        <Phone size={14} />

                        <span className="text-sm font-medium">
                          +91
                        </span>

                      </div>

                      {/* PHONE INPUT */}

                      <input
                        id="phone"
                        name="phone"
                        type="tel"
                        inputMode="numeric"
                        autoComplete="tel"
                        placeholder="9876543210"
                        maxLength={10}
                        value={form.phone}
                        onChange={(e) => {

                          // Keep ONLY numbers
                          const numbersOnly =
                            e.target.value
                              .replace(/\D/g, '')
                              .slice(0, 10)

                          set(
                            'phone',
                            numbersOnly
                          )
                        }}
                        className="h-12 flex-1 min-w-0 bg-transparent px-4 text-sm outline-none"
                        style={{
                          color:
                            'var(--text-primary)'
                        }}
                      />

                    </div>

                    <p
                      className="text-xs mt-2"
                      style={{
                        color:
                          'var(--text-muted)'
                      }}
                    >
                      Enter your 10-digit Indian
                      mobile number
                    </p>

                  </div>

                  {/* ADDRESS */}

                  <div>

                    <label className="label">
                      Full Address
                    </label>

                    <div className="relative">

                      <MapPin
                        size={15}
                        className="absolute left-3.5 top-3.5"
                        style={{
                          color:
                            'var(--text-muted)'
                        }}
                      />

                      <textarea
                        id="address"
                        className="input pl-10 min-h-[90px] resize-none"
                        placeholder="Flat no, Street, City, State, Pincode"
                        value={form.address}
                        onChange={(e) =>
                          set(
                            'address',
                            e.target.value
                          )
                        }
                      />

                    </div>

                  </div>

                </>
              )}

              {/* =================================================
                  STEP 2
              ================================================== */}

              {step === 2 && (
                <>

                  {/* EMAIL */}

                  <div>

                    <label className="label">
                      Email Address
                    </label>

                    <input
                      id="email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      className="input"
                      placeholder="rahul@example.com"
                      value={form.email}
                      onChange={(e) =>
                        set(
                          'email',
                          e.target.value
                        )
                      }
                    />

                  </div>

                  {/* PASSWORD */}

                  <div>

                    <label className="label">
                      Password
                    </label>

                    <div className="relative">

                      <input
                        id="password"
                        name="password"
                        type={
                          showPass
                            ? 'text'
                            : 'password'
                        }
                        autoComplete="new-password"
                        className="input pr-12"
                        placeholder="Min. 8 characters"
                        value={form.password}
                        onChange={(e) =>
                          set(
                            'password',
                            e.target.value
                          )
                        }
                      />

                      <button
                        type="button"
                        onClick={() =>
                          setShowPass(
                            (s) => !s
                          )
                        }
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 transition-colors"
                        style={{
                          color:
                            'var(--text-muted)'
                        }}
                      >

                        {showPass ? (
                          <EyeOff size={16} />
                        ) : (
                          <Eye size={16} />
                        )}

                      </button>

                    </div>

                  </div>

                </>
              )}

            </motion.div>

            {/* =================================================
                BUTTONS
            ================================================== */}

            <div className="flex gap-3 mt-8">

              {/* BACK */}

              {step > 0 && (

                <button
                  type="button"
                  onClick={() =>
                    setStep((s) => s - 1)
                  }
                  className="btn-ghost flex-1"
                >
                  Back
                </button>

              )}

              {/* CONTINUE */}

              {step < 2 ? (

                <button
                  type="button"
                  onClick={next}
                  className="btn-primary flex-1"
                >
                  Continue

                  <ChevronRight size={16} />
                </button>

              ) : (

                /* CREATE ACCOUNT */

                <button
                  type="submit"
                  disabled={loading}
                  className="btn-primary flex-1"
                >

                  {loading ? (
                    <>
                      <Loader2
                        size={16}
                        className="animate-spin"
                      />

                      Creating Account…
                    </>
                  ) : (
                    'Create My Account →'
                  )}

                </button>

              )}

            </div>

            {/* LOGIN LINK */}

            <p
              className="text-center text-xs mt-6"
              style={{
                color: 'var(--text-muted)'
              }}
            >
              Already have an account?{' '}

              <Link
                href="/login"
                style={{
                  color: 'var(--brand-300)'
                }}
                className="font-medium hover:underline"
              >
                Sign in
              </Link>
            </p>

          </form>

        </div>

      </div>

    </div>
  )
}