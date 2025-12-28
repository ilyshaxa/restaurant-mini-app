/**
 * Customer Mini App
 */
import React from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { useTelegram } from './hooks/useTelegram'
import NotInTelegramPage from './components/common/NotInTelegramPage'
import MenuPage from './pages/customer/MenuPage'
import CartPage from './pages/customer/CartPage'
import CheckoutPage from './pages/customer/CheckoutPage'
import ReceiptPage from './pages/customer/ReceiptPage'
import LocationPage from './pages/customer/LocationPage'
import StatusPage from './pages/customer/StatusPage'
import OrdersPage from './pages/customer/OrdersPage'

const App: React.FC = () => {
  const { isInTelegram } = useTelegram()

  // #region agent log
  fetch('http://127.0.0.1:7242/ingest/d0efcf01-5580-4f91-b3be-fefbbd459cae',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'App.tsx:App',message:'App component rendered',data:{isInTelegram,pathname:window.location.pathname},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'E'})}).catch(()=>{});
  // #endregion

  // Show error page if not opened from Telegram
  if (!isInTelegram) {
    return <NotInTelegramPage botUsername="restaurant_bot" />
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<MenuPage />} />
        <Route path="/cart" element={<CartPage />} />
        <Route path="/checkout" element={<CheckoutPage />} />
        <Route path="/receipt/:orderId" element={<ReceiptPage />} />
        <Route path="/location/:orderId" element={<LocationPage />} />
        <Route path="/status/:orderId" element={<StatusPage />} />
        <Route path="/orders" element={<OrdersPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App

