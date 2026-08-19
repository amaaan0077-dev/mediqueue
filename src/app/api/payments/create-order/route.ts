import { NextRequest, NextResponse } from 'next/server'
import Razorpay from 'razorpay'

export async function POST(req: NextRequest) {
  try {
    const key_id = process.env.RAZORPAY_KEY_ID || 'rzp_test_placeholder'
    const key_secret = process.env.RAZORPAY_KEY_SECRET || 'secret_placeholder'

    const razorpay = new Razorpay({ key_id, key_secret })

    const { amount, serviceId } = await req.json()

    const order = await razorpay.orders.create({
      amount: Math.round(amount * 100),
      currency: 'INR',
      notes: { service_id: serviceId },
    })

    return NextResponse.json({ orderId: order.id })
  } catch (err) {
    console.error('Razorpay order error:', err)
    return NextResponse.json({ error: 'Failed to create order' }, { status: 500 })
  }
}