import { lazy, Suspense } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { RequireAuth } from '@/components/auth/RequireAuth'
import { AppShell } from '@/components/layout/AppShell'
import { Calendar } from '@/pages/Calendar'
import { CashDrawerActivity } from '@/pages/CashDrawerActivity'
import { CustomerProfile } from '@/pages/CustomerProfile'
import { EditOrder } from '@/pages/EditOrder'
import { Dashboard } from '@/pages/Dashboard'
import { EndOfDay } from '@/pages/EndOfDay'
import { Fulfillment } from '@/pages/Fulfillment'
import { ItemSales } from '@/pages/ItemSales'
import { Login } from '@/pages/Login'
import { OrderDetails } from '@/pages/OrderDetails'
import { OrderTransactions } from '@/pages/OrderTransactions'
import { QuoteDetails } from '@/pages/QuoteDetails'
import { EditQuote } from '@/pages/EditQuote'
import { Quotes } from '@/pages/Quotes'
import { QuickCharge } from '@/pages/QuickCharge'
import { Catalog } from '@/pages/Catalog'
import { CreatePage } from '@/pages/CreatePage'
import { Payouts } from '@/pages/Payouts'
import { Refunds } from '@/pages/Refunds'
import { RevenueRecognition } from '@/pages/RevenueRecognition'
import { SalesSummary } from '@/pages/SalesSummary'
import { SalesTax } from '@/pages/SalesTax'
import { Staff } from '@/pages/Staff'
import { Transactions } from '@/pages/Transactions'
import { Production } from '@/pages/Production'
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
          <Route path="planner/calendar" element={<Calendar />} />
          <Route path="planner/fulfillment" element={<Fulfillment />} />
          <Route path="planner/production" element={<Production />} />
          <Route path="reports/end-of-day" element={<EndOfDay />} />
          <Route path="reports/cash-drawer-activity" element={<CashDrawerActivity />} />
          <Route path="reports/payouts" element={<Payouts />} />
          <Route path="reports/refunds" element={<Refunds />} />
          <Route path="reports/transactions" element={<Transactions />} />
          <Route path="reports/item-sales" element={<ItemSales />} />
          <Route path="reports/revenue-recognition" element={<RevenueRecognition />} />
          <Route path="reports/sales-tax" element={<SalesTax />} />
          <Route path="reports/sales-summary" element={<SalesSummary />} />
          <Route path="settings/staff" element={<Staff />} />
          <Route path="catalog" element={<Catalog />} />
          <Route path="quotes" element={<Quotes />} />
          <Route path="quotes/:id" element={<QuoteDetails />} />
          <Route path="quotes/:id/edit" element={<EditQuote />} />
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
