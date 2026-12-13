import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { SiteLayout } from '@/customer/components/layout/SiteLayout'
import { CheckoutPage } from '@/customer/pages/CheckoutPage'
import { HomePage } from '@/customer/pages/HomePage'
import { ItemPage } from '@/customer/pages/ItemPage'
import { GalleryPage } from '@/customer/pages/GalleryPage'
import { AccessibilityPage, EventsPage, FaqPage, FlavorsPage, NotFoundPage, StorePolicyPage } from '@/customer/pages/InfoPages'
import { NotBuiltYet } from '@/customer/pages/NotBuiltYet'
import { PaymentStatusPage } from '@/customer/pages/PaymentStatusPage'
import { ShopPage } from '@/customer/pages/ShopPage'
import { ContactStep } from '@/customer/pages/quote/ContactStep'
import { CustomizeStep } from '@/customer/pages/quote/CustomizeStep'
import { DesignStart, LifestageStep, OccasionStep, PhotoStep, UploadStep } from '@/customer/pages/quote/DesignSteps'
import { EventStep } from '@/customer/pages/quote/EventStep'
import { GetQuoteLayout } from '@/customer/pages/quote/GetQuoteLayout'
import { SearchStep } from '@/customer/pages/quote/SearchStep'
import { VerifyPage } from '@/customer/pages/quote/VerifyPage'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<SiteLayout />}>
          <Route index element={<HomePage />} />
          <Route path="shop" element={<ShopPage />} />
          <Route path="shop/:category/:item" element={<ItemPage />} />
          <Route path="cart/:id" element={<CheckoutPage />} />
          <Route path="get-quote" element={<GetQuoteLayout />}>
            <Route index element={<DesignStart />} />
            <Route path="design" element={<DesignStart />} />
            <Route path="occasion" element={<OccasionStep />} />
            <Route path="occasion/birthday" element={<LifestageStep />} />
            <Route path="search" element={<SearchStep />} />
            <Route path="upload" element={<UploadStep />} />
            <Route path="photo" element={<PhotoStep />} />
            <Route path="customize" element={<CustomizeStep />} />
            <Route path="event" element={<EventStep />} />
            <Route path="contact" element={<ContactStep />} />
            <Route path="*" element={<Navigate to="/get-quote" replace />} />
          </Route>
          <Route path="verify/:phone/:id" element={<VerifyPage />} />
          <Route path="gallery" element={<GalleryPage />} />
          <Route path="flavors" element={<FlavorsPage />} />
          <Route path="store-policy" element={<StorePolicyPage />} />
          <Route path="accessibility" element={<AccessibilityPage />} />
          <Route path="faq" element={<FaqPage />} />
          <Route path="events" element={<EventsPage />} />
          <Route path="payment-status" element={<PaymentStatusPage />} />
          {/* Opened from emails / after paying; being rebuilt from the site's code next. */}
          {['order/:id', 'order/:id/balance-payment', 'quote/:id', 'requests/:id', 'receipt/:id', 'booking/:id'].map((path) => (
            <Route key={path} path={path} element={<NotBuiltYet />} />
          ))}
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
