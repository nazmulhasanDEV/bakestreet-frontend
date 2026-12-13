import { lazy, Suspense } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { RequireAuth } from '@/components/auth/RequireAuth'
import { AppShell } from '@/components/layout/AppShell'
import { CustomerProfile } from '@/pages/CustomerProfile'
import { EditOrder } from '@/pages/EditOrder'
import { Dashboard } from '@/pages/Dashboard'
import { Login } from '@/pages/Login'
import { OrderDetails } from '@/pages/OrderDetails'
import { OrderTransactions } from '@/pages/OrderTransactions'
import { QuoteDetails } from '@/pages/QuoteDetails'
import { Quotes } from '@/pages/Quotes'
import { QuickCharge } from '@/pages/QuickCharge'
import { Catalog } from '@/pages/Catalog'
import { CreatePage } from '@/pages/CreatePage'
import { Orders } from '@/pages/Orders'
import { ADMIN_BASE } from '@/lib/areas'

const DevPanel =
  import.meta.env.DEV && import.meta.env.VITE_USE_MOCKS === 'true' ? lazy(() => import('@/components/dev/DevPanel')) : null

export default function App() {
  return (
    <BrowserRouter basename={ADMIN_BASE}>
      <Routes>
        <Route path="login" element={<Login />} />
        <Route
          element={
            <RequireAuth>
              <AppShell />
            </RequireAuth>
          }
        >
          <Route index element={<Dashboard />} />
          <Route path="orders" element={<Orders />} />
          <Route path="orders/:id" element={<OrderDetails />} />
          <Route path="orders/:id/edit" element={<EditOrder />} />
          <Route path="orders/:id/transactions" element={<OrderTransactions />} />
          <Route path="customers/:id" element={<CustomerProfile />} />
          <Route path="create" element={<CreatePage />} />
          <Route path="quick-charge" element={<QuickCharge />} />
          <Route path="catalog" element={<Catalog />} />
          <Route path="quotes" element={<Quotes />} />
          <Route path="quotes/:id" element={<QuoteDetails />} />
        </Route>
      </Routes>
      {DevPanel ? (
        <Suspense fallback={null}>
          <DevPanel />
        </Suspense>
      ) : null}
    </BrowserRouter>
  )
}
