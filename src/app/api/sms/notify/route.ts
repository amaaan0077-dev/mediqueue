import { NextRequest, NextResponse } from 'next/server'
import twilio from 'twilio'

export async function POST(req: NextRequest) {
  try {
    const sid = process.env.TWILIO_ACCOUNT_SID || 'AC_placeholder'
    const token = process.env.TWILIO_AUTH_TOKEN || 'token_placeholder'
    const fromNumber = process.env.TWILIO_PHONE_NUMBER || '+10000000000'

    const client = twilio(sid, token)

    const { phone, tokenNumber, queueLength } = await req.json()

    const formattedPhone = phone.startsWith('+') ? phone : `+91${phone}`

    await client.messages.create({
      body: `MediQueue Alert: Only ${queueLength} tokens remain before your Token #${tokenNumber}. Please head to the hospital now to avoid losing your slot.`,
      from: fromNumber,
      to: formattedPhone,
    })

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('SMS error:', err)
    return NextResponse.json({ success: false, error: 'SMS failed but token is valid' })
  }
}