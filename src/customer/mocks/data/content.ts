import type { Faq, FlavorEntry } from '@/customer/types/storefront'

// The Flavors and FAQ pages as they are on thebakeryhouse.net (the bakery's own content; names kept exactly, typos included).

const entries = (names: string[]): FlavorEntry[] => names.map((name) => ({ name, description: '' }))

export const FLAVORS = {
  flavors: entries(['Chocolate', 'Vanilla', 'Carrot', 'Coconut ', 'Devils Food', 'Funfetti', 'Lemon', 'Oreo', 'Red Velvet', 'Strawberry', 'Vanilla w/ Blueberry', 'Vanilla w/ Choc Chips']),
  fillings: entries(['Vanilla Buttercream', 'Chocolate', 'No Filling', 'Coconut', 'Cream Cheese', 'Lemon Buttercream', 'Mocha', 'Oreo', 'Rasberry Buttercream', 'Strawberry Buttercream', 'Vegan Chocolate', 'Vegan Vanilla', 'Peanut Butter Buttercream']),
}

export const FAQS: Faq[] = [
  { question: 'How far in advance should I book my cake?', answer: 'We recommend booking as soon as your event date is finalized. Bookings are on a first-serve basis and we are usually fully-booked weeks in advance.' },
  { question: 'Why do I need to pay now?', answer: "Custom cakes are made to order and a lot of work goes into designing, planning, prepping & ordering supplies. This takes significant time & resources and we're only able to do this for confirmed bookings." },
  { question: 'What happens after I pay?', answer: "We'll send you an order confirmation with your payment & order details. Our team will review all details & contact you if we have any questions about your order." },
  { question: 'Can I make changes after I book my cake?', answer: 'Yes, we can accomodate changes until a few days before the event date. You can ask to change things like colors, inscription, flavor, filling, etc. You can also add items to your order like matching cupcakes, cookies. Some changes may require additional payment.' },
]
