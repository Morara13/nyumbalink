// Used by both the website (App.jsx) and the payment server (api/mpesa.js),
// so the price people see is always the price M-Pesa asks for.
//
// CHARGES_ON: false = listing and contacting are free, and no M-Pesa prompt can be sent.
//             true  = the fees below are charged and shown across the site.
export const CHARGES_ON = false
export const FEES = { viewing: 250, rentalListing: 300, shortStayListing: 500 }
