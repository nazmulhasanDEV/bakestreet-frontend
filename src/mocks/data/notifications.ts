import type { AppNotification } from '@/types/notifications'

type SeedMessage = [name: string, about: 'Order' | 'Quote', body: string, hoursAgo: number, count: number, read?: boolean]

// Customers writing in about their orders and quotes.
const messages: SeedMessage[] = [
  ['Jaclyn', 'Quote', 'The link expired', 7, 2],
  ['Rochelle', 'Order', "I was told management would reach out however no one has. I understand you guys are a small team but I've been waiting since Tuesday and the party is this weekend.", 6, 2],
  ['Annie', 'Order', 'Of course', 4, 2],
  ['Matthew', 'Order', 'It was supposed to be the hand and the silhouette of Michael Jackson', 14, 2],
  ['Sheila', 'Order', 'I like it on the side with the gold stars! Thanks:)', 10, 2],
  ['Priya', 'Order', 'Can we change the lettering to rose gold instead of plain gold?', 2, 1],
  ['Marcus', 'Order', 'Running about 15 minutes late for pickup, sorry!', 1, 1],
  ['Alicia', 'Quote', 'Is the three-tier price including delivery to the venue?', 3, 3],
  ['Grace', 'Order', 'Could I add a second dozen of the lemon cupcakes?', 8, 1],
  ['Hannah', 'Quote', 'Pastel blue is perfect. Do you have a photo of a similar one?', 9, 2],
  ['Leo', 'Order', 'Thank you, the cupcakes were a hit at the office 🎉', 12, 1],
  ['Dana', 'Order', 'Do you have gluten-free croissants on Saturdays?', 16, 1],
  ['Corner Cup Café', 'Order', 'Please bump next week to 60 plain croissants.', 18, 2],
  ['Tom', 'Quote', 'What would a sourdough subscription cost for 2 loaves a week?', 20, 1],
  // Already read: not in "Unread Notifications".
  ['Olivia', 'Order', 'Picked it up, looks amazing!', 26, 1, true],
  ['Ben', 'Quote', 'We went with another option, thanks anyway.', 30, 1, true],
  ['Fatima', 'Order', 'Is nut-free possible for the birthday cake?', 34, 2, true],
  ['Kenji', 'Order', 'Great, see you at 10.', 40, 1, true],
  ['Rosa', 'Quote', 'Can you do a smaller version for 12 people?', 46, 3, true],
  ['Ethan', 'Order', 'Payment went through on my end.', 52, 1, true],
]

export function createNotificationsSeed(now: Date): AppNotification[] {
  const hoursAgo = (h: number) => new Date(now.getTime() - h * 3_600_000).toISOString()

  const appVersion = (id: string, h: number, read = false): AppNotification => ({
    id,
    kind: 'app_version',
    status: read ? 'read' : 'unread',
    title: 'New App Version',
    body: '4.6.22 is now available. View release notes.',
    createdAt: hoursAgo(h),
    messageCount: null,
  })

  return [
    appVersion('ntf_version_4_6_22_a', 5),
    appVersion('ntf_version_4_6_22_b', 5.05),
    appVersion('ntf_version_4_6_21', 72, true),
    ...messages.map(
      ([name, about, body, h, count, read], i): AppNotification => ({
        id: `ntf_msg_${i + 1}`,
        kind: 'customer_message',
        status: read ? 'read' : 'unread',
        title: `${name} messaged about ${about === 'Order' ? 'an Order' : 'a Quote'}`,
        body,
        createdAt: hoursAgo(h),
        messageCount: count,
      }),
    ),
  ]
}
