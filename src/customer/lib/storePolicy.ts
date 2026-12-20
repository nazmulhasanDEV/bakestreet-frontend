/**
 * The Store Policy text. On the live site it's built into the website (the platform's standard policy, not loaded per
 * bakery), so it lives here too. Shown on /store-policy and linked from checkout.
 */
export const STORE_POLICY_INTRO = 'The following policies are applicable to all orders placed online, in-store and over the phone.'

export const STORE_POLICY: { title: string; text: string }[] = [
  {
    title: 'Order Cancellation policy',
    text: 'Cancellations made seven (7) or more days prior to the order due date are eligible for a partial refund based on the total amount paid. Customers who have paid fifty percent (50%) or less of the total order amount will not be entitled to any refund. Customers who have paid more than fifty percent (50%) will receive a refund equal to the amount paid in excess of fifty percent (50%) of the total order amount. No refunds will be issued for cancellations made within seven (7) days of the order due date. Refunds may take up to five (5) business days to process.',
  },
  { title: 'Late Payment Policy', text: 'If your order is not paid in full by the balance due date, your order will be canceled and there will be no refunds.' },
  {
    title: 'Fulfillment Policy',
    text: "Orders must be picked up at the scheduled date and time. If we're not informed of a delay, the order will be held only until close of business that day. No refunds or credits will be issued for missed pickups. For deliveries, someone 18 or older must be present to receive the order. If no one is available, the order will be returned to the bakery. A redelivery can be arranged, but a new delivery fee will apply and may be equal to or higher than the original.",
  },
  {
    title: 'Returns & Refund policy',
    text: 'All custom orders are handcrafted, made-to-order and perishable. Each product is hand-made and some design variation should be expected. We ask that you closely inspect your order during pickup or delivery. You are solely responsible for any damage to the items thereafter. Custom cakes and treats are very fragile and damage can happen if not handled properly during transportation & setup. Damage may also happen due to exposure to excessive heat & humidity, which may result in the appearance of cracks, smudges, melted icing/frosting, colors changes and other structural & cosmetic issues. We cannot be held liable for any damage when the items are in your possession. Furthermore, due to the highly subjective nature of taste, we are unable to offer any refund if you find the taste unsatisfactory.',
  },
]
