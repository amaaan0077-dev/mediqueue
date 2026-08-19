'use client'

import { useEffect, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import { createClient } from '@/lib/supabase/client'
import type { Token, StaffUser, Service } from '@/lib/types'
import toast from 'react-hot-toast'
import {
  Activity,
  Clock,
  CheckCircle,
  XCircle,
  LogOut,
  Bell,
  RefreshCw,
  Loader2,
  Shield
} from 'lucide-react'

type ProfileData = {
  full_name?: string
  user_id?: string
  phone?: string
}

export default function StaffDashboard() {
  const router = useRouter()
  const supabase = createClient()

  const [staff, setStaff] = useState<StaffUser | null>(null)
  const [services, setServices] = useState<Service[]>([])
  const [selectedService, setSelected] = useState<string>('')
  const [queue, setQueue] = useState<Token[]>([])
  const [currentToken, setCurrent] = useState<Token | null>(null)
  const [loading, setLoading] = useState(true)
  const [calling, setCalling] = useState(false)
  const [noShowTimer, setNoShowTimer] =
    useState<NodeJS.Timeout | null>(null)

  // ==========================================================
  // FETCH QUEUE
  // ==========================================================

  const fetchQueue = useCallback(
    async (serviceId: string) => {
      if (!serviceId) return

      const { data, error } = await supabase
        .from('tokens')
        .select('*, profiles(full_name, user_id, phone)')
        .eq('service_id', serviceId)
        .in('status', ['waiting', 'called', 'serving'])
        .order('token_number', { ascending: true })

      if (error) {
        console.error('Queue fetch error:', error)
        toast.error('Unable to load queue')
        return
      }

      const tokens = (data || []) as Token[]

      setQueue(tokens)

      // Only SERVING is considered the current token.
      const servingToken =
        tokens.find((t) => t.status === 'serving') || null

      setCurrent(servingToken)
    },
    [supabase]
  )

  // ==========================================================
  // LOAD STAFF PAGE
  // ==========================================================

  const loadPage = useCallback(async () => {
    setLoading(true)

    const {
      data: { user }
    } = await supabase.auth.getUser()

    if (!user) {
      router.push('/staff/login')
      return
    }

    const {
      data: staffData,
      error: staffError
    } = await supabase
      .from('staff_users')
      .select('*, hospitals(*)')
      .eq('id', user.id)
      .single()

    if (staffError || !staffData) {
      console.error('Staff error:', staffError)
      toast.error('Staff account not found')
      router.push('/staff/login')
      return
    }

    setStaff(staffData)

    const {
      data: svcs,
      error: servicesError
    } = await supabase
      .from('services')
      .select('*')
      .eq('hospital_id', staffData.hospital_id)
      .eq('is_active', true)
      .order('name')

    if (servicesError) {
      console.error('Services error:', servicesError)
      toast.error('Unable to load services')
    }

    setServices(svcs || [])

    if (svcs && svcs.length > 0) {
      const firstService = svcs[0].id

      setSelected(firstService)

      await fetchQueue(firstService)
    }

    setLoading(false)
  }, [supabase, router, fetchQueue])

  useEffect(() => {
    loadPage()
  }, [loadPage])

  // ==========================================================
  // REALTIME QUEUE
  // ==========================================================

  useEffect(() => {
    if (!selectedService) return

    const channel = supabase
      .channel(`staff-queue-${selectedService}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'tokens',
          filter: `service_id=eq.${selectedService}`
        },
        () => {
          fetchQueue(selectedService)
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [supabase, selectedService, fetchQueue])

  // ==========================================================
  // SMS ALERT
  // ==========================================================

  const sendSmsAlert = async (
    phone: string,
    tokenNumber: number,
    queueLength: number
  ) => {
    try {
      await fetch('/api/sms/notify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          phone,
          tokenNumber,
          queueLength
        })
      })
    } catch (error) {
      console.error('SMS error:', error)
    }
  }

  // ==========================================================
  // CALL NEXT TOKEN
  //
  // Example:
  //
  // #10 SERVING
  // #11 WAITING
  // #12 WAITING
  //
  // Click Call Next
  //
  // #10 DONE
  // #11 SERVING
  // #12 WAITING
  // ==========================================================

  const callNext = async () => {
    if (!selectedService) {
      toast.error('Please select a service')
      return
    }

    if (calling) return

    setCalling(true)

    try {
      // ------------------------------------------------------
      // Get the latest queue directly from Supabase.
      // This prevents two staff clicks from using stale data.
      // ------------------------------------------------------

      const {
        data: latestQueue,
        error: queueError
      } = await supabase
        .from('tokens')
        .select('*, profiles(full_name, user_id, phone)')
        .eq('service_id', selectedService)
        .in('status', ['waiting', 'serving'])
        .order('token_number', { ascending: true })

      if (queueError) {
        throw queueError
      }

      const tokens = (latestQueue || []) as Token[]

      // ------------------------------------------------------
      // CURRENT SERVING TOKEN
      // ------------------------------------------------------

      const current =
        tokens.find((t) => t.status === 'serving') || null

      // ------------------------------------------------------
      // NEXT WAITING TOKEN
      // ------------------------------------------------------

      const next =
        tokens.find((t) => t.status === 'waiting') || null

      // No waiting token
      if (!next) {
        toast.error('No more tokens in queue')
        return
      }

      // ------------------------------------------------------
      // COMPLETE CURRENT TOKEN
      // ------------------------------------------------------

      if (current) {
        const {
          error: completeError
        } = await supabase
          .from('tokens')
          .update({
            status: 'done',
            served_at: new Date().toISOString()
          })
          .eq('id', current.id)
          .eq('status', 'serving')

        if (completeError) {
          throw completeError
        }
      }

      // ------------------------------------------------------
      // START NEXT TOKEN
      // ------------------------------------------------------

      const {
        error: nextError
      } = await supabase
        .from('tokens')
        .update({
          status: 'serving',
          called_at: new Date().toISOString()
        })
        .eq('id', next.id)
        .eq('status', 'waiting')

      if (nextError) {
        throw nextError
      }

      // ------------------------------------------------------
      // REFRESH QUEUE
      // ------------------------------------------------------

      await fetchQueue(selectedService)

      toast.success(
        `Token #${next.token_number} is now serving`
      )

      // ------------------------------------------------------
      // SMS ALERT
      //
      // Alert the patient who is 5 positions behind.
      // ------------------------------------------------------

      const waitingTokens = tokens
        .filter((t) => t.status === 'waiting')
        .sort(
          (a, b) => a.token_number - b.token_number
        )

      const nextIndex = waitingTokens.findIndex(
        (t) => t.id === next.id
      )

      if (nextIndex >= 0) {
        const alertIndex = nextIndex + 5

        if (alertIndex < waitingTokens.length) {
          const alertToken = waitingTokens[alertIndex]

          const phone = (
            alertToken.profiles as ProfileData
          )?.phone

          if (phone) {
            await sendSmsAlert(
              phone,
              alertToken.token_number,
              alertIndex - nextIndex
            )
          }
        }
      }

      // ------------------------------------------------------
      // CLEAR OLD TIMER
      // ------------------------------------------------------

      if (noShowTimer) {
        clearTimeout(noShowTimer)
        setNoShowTimer(null)
      }

      // ------------------------------------------------------
      // 2-MINUTE NO-SHOW TIMER
      //
      // If the current serving token is still serving after
      // 2 minutes, we do NOT automatically mark it no-show.
      //
      // The staff can manually choose No Show.
      //
      // This avoids accidentally cancelling a patient who is
      // actually being served.
      // ------------------------------------------------------

    } catch (error) {
      console.error('CALL NEXT ERROR:', error)

      toast.error(
        error instanceof Error
          ? error.message
          : 'Unable to call next token'
      )

      await fetchQueue(selectedService)

    } finally {
      setCalling(false)
    }
  }

  // ==========================================================
  // MARK CURRENT TOKEN SERVED
  // ==========================================================

  const markServed = async (tokenId: string) => {
    try {
      const { error } = await supabase
        .from('tokens')
        .update({
          status: 'done',
          served_at: new Date().toISOString()
        })
        .eq('id', tokenId)
        .eq('status', 'serving')

      if (error) {
        throw error
      }

      if (noShowTimer) {
        clearTimeout(noShowTimer)
        setNoShowTimer(null)
      }

      await fetchQueue(selectedService)

      toast.success('Token completed successfully')
    } catch (error) {
      console.error('MARK SERVED ERROR:', error)

      toast.error(
        error instanceof Error
          ? error.message
          : 'Unable to complete token'
      )
    }
  }

  // ==========================================================
  // MARK NO SHOW
  // ==========================================================

  const markNoShow = async (
    tokenId: string,
    tokenNumber: number
  ) => {
    try {
      const returnTime = new Date(
        Date.now() + 15 * 60 * 1000
      ).toISOString()

      const { error } = await supabase
        .from('tokens')
        .update({
          status: 'no_show',
          no_show_at: new Date().toISOString(),
          return_eligible_at: returnTime
        })
        .eq('id', tokenId)
        .eq('status', 'serving')

      if (error) {
        throw error
      }

      if (noShowTimer) {
        clearTimeout(noShowTimer)
        setNoShowTimer(null)
      }

      await fetchQueue(selectedService)

      toast.error(
        `Token #${tokenNumber} marked as No Show`
      )
    } catch (error) {
      console.error('NO SHOW ERROR:', error)

      toast.error(
        error instanceof Error
          ? error.message
          : 'Unable to mark token as no-show'
      )
    }
  }

  // ==========================================================
  // LOGOUT
  // ==========================================================

  const handleLogout = async () => {
    await supabase.auth.signOut()
    router.push('/staff/login')
  }

  // ==========================================================
  // COUNTS
  // ==========================================================

  const waitingCount = queue.filter(
    (t) => t.status === 'waiting'
  ).length

  const activeCount = queue.filter(
    (t) => t.status === 'serving'
  ).length

  // ==========================================================
  // LOADING
  // ==========================================================

  if (loading) {
    return (
      <div className="min-h-screen gradient-bg flex items-center justify-center">
        <Loader2
          size={32}
          className="animate-spin"
          style={{
            color: 'var(--brand-400)'
          }}
        />
      </div>
    )
  }

  // ==========================================================
  // PAGE
  // ==========================================================

  return (
    <div className="page-wrapper gradient-bg">

      {/* ======================================================
          NAVBAR
      ======================================================= */}

      <nav className="glass sticky top-0 z-50 border-b border-[var(--border-subtle)]">

        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-4">

          <div className="flex items-center gap-3">

            <div className="w-8 h-8 rounded-lg bg-[var(--brand-500)] flex items-center justify-center">

              <Activity
                size={16}
                className="text-white"
              />

            </div>

            <div>

              <p className="text-sm font-bold leading-none">
                MediQueue Staff
              </p>

              <p
                className="text-xs"
                style={{
                  color: 'var(--text-muted)'
                }}
              >
                {
                  (
                    staff as StaffUser & {
                      hospitals?: {
                        name: string
                      }
                    }
                  )?.hospitals?.name
                }
              </p>

            </div>

          </div>

          <div className="flex items-center gap-3">

            <div className="badge badge-blue">

              <Shield size={11} />

              {staff?.role === 'admin'
                ? 'Admin'
                : 'Staff'}

            </div>

            <span className="text-sm font-medium">
              {staff?.name}
            </span>

            <button
              onClick={handleLogout}
              className="btn-ghost py-2 px-3"
            >
              <LogOut size={14} />
            </button>

          </div>

        </div>

      </nav>

      {/* ======================================================
          MAIN
      ======================================================= */}

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">

        <div className="flex flex-col lg:flex-row gap-6">

          {/* ==================================================
              LEFT SIDEBAR
          =================================================== */}

          <div className="w-full lg:w-80 space-y-5 flex-shrink-0">

            {/* SERVICE */}

            <div className="card p-5">

              <h3 className="text-sm font-semibold mb-3">
                Service
              </h3>

              <div className="space-y-2">

                {services.map((service) => (

                  <button
                    key={service.id}
                    onClick={() => {
                      setSelected(service.id)
                      fetchQueue(service.id)
                    }}
                    className="w-full text-left p-3 rounded-xl text-sm font-medium transition-all"
                    style={{
                      background:
                        selectedService === service.id
                          ? 'hsl(210 88% 45% / .12)'
                          : 'var(--surface-2)',

                      border:
                        `1px solid ${
                          selectedService === service.id
                            ? 'var(--brand-500)'
                            : 'var(--border-subtle)'
                        }`,

                      color:
                        selectedService === service.id
                          ? 'var(--brand-300)'
                          : 'var(--text-secondary)'
                    }}
                  >
                    {service.name}
                  </button>

                ))}

                {services.length === 0 && (
                  <p
                    className="text-xs"
                    style={{
                      color: 'var(--text-muted)'
                    }}
                  >
                    No active services found.
                  </p>
                )}

              </div>

            </div>

            {/* STATS */}

            <div className="grid grid-cols-2 gap-3">

              <div className="stat-card">

                <Clock
                  size={16}
                  style={{
                    color: 'var(--amber-400)'
                  }}
                />

                <p
                  className="text-2xl font-black"
                  style={{
                    fontFamily: 'Space Grotesk',
                    color: 'var(--amber-400)'
                  }}
                >
                  {waitingCount}
                </p>

                <p
                  className="text-xs"
                  style={{
                    color: 'var(--text-muted)'
                  }}
                >
                  Waiting
                </p>

              </div>

              <div className="stat-card">

                <Bell
                  size={16}
                  style={{
                    color: 'var(--brand-400)'
                  }}
                />

                <p
                  className="text-2xl font-black"
                  style={{
                    fontFamily: 'Space Grotesk',
                    color: 'var(--brand-400)'
                  }}
                >
                  {activeCount}
                </p>

                <p
                  className="text-xs"
                  style={{
                    color: 'var(--text-muted)'
                  }}
                >
                  Serving
                </p>

              </div>

            </div>

            {/* =================================================
                CALL NEXT BUTTON
            ================================================== */}

            <motion.button
              onClick={callNext}
              disabled={
                calling ||
                waitingCount === 0
              }
              className="btn-primary w-full py-5 text-base disabled:opacity-50"
              whileTap={{
                scale: 0.97
              }}
            >

              {calling ? (
                <>
                  <Loader2
                    size={18}
                    className="animate-spin"
                  />

                  Updating Queue…
                </>
              ) : (
                <>
                  <Bell size={18} />

                  {waitingCount === 0
                    ? 'No Waiting Tokens'
                    : 'Call Next Token'}
                </>
              )}

            </motion.button>

            {/* =================================================
                CURRENT TOKEN
            ================================================== */}

            <AnimatePresence>

              {currentToken && (

                <motion.div
                  className="card p-5"
                  style={{
                    background:
                      'hsl(210 88% 45% / .08)',
                    borderColor:
                      'hsl(210 88% 45% / .2)'
                  }}
                  initial={{
                    opacity: 0,
                    y: 10
                  }}
                  animate={{
                    opacity: 1,
                    y: 0
                  }}
                  exit={{
                    opacity: 0
                  }}
                >

                  <p
                    className="text-xs font-semibold mb-3 uppercase tracking-widest"
                    style={{
                      color: 'var(--text-muted)'
                    }}
                  >
                    Currently Serving
                  </p>

                  <div className="token-number mb-1">
                    #{currentToken.token_number}
                  </div>

                  <p className="text-sm font-semibold mb-1">

                    {
                      (
                        currentToken.profiles as ProfileData
                      )?.full_name ||
                      'Unknown Patient'
                    }

                  </p>

                  <p
                    className="text-xs mb-4"
                    style={{
                      color: 'var(--text-muted)',
                      fontFamily: 'monospace'
                    }}
                  >

                    {
                      (
                        currentToken.profiles as ProfileData
                      )?.user_id ||
                      'No Patient ID'
                    }

                  </p>

                  <div className="flex gap-2">

                    <button
                      onClick={() =>
                        markServed(
                          currentToken.id
                        )
                      }
                      className="btn-success flex-1 py-2 text-xs"
                    >
                      <CheckCircle size={13} />
                      Complete
                    </button>

                    <button
                      onClick={() =>
                        markNoShow(
                          currentToken.id,
                          currentToken.token_number
                        )
                      }
                      className="btn-danger flex-1 py-2 text-xs"
                    >
                      <XCircle size={13} />
                      No Show
                    </button>

                  </div>

                </motion.div>

              )}

            </AnimatePresence>

          </div>

          {/* ==================================================
              QUEUE
          =================================================== */}

          <div className="flex-1">

            <div className="flex items-center justify-between mb-4">

              <h2 className="section-title">
                Live Queue
              </h2>

              <button
                onClick={() =>
                  fetchQueue(selectedService)
                }
                className="btn-ghost py-2 px-3 text-xs"
              >
                <RefreshCw size={13} />
                Refresh
              </button>

            </div>

            <div className="space-y-3">

              {queue.length === 0 ? (

                <div className="card p-12 text-center">

                  <Activity
                    size={32}
                    className="mx-auto mb-3"
                    style={{
                      color: 'var(--text-muted)'
                    }}
                  />

                  <p
                    style={{
                      color: 'var(--text-muted)'
                    }}
                  >
                    Queue is empty
                  </p>

                </div>

              ) : (

                queue.map((token, index) => {

                  const isServing =
                    token.status === 'serving'

                  const isWaiting =
                    token.status === 'waiting'

                  return (

                    <motion.div
                      key={token.id}
                      initial={{
                        opacity: 0,
                        x: -10
                      }}
                      animate={{
                        opacity: 1,
                        x: 0
                      }}
                      transition={{
                        delay: index * 0.04
                      }}
                      className="card p-4 flex items-center gap-4"
                      style={{
                        background:
                          isServing
                            ? 'hsl(210 88% 45% / .08)'
                            : 'var(--surface-1)',

                        borderColor:
                          isServing
                            ? 'hsl(210 88% 45% / .2)'
                            : 'var(--border-subtle)'
                      }}
                    >

                      {/* TOKEN NUMBER */}

                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                        style={{
                          background:
                            isServing
                              ? 'hsl(210 88% 45% / .15)'
                              : 'var(--surface-2)'
                        }}
                      >

                        <span
                          className="text-sm font-black"
                          style={{
                            fontFamily:
                              'Space Grotesk',

                            color:
                              isServing
                                ? 'var(--brand-300)'
                                : 'var(--text-muted)'
                          }}
                        >
                          #{token.token_number}
                        </span>

                      </div>

                      {/* PATIENT */}

                      <div className="flex-1 min-w-0">

                        <p className="text-sm font-semibold truncate">

                          {
                            (
                              token.profiles as ProfileData
                            )?.full_name ||
                            'Unknown'
                          }

                        </p>

                        <p
                          className="text-xs"
                          style={{
                            color:
                              'var(--text-muted)',
                            fontFamily:
                              'monospace'
                          }}
                        >

                          {
                            (
                              token.profiles as ProfileData
                            )?.user_id
                          }

                          {' · '}

                          {token.num_patients}p

                        </p>

                      </div>

                      {/* STATUS */}

                      <div className="flex items-center gap-2 flex-shrink-0">

                        <span
                          className="status-dot"
                          style={{
                            background:
                              isServing
                                ? 'var(--brand-400)'
                                : 'var(--amber-400)'
                          }}
                        />

                        <span
                          className="text-xs capitalize"
                          style={{
                            color:
                              'var(--text-secondary)'
                          }}
                        >

                          {token.status.replace(
                            '_',
                            ' '
                          )}

                        </span>

                      </div>

                    </motion.div>

                  )

                })

              )}

            </div>

          </div>

        </div>

      </div>

    </div>
  )
}