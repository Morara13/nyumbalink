import { randomUUID } from 'node:crypto'
import { CHARGES_ON, FEES } from '../src/fees.js'

// The browser says what is being paid for. The price is always decided here.
const PAYMENTS = {
  viewing: { amount: FEES.viewing, label: 'Kodi254 viewing fee' },
  rentalListing: { amount: FEES.rentalListing, label: 'Kodi254 rental listing fee' },
  shortStayListing: { amount: FEES.shortStayListing, label: 'Kodi254 short stay listing fee' },
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({ error: 'Method not allowed' })
  }
  if (!CHARGES_ON) return res.status(403).json({ error: 'Payments are switched off at the moment.' })

  const { phone, kind } = req.body || {}
  const payment = Object.hasOwn(PAYMENTS, String(kind)) ? PAYMENTS[kind] : null
  if (!payment) return res.status(400).json({ error: 'Unknown payment type.' })

  const digits = String(phone || '').replace(/\D/g, '')
  const number = /^0[17]\d{8}$/.test(digits) ? '254' + digits.slice(1) : digits
  if (!/^254[17]\d{8}$/.test(number)) return res.status(400).json({ error: 'Enter a valid Kenyan number e.g. 0712 345 678' })

  // No VITE_ prefix: names that start with VITE_ can end up in the public website code.
  const { INTASEND_SECRET_KEY, INTASEND_PUBLISHABLE_KEY } = process.env
  if (!INTASEND_SECRET_KEY || !INTASEND_PUBLISHABLE_KEY) {
    console.error('IntaSend keys are missing from the environment variables')
    return res.status(500).json({ error: 'Payments are not available right now. Please contact us on WhatsApp.' })
  }

  try {
    const response = await fetch('https://payment.intasend.com/api/v1/payment/mpesa-stk-push/', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-IntaSend-Public-API-Key': INTASEND_PUBLISHABLE_KEY,
        'Authorization': 'Bearer ' + INTASEND_SECRET_KEY,
      },
      body: JSON.stringify({ phone_number: number, amount: payment.amount, narrative: payment.label, api_ref: `${kind}-${randomUUID()}`, currency: 'KES' }),
      signal: AbortSignal.timeout(9000),
    })
    const data = await response.json().catch(() => ({}))
    if (response.ok && data.invoice?.invoice_id) return res.status(200).json({ success: true, invoice_id: data.invoice.invoice_id })

    // Details go to the Vercel logs only. Customers get a simple message.
    console.error('IntaSend refused the request', response.status, data.detail || data.errors || '')
    return res.status(502).json({ error: 'M-Pesa could not start the payment. Check the number and try again.' })
  } catch (e) {
    console.error('IntaSend request failed:', e.message)
    return res.status(504).json({ error: 'We did not get a clear answer from M-Pesa. If a prompt appears on your phone, do not request another one.' })
  }
}
