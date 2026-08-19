'use client'

import { useEffect, useState, useCallback } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { motion } from 'framer-motion'
import { createClient } from '@/lib/supabase/client'
import type { Service, QueueStatus, Profile } from '@/lib/types'
import toast from 'react-hot-toast'

import {
  ArrowLeft,
  Clock,
  Users,
  Droplets,
  Minus,
  Plus,
  CreditCard,
  Loader2,
  CheckCircle,
  AlertCircle,
  Zap,
} from 'lucide-react'

/* ============================================================
   Razorpay
============================================================ */

declare global {
  interface Window {
    Razorpay: new (
      options: Record<string, unknown>
    ) => {
      open(): void
    }
  }
}

/* ============================================================
   Patient type
============================================================ */

type BookingPatient = {
  userId: string
  profile: Profile | null
}

/* ============================================================
   Page
============================================================ */

export default function BookTokenPage() {
  const { serviceId } = useParams<{ serviceId: string }>()
  const router = useRouter()
  const supabase = createClient()

  /* ----------------------------------------------------------
     State
  ---------------------------------------------------------- */

  const [service, setService] = useState<Service | null>(null)
  const [queue, setQueue] = useState<QueueStatus | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)

  const [patients, setPatients] = useState<BookingPatient[]>([])

  const [loading, setLoading] = useState(true)
  const [booking, setBooking] = useState(false)

  const [step, setStep] = useState<'select' | 'confirm'>('select')

  const [bookedToken, setBookedToken] = useState<{
    token_number: number
    id: string
  } | null>(null)

  /* ----------------------------------------------------------
     Helpers
  ---------------------------------------------------------- */

  const isFree = (s: Service | null) => {
    return !s || Number(s.fee_per_person) === 0
  }

  const totalFee = service
    ? Number(service.fee_per_person) * patients.length
    : 0

  /* ==========================================================
     Load page
  ========================================================== */

  const loadPage = useCallback(async () => {
    setLoading(true)

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser()

      if (userError || !user) {
        router.push('/login')
        return
      }

      /* ------------------------------------------------------
         Load current patient's profile
      ------------------------------------------------------ */

      const profileRes = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single()

      if (profileRes.error || !profileRes.data) {
        console.error(
          'Profile loading error:',
          profileRes.error
        )

        toast.error(
          'Your patient profile could not be loaded.'
        )

        setLoading(false)
        return
      }

      const currentProfile = profileRes.data as Profile

      setProfile(currentProfile)

      /*
       * IMPORTANT:
       *
       * The first patient is ALWAYS the logged-in patient.
       *
       * We do not ask them to type their own Patient ID.
       */
      setPatients([
        {
          userId: currentProfile.user_id,
          profile: currentProfile,
        },
      ])

      /* ------------------------------------------------------
         Load service
      ------------------------------------------------------ */

      const serviceRes = await supabase
        .from('services')
        .select('*, hospitals(*)')
        .eq('id', serviceId)
        .single()

      if (serviceRes.error) {
        console.error(
          'Service loading error:',
          serviceRes.error
        )

        toast.error('Could not load this service.')
      } else {
        setService(serviceRes.data as Service)
      }

      /* ------------------------------------------------------
         Load queue
      ------------------------------------------------------ */

      const queueRes = await supabase
        .from('queue_status')
        .select('*')
        .eq('service_id', serviceId)
        .single()

      if (!queueRes.error && queueRes.data) {
        setQueue(queueRes.data as QueueStatus)
      }
    } catch (error) {
      console.error('Booking page error:', error)

      toast.error(
        'Something went wrong while loading the booking page.'
      )
    } finally {
      setLoading(false)
    }
  }, [supabase, router, serviceId])

  useEffect(() => {
    loadPage()
  }, [loadPage])

  /* ==========================================================
     Realtime queue updates
  ========================================================== */

  useEffect(() => {
    const channel = supabase
      .channel(`queue-${serviceId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'tokens',
        },
        async () => {
          const { data } = await supabase
            .from('queue_status')
            .select('*')
            .eq('service_id', serviceId)
            .single()

          if (data) {
            setQueue(data as QueueStatus)
          }
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [supabase, serviceId])

  /* ==========================================================
     Look up patient by MediQueue Patient ID
  ========================================================== */

  const lookupPatient = async (
    index: number,
    value: string
  ) => {
    const normalizedId = value
      .trim()
      .toUpperCase()

    const updated = [...patients]

    /*
     * Clear the old profile immediately.
     *
     * This prevents an old valid patient from remaining attached
     * after the user edits the ID.
     */
    updated[index] = {
      userId: normalizedId,
      profile: null,
    }

    setPatients(updated)

    /*
     * Patient IDs must look like:
     *
     * USR-000001
     */
    if (!/^USR-\d{6}$/.test(normalizedId)) {
      return
    }

    try {
      /*
       * SECURITY DEFINER RPC.
       *
       * We DO NOT directly read another patient's full profile
       * because profiles has RLS enabled.
       */
      const { data, error } = await supabase.rpc(
        'find_patient_by_user_id',
        {
          p_user_id: normalizedId,
        }
      )

      if (error) {
        console.error(
          'Patient lookup error:',
          error
        )

        return
      }

      const patient = data?.[0]

      if (!patient) {
        return
      }

      /*
       * RPC intentionally returns only:
       * id
       * user_id
       * full_name
       *
       * Cast it to the existing Profile type because the
       * booking page only needs the identity fields here.
       */
      const patientProfile =
        patient as unknown as Profile

      updated[index] = {
        userId: patient.user_id,
        profile: patientProfile,
      }

      setPatients([...updated])
    } catch (error) {
      console.error(
        'Unexpected patient lookup error:',
        error
      )
    }
  }

  /* ==========================================================
     Add patient
  ========================================================== */

  const addPatient = () => {
    setPatients((current) => [
      ...current,
      {
        userId: '',
        profile: null,
      },
    ])
  }

  /* ==========================================================
     Remove patient
  ========================================================== */

  const removePatient = (index: number) => {
    /*
     * Never remove the first patient because the first patient
     * is always the logged-in user.
     */
    if (index === 0) {
      return
    }

    setPatients((current) =>
      current.filter((_, i) => i !== index)
    )
  }

  /* ==========================================================
     Validate patients
  ========================================================== */

  const validatePatients = () => {
    if (patients.length === 0) {
      toast.error('At least one patient is required.')
      return false
    }

    const invalidPatient = patients.find(
      (patient) => !patient.profile
    )

    if (invalidPatient) {
      toast.error(
        `Patient ID "${invalidPatient.userId || 'empty'}" is invalid.`
      )

      return false
    }

    /*
     * Prevent duplicate patients.
     */

    const ids = patients.map(
      (patient) => patient.profile?.id
    )

    const uniqueIds = new Set(ids)

    if (uniqueIds.size !== ids.length) {
      toast.error(
        'The same patient cannot be added twice.'
      )

      return false
    }

    return true
  }

  /* ==========================================================
     Create token in Supabase
  ========================================================== */

  const createTokenInDb = async (
    paymentId?: string
  ) => {
    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser()

      if (userError || !user) {
        toast.error(
          'Your session has expired. Please login again.'
        )

        router.push('/login')
        return false
      }

      /* ------------------------------------------------------
         Validate patients
      ------------------------------------------------------ */

      const valid = validatePatients()

      if (!valid) {
        return false
      }

      /* ------------------------------------------------------
         Extract UUIDs from profiles
      ------------------------------------------------------ */

      const patientIds = patients
        .map((patient) => patient.profile?.id)
        .filter(
          (id): id is string => Boolean(id)
        )

      if (
        patientIds.length !== patients.length
      ) {
        toast.error(
          'Could not identify all selected patients.'
        )

        return false
      }

      /* ------------------------------------------------------
         Create token
      ------------------------------------------------------ */

      const { data: token, error: tokenError } =
        await supabase
          .from('tokens')
          .insert({
            service_id: serviceId,
            booked_by: user.id,
            num_patients: patients.length,
            total_fee: totalFee,

            payment_status: isFree(service)
              ? 'free'
              : 'paid',

            status: 'waiting',

            razorpay_payment_id:
              paymentId || null,
          })
          .select()
          .single()

      if (tokenError || !token) {
        console.error(
          'Token creation error:',
          tokenError
        )

        toast.error(
          tokenError?.message ||
            'Failed to create token.'
        )

        return false
      }

      /* ------------------------------------------------------
         Create token_patients records
      ------------------------------------------------------ */

      const tokenPatientRows =
        patientIds.map((patientId) => ({
          token_id: token.id,
          patient_id: patientId,
        }))

      const {
        error: tokenPatientsError,
      } = await supabase
        .from('token_patients')
        .insert(tokenPatientRows)

      if (tokenPatientsError) {
        console.error(
          'Token patients error:',
          tokenPatientsError
        )

        /*
         * Token was created but its patient mapping failed.
         *
         * Try to remove the token so we don't leave an
         * incomplete booking behind.
         */
        await supabase
          .from('tokens')
          .delete()
          .eq('id', token.id)

        toast.error(
          tokenPatientsError.message ||
            'Failed to attach patients to token.'
        )

        return false
      }

      /* ------------------------------------------------------
         Success
      ------------------------------------------------------ */

      setBookedToken({
        token_number: token.token_number,
        id: token.id,
      })

      setStep('confirm')

      toast.success(
        `Token #${token.token_number} booked successfully!`
      )

      return true
    } catch (error) {
      console.error(
        'Token creation exception:',
        error
      )

      toast.error(
        'Something went wrong while creating your token.'
      )

      return false
    }
  }

  /* ==========================================================
     Load Razorpay
  ========================================================== */

  const loadRazorpay = () => {
    return new Promise<boolean>((resolve) => {
      if (window.Razorpay) {
        resolve(true)
        return
      }

      const existingScript =
        document.querySelector(
          'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
        )

      if (existingScript) {
        existingScript.addEventListener(
          'load',
          () => resolve(true)
        )

        existingScript.addEventListener(
          'error',
          () => resolve(false)
        )

        return
      }

      const script =
        document.createElement('script')

      script.src =
        'https://checkout.razorpay.com/v1/checkout.js'

      script.async = true

      script.onload = () => resolve(true)

      script.onerror = () => resolve(false)

      document.body.appendChild(script)
    })
  }

  /* ==========================================================
     Book token
  ========================================================== */

  const handleBook = async () => {
    /*
     * Validate before opening Razorpay.
     */
    if (!validatePatients()) {
      return
    }

    if (!service) {
      toast.error(
        'Service information is unavailable.'
      )

      return
    }

    setBooking(true)

    try {
      /* ------------------------------------------------------
         Free service
      ------------------------------------------------------ */

      if (isFree(service)) {
        await createTokenInDb()
        return
      }

      /* ------------------------------------------------------
         Load Razorpay
      ------------------------------------------------------ */

      const razorpayLoaded =
        await loadRazorpay()

      if (!razorpayLoaded) {
        toast.error(
          'Could not load Razorpay. Please try again.'
        )

        return
      }

      /* ------------------------------------------------------
         Create Razorpay order
      ------------------------------------------------------ */

      const orderResponse = await fetch(
        '/api/payments/create-order',
        {
          method: 'POST',

          headers: {
            'Content-Type': 'application/json',
          },

          body: JSON.stringify({
            amount: totalFee,
            serviceId,
          }),
        }
      )

      if (!orderResponse.ok) {
        const errorText =
          await orderResponse.text()

        console.error(
          'Payment order error:',
          errorText
        )

        toast.error(
          'Could not create payment order.'
        )

        return
      }

      const orderData =
        await orderResponse.json()

      if (!orderData?.orderId) {
        toast.error(
          'Payment order was not created.'
        )

        return
      }

      /* ------------------------------------------------------
         Razorpay options
      ------------------------------------------------------ */

      const razorpayKey =
        process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID

      if (!razorpayKey) {
        toast.error(
          'Razorpay key is missing. Check .env.local.'
        )

        return
      }

      const razorpay =
        new window.Razorpay({
          key: razorpayKey,

          amount:
            Math.round(totalFee * 100),

          currency: 'INR',

          name: 'MediQueue',

          description:
            `Token for ${service.name}`,

          order_id:
            orderData.orderId,

          prefill: {
            name:
              profile?.full_name || '',

            contact:
              profile?.phone || '',
          },

          theme: {
            color: '#1d7ef5',
          },

          handler: async (
            response: {
              razorpay_payment_id: string
            }
          ) => {
            try {
              await createTokenInDb(
                response.razorpay_payment_id
              )
            } finally {
              setBooking(false)
            }
          },

          modal: {
            ondismiss: () => {
              setBooking(false)

              toast(
                'Payment cancelled.',
                {
                  icon: 'ℹ️',
                }
              )
            },
          },
        })

      razorpay.open()
    } catch (error) {
      console.error(
        'Payment/booking error:',
        error
      )

      toast.error(
        'Payment could not be started. Please try again.'
      )
    } finally {
      /*
       * If Razorpay opens successfully, its handler controls
       * the final booking state.
       */
      if (!window.Razorpay) {
        setBooking(false)
      }
    }
  }

  /* ==========================================================
     Loading
  ========================================================== */

  if (loading) {
    return (
      <div className="min-h-screen gradient-bg flex items-center justify-center">
        <Loader2
          size={32}
          className="animate-spin"
          style={{
            color: 'var(--brand-400)',
          }}
        />
      </div>
    )
  }

  /* ==========================================================
     Hospital name
  ========================================================== */

  const hospitalName =
    (
      service as Service & {
        hospitals?: {
          name: string
        }
      }
    )?.hospitals?.name

  /* ==========================================================
     Confirmation screen
  ========================================================== */

  if (step === 'confirm' && bookedToken) {
    return (
      <div className="page-wrapper gradient-bg">
        <div className="max-w-2xl mx-auto px-4 py-8">

          <motion.div
            initial={{
              opacity: 0,
              scale: 0.95,
            }}
            animate={{
              opacity: 1,
              scale: 1,
            }}
            className="text-center"
          >

            <div className="w-20 h-20 rounded-full bg-emerald-400/10 border border-emerald-400/25 flex items-center justify-center mx-auto mb-6">
              <CheckCircle
                size={40}
                style={{
                  color:
                    'var(--emerald-400)',
                }}
              />
            </div>

            <h1 className="text-3xl font-black mb-2">
              You&apos;re in the queue!
            </h1>

            <p
              className="text-sm mb-8"
              style={{
                color:
                  'var(--text-secondary)',
              }}
            >
              {service?.name}
              {hospitalName
                ? ` — ${hospitalName}`
                : ''}
            </p>

            <div className="card p-8 mb-4">

              <p
                className="text-xs font-semibold mb-2 uppercase tracking-widest"
                style={{
                  color:
                    'var(--text-muted)',
                }}
              >
                Your Token
              </p>

              <div className="token-number">
                #{bookedToken.token_number}
              </div>

              <p
                className="text-sm mt-4"
                style={{
                  color:
                    'var(--text-secondary)',
                }}
              >
                Est. wait:{' '}
                <strong>
                  {
                    (queue?.waiting_count ??
                      0) *
                      (service?.avg_duration_minutes ??
                        15)
                  }{' '}
                  min
                </strong>
              </p>

            </div>

            <div className="flex gap-3">

              <Link
                href={`/token/${bookedToken.id}`}
                className="btn-primary flex-1"
              >
                Track My Token
                <Zap size={15} />
              </Link>

              <Link
                href="/dashboard"
                className="btn-ghost flex-1"
              >
                Dashboard
              </Link>

            </div>

          </motion.div>

        </div>
      </div>
    )
  }

  /* ==========================================================
     Main booking UI
  ========================================================== */

  return (
    <div className="page-wrapper gradient-bg">

      <div className="max-w-2xl mx-auto px-4 py-8">

        {/* Back */}

        <Link
          href="/dashboard"
          className="flex items-center gap-2 text-sm mb-8 hover:opacity-80 transition-opacity"
          style={{
            color:
              'var(--text-secondary)',
          }}
        >
          <ArrowLeft size={16} />
          Back to Dashboard
        </Link>

        {/* Heading */}

        <h1 className="text-2xl font-bold mb-1">
          Book Appointment
        </h1>

        <p
          className="text-sm mb-8"
          style={{
            color:
              'var(--text-secondary)',
          }}
        >
          {service?.name}
          {hospitalName
            ? ` — ${hospitalName}`
            : ''}
        </p>

        {/* ====================================================
            Stats
        ==================================================== */}

        <div className="grid grid-cols-3 gap-4 mb-8">

          {[
            {
              icon: Users,
              label: 'In Queue',
              value:
                queue?.waiting_count ?? 0,
              color:
                'var(--amber-400)',
            },

            {
              icon: Clock,
              label: 'Est. Wait',
              value: `${
                queue?.estimated_wait_minutes ??
                0
              }m`,
              color:
                'var(--brand-400)',
            },

            {
              icon:
                service?.name
                  ?.toLowerCase()
                  .includes('blood')
                  ? Droplets
                  : CreditCard,

              label: 'Fee/Person',

              value: isFree(service)
                ? 'Free'
                : `₹${service?.fee_per_person}`,

              color:
                'var(--emerald-400)',
            },
          ].map((item) => (
            <div
              key={item.label}
              className="card p-4 text-center"
            >
              <item.icon
                size={18}
                className="mx-auto mb-1.5"
                style={{
                  color: item.color,
                }}
              />

              <p
                className="text-lg font-black"
                style={{
                  fontFamily:
                    'Space Grotesk',
                  color: item.color,
                }}
              >
                {item.value}
              </p>

              <p
                className="text-xs"
                style={{
                  color:
                    'var(--text-muted)',
                }}
              >
                {item.label}
              </p>
            </div>
          ))}

        </div>

        {/* ====================================================
            Patients
        ==================================================== */}

        <div className="card p-6 mb-6">

          <div className="flex items-center justify-between mb-5">

            <h2 className="font-semibold text-sm">
              Patients ({patients.length})
            </h2>

            <button
              onClick={addPatient}
              className="btn-ghost py-1.5 px-3 text-xs"
              type="button"
            >
              <Plus size={13} />
              Add Patient
            </button>

          </div>

          <div className="space-y-4">

            {patients.map(
              (patient, index) => (
                <div
                  key={index}
                  className="p-4 rounded-xl"
                  style={{
                    background:
                      'var(--surface-2)',
                    border:
                      '1px solid var(--border-subtle)',
                  }}
                >

                  {/* Patient header */}

                  <div className="flex items-center justify-between mb-3">

                    <p
                      className="text-xs font-semibold"
                      style={{
                        color:
                          'var(--text-muted)',
                      }}
                    >
                      PATIENT {index + 1}
                    </p>

                    {index > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          removePatient(index)
                        }
                        className="text-xs"
                        style={{
                          color:
                            'var(--rose-500)',
                        }}
                      >
                        <Minus size={13} />
                      </button>
                    )}

                  </div>

                  {/* Patient ID */}

                  <input
                    className="input text-sm"
                    placeholder="Patient User ID (e.g. USR-000001)"
                    value={patient.userId}
                    onChange={(event) =>
                      lookupPatient(
                        index,
                        event.target.value
                      )
                    }
                    disabled={index === 0}
                    autoComplete="off"
                  />

                  {/* Current patient */}

                  {index === 0 &&
                    patient.profile && (
                      <div className="flex items-center gap-2 mt-2">

                        <CheckCircle
                          size={13}
                          style={{
                            color:
                              'var(--emerald-400)',
                          }}
                        />

                        <p
                          className="text-xs font-medium"
                          style={{
                            color:
                              'var(--emerald-400)',
                          }}
                        >
                          {patient.profile.full_name}
                          {' — '}
                          {patient.userId}
                        </p>

                      </div>
                    )}

                  {/* Additional valid patient */}

                  {index > 0 &&
                    patient.profile && (
                      <div className="flex items-center gap-2 mt-2">

                        <CheckCircle
                          size={13}
                          style={{
                            color:
                              'var(--emerald-400)',
                          }}
                        />

                        <p
                          className="text-xs font-medium"
                          style={{
                            color:
                              'var(--emerald-400)',
                          }}
                        >
                          {patient.profile.full_name}
                          {' — '}
                          {patient.userId}
                        </p>

                      </div>
                    )}

                  {/* Invalid ID */}

                  {index > 0 &&
                    patient.userId &&
                    !patient.profile && (
                      <div className="flex items-center gap-2 mt-2">

                        <AlertCircle
                          size={13}
                          style={{
                            color:
                              'var(--rose-500)',
                          }}
                        />

                        <p
                          className="text-xs"
                          style={{
                            color:
                              'var(--rose-500)',
                          }}
                        >
                          Patient ID not found
                        </p>

                      </div>
                    )}

                </div>
              )
            )}

          </div>

        </div>

        {/* ====================================================
            Total
        ==================================================== */}

        <div className="card p-5 mb-6">

          <div className="flex items-center justify-between">

            <div>

              <p
                className="text-xs"
                style={{
                  color:
                    'var(--text-muted)',
                }}
              >
                Total for {patients.length}{' '}
                patient
                {patients.length > 1
                  ? 's'
                  : ''}
              </p>

              {!isFree(service) && (
                <p
                  className="text-xs mt-0.5"
                  style={{
                    color:
                      'var(--text-muted)',
                  }}
                >
                  ₹
                  {service?.fee_per_person}{' '}
                  × {patients.length}
                </p>
              )}

            </div>

            <div className="text-right">

              {isFree(service) ? (
                <p
                  className="text-2xl font-black"
                  style={{
                    fontFamily:
                      'Space Grotesk',
                    color:
                      'var(--emerald-400)',
                  }}
                >
                  FREE
                </p>
              ) : (
                <p
                  className="text-2xl font-black"
                  style={{
                    fontFamily:
                      'Space Grotesk',
                    color:
                      'var(--brand-300)',
                  }}
                >
                  ₹{totalFee}
                </p>
              )}

            </div>

          </div>

        </div>

        {/* ====================================================
            Book button
        ==================================================== */}

        <button
          type="button"
          onClick={handleBook}
          disabled={
            booking ||
            patients.length === 0
          }
          className="btn-primary w-full py-4 text-base"
        >

          {booking ? (
            <>
              <Loader2
                size={18}
                className="animate-spin"
              />

              Processing…
            </>
          ) : isFree(service) ? (
            <>
              <CheckCircle size={18} />

              Get Free Token
            </>
          ) : (
            <>
              <CreditCard size={18} />

              Pay ₹{totalFee} & Get Token
            </>
          )}

        </button>

      </div>

    </div>
  )
}