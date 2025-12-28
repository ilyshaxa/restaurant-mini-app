/**
 * Admin Mini App
 */
import React, { useEffect, useState } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useTelegram } from './hooks/useTelegram'
import { getDashboard } from './api/admin'
import NotInTelegramPage from './components/common/NotInTelegramPage'
import AccessDeniedPage from './components/common/AccessDeniedPage'
import LoadingSpinner from './components/common/LoadingSpinner'
import DashboardPage from './pages/admin/DashboardPage'
import CategoriesPage from './pages/admin/CategoriesPage'
import MenuItemsPage from './pages/admin/MenuItemsPage'
import ItemFormPage from './pages/admin/ItemFormPage'
import OrdersPage from './pages/admin/OrdersPage'

const AdminApp: React.FC = () => {
  const { isInTelegram } = useTelegram()
  const [isAuthorized, setIsAuthorized] = useState<boolean | null>(null)

  // #region agent log
  fetch('http://127.0.0.1:7242/ingest/d0efcf01-5580-4f91-b3be-fefbbd459cae',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'AdminApp.tsx:AdminApp',message:'AdminApp component rendered',data:{isInTelegram,pathname:window.location.pathname},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'F'})}).catch(()=>{});
  // #endregion

  // Check admin access
  const { isLoading, error } = useQuery({
    queryKey: ['admin-check'],
    queryFn: async () => {
      const result = await getDashboard()
      setIsAuthorized(true)
      return result
    },
    retry: false,
  })

  useEffect(() => {
    if (error) {
      setIsAuthorized(false)
    }
  }, [error])

  // Show error page if not opened from Telegram
  if (!isInTelegram) {
    return <NotInTelegramPage botUsername="restaurant_bot" />
  }

  // Show loading while checking access
  if (isLoading || isAuthorized === null) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" text="Tekshirilmoqda..." />
      </div>
    )
  }

  // Show access denied if not admin
  if (!isAuthorized) {
    return <AccessDeniedPage />
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/admin" element={<DashboardPage />} />
        <Route path="/admin/categories" element={<CategoriesPage />} />
        <Route path="/admin/items" element={<MenuItemsPage />} />
        <Route path="/admin/items/new" element={<ItemFormPage />} />
        <Route path="/admin/items/:itemId/edit" element={<ItemFormPage />} />
        <Route path="/admin/orders" element={<OrdersPage />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

export default AdminApp

