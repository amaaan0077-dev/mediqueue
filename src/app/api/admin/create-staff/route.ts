import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export async function POST(req: NextRequest) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co'
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || 'placeholder'

    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey)

    const { name, email, password, hospital_id, role } = await req.json()

    if (!name || !email || !password || !hospital_id) {
      return NextResponse.json({ error: 'All fields are required' }, { status: 400 })
    }

    const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    })

    if (authError) {
      return NextResponse.json({ error: authError.message }, { status: 400 })
    }

    const { error: staffError } = await supabaseAdmin.from('staff_users').insert({
      id: authData.user.id,
      name,
      email,
      hospital_id,
      role: role || 'staff',
    })

    if (staffError) {
      await supabaseAdmin.auth.admin.deleteUser(authData.user.id)
      return NextResponse.json({ error: staffError.message }, { status: 400 })
    }

    return NextResponse.json({ success: true, userId: authData.user.id })
  } catch (err) {
    console.error('Create staff error:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}