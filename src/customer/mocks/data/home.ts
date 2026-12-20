import type { Location, OpeningHours, StorefrontHome } from '@/customer/types/storefront'

// The Home page as it is on thebakeryhouse.net (text, photos, reviews and stores copied from the live site).

const HOURS: OpeningHours[] = [
  { day: 0, opens: '08:00', closes: '15:00' },
  { day: 1, opens: '07:30', closes: '18:00' },
  { day: 2, opens: '07:30', closes: '18:00' },
  { day: 3, opens: '07:30', closes: '18:00' },
  { day: 4, opens: '07:30', closes: '19:00' },
  { day: 5, opens: '07:30', closes: '19:00' },
  { day: 6, opens: '08:00', closes: '18:00' },
]

const LOCATIONS: Location[] = [
  { id: 'str_bryn-mawr', name: 'Bryn Mawr Store', street: '604 W. Lancaster Ave.', cityLine: 'Bryn Mawr, PA 19010', phone: '+16105254139', hours: HOURS },
  { id: 'str_paoli', name: 'Paoli Store', street: '35 W Lancaster Ave', cityLine: 'Paoli, PA 19301', phone: '+16107732700', hours: HOURS },
]

const item = (id: string, name: string, image: string, path: string) => ({ id, name, imageUrl: `/images/items/${image}`, path })

export const HOME: StorefrontHome = {
  business: {
    name: 'The Bakery House',
    tagline: 'Sweetening life on the Main Line since 1989',
    logoUrl: '/images/home/logo.webp',
    heroUrl: '/images/home/hero.jpg',
    contact: { phone: '+16105254139', email: 'thebakeryhouse604@gmail.com' },
  },
  gallery: Array.from({ length: 16 }, (_, n) => ({ url: `/images/home/gallery/${String(n + 1).padStart(2, '0')}.jpg`, alt: `Custom cake ${n + 1}` })),
  customCakes: {
    title: 'Custom Cakes & Treats',
    text: 'From elegant cakes to delightful treats, we bring your vision to life for every special occasion',
  },
  bestsellers: [
    item('WGflH9Mkirg8lcxHpjY8', 'Croissant', 'croissant.jpg', '/shop/breakfast/croissant-WGflH9Mkirg8lcxHpjY8'),
    item('QuzgbueyvBaRzAgCUeL6', 'Chicken Salad ~ Award Winning!', 'chicken-salad-award-winning.jpg', '/shop/savory/chicken-salad-award-winning-QuzgbueyvBaRzAgCUeL6'),
    item('0MC6ItCkN6cYbPtTIEWM', 'TBH cake cups', 'tbh-cake-cups.jpg', '/shop/desserts/tbh-cake-cups-0MC6ItCkN6cYbPtTIEWM'),
    item('LvR3k9JUTkHVlIb59ijj', 'Scones', 'scones.jpg', '/shop/breakfast/scones-LvR3k9JUTkHVlIb59ijj'),
    item('cHnda2iuOLVoUAdB22QY', 'Loaf', 'loaf.jpg', '/shop/pound-loaves/loaf-cHnda2iuOLVoUAdB22QY'),
    item('N8XscMug1KVJ6kFA5JyT', 'Bars', 'bars.jpg', '/shop/bars/bars-N8XscMug1KVJ6kFA5JyT'),
    item('iWaaEXO8eAzeOb49vexU', 'Muffin', 'muffin.jpg', '/shop/breakfast/muffin-iWaaEXO8eAzeOb49vexU'),
    item('W2rYBgfBTHLx1bshRpYh', 'Cinnamon Twist', 'cinnamon-twist.jpg', '/shop/breakfast/cinnamon-twist-W2rYBgfBTHLx1bshRpYh'),
    item('kHxFUIQM0XAA0ZatQY78', 'Chocolate covered strawberries', 'chocolate-covered-strawberries.jpg', '/shop/mini-desserts/chocolate-covered-strawberries-kHxFUIQM0XAA0ZatQY78'),
    item('KgBRCRKjlEN8ojVO8XkC', 'Counter Cakes', 'counter-cakes.jpg', '/shop/speciality-cakes/counter-cakes-KgBRCRKjlEN8ojVO8XkC'),
  ],
  reviews: [
    { id: 'rev_1', author: 'Anita S.', initial: 'A', rating: 5, source: 'google', text: 'Absolutely delicious. The cake was so moist and spongy. The whipped cream was so fresh and not sweet at all. The strawberries were huge. No one refused a piece. Most people would’ve liked to have a second. As usual the Bakery house is the best.' },
    { id: 'rev_2', author: 'Lydia O.', initial: null, rating: 5, source: 'google', text: 'Amazing experience with the bakery house always! I’ve shopped there for so many occasions (birthdays, work parties, just because) and recently a baby shower!! They’re always so accommodating and amazing to work with on custom cakes. Taste is phenomenal the icing is the best!! And price range is reasonable. Will definitely keep shopping there for bakery needs!!' },
    { id: 'rev_3', author: 'Ashley S.', initial: null, rating: 5, source: 'google', text: 'I recently ordered a cake for my son’s baptism, and I couldn’t be happier! The cake was not only absolutely delicious but also beautifully decorated with so much attention to detail. You can tell they truly care about their craft—the design was stunning and exactly what I explained to Lucy. I highly recommend them for anyone looking for a cake that tastes as amazing as it looks!' },
    { id: 'rev_4', author: 'Brittney M.', initial: null, rating: 5, source: 'google', text: 'We have ordered cakes from here before but I was blown away by the cake we received this weekend. I ordered a large cake and a small smash cake and they were both adorable. The prettiest cakes I have ever seen! Thank you so much!' },
    { id: 'rev_5', author: 'Cristina M.', initial: 'C', rating: 5, source: 'google', text: 'Best bakery around. We have had The Bakery House make several special occasion cakes for us. Not only are the cakes beautiful, they taste amazing and the staff is wonderful, very pleasant and super easy to work with. We won’t be going anywhere else.' },
    { id: 'rev_6', author: 'Tashanna C.', initial: null, rating: 5, source: 'google', text: 'i loved everything about my cake and services! cake was exactly what i asked for, well done, fresh, moist, sweet , & beautiful! enough to feed many! prices are very reasonable. i will go no where else. i cant wait to make another purchase! nothing bad to say at all! staff were wonderful and very considering! everything is organized!' },
    { id: 'rev_7', author: 'Andrea F.', initial: 'A', rating: 5, source: 'google', text: 'The staff was great as usual!! They helped me place a custom cake order for my future daughter-in-laws bridal shower. It turned out beautiful ….it was delicious as usual & was enjoyed by all 30 guests. Chocolate chip is always our go to favorite flavor. Thank you Bakery House for another amazing special order cake!!' },
    { id: 'rev_8', author: 'Katherine K.', initial: null, rating: 5, source: 'google', text: 'The cake we ordered from The Bakery House for my daughter’s 12th birthday was awesome. The custom design was beautiful, festive and matched the image from the invitation! The inside was rich and flavorful, and everyone at the party commented on how delicious it was. We have loved Bakery House for years but even more so now that they offer the ability to order online.' },
    { id: 'rev_9', author: 'Amy F.', initial: null, rating: 5, source: 'google', text: 'Bakery House is our go to! Their cakes are just as delicious as they are beautiful. Thanks for another wonderful creation! We are so blessed to have you a part of our family traditions.' },
    { id: 'rev_10', author: 'Joel A.', initial: 'J', rating: 5, source: 'google', text: 'The Bakery House never disappoints. The food is always fresh and delicious. The chocolate chip cakes are amazing and we love coming into the store to buy slices of birthday cakes. So happy to have them on the Main Line!' },
  ],
  about: {
    imageUrl: '/images/home/about.jpg',
    paragraphs: [
      'Since we opened in 1989, The Bakery House has strived to satisfy every sweet tooth craving on the Main Line.',
      'We started simply, concentrating on our exceptional line of cookies and pies. Over time, we have gradually expanded into the full scale bakery our customers enjoy today.',
      'The time tested recipes we use have been passed down from generations of family and close friends. We carefully prepare each recipe to perfection using only the highest quality ingredients and produce at the peak of freshness.',
      'Our goal, at The Bakery House, is to deliver not only the tastiest treats of the highest quality, but to provide everyone with an outstanding customer experience.',
      'Please come visit us at The Bakery House and start sweetening your life today!',
    ],
  },
  locations: LOCATIONS,
}
