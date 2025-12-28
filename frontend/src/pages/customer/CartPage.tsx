import React, { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useCartStore } from '@/store/cartStore'
import { useTelegram } from '@/hooks/useTelegram'
import { getActiveOrder, ORDER_STATUS_LABELS } from '@/api/orders'
import CartItem from '@/components/customer/CartItem'
import LoadingSpinner from '@/components/common/LoadingSpinner'

// Helper to redirect based on order status
function getRedirectPath(orderId: number, status: string): string {
  switch (status) {
    case 'awaiting_receipt':
      return `/receipt/${orderId}`
    case 'awaiting_location':
      return `/location/${orderId}`
    default:
      return `/status/${orderId}`
  }
}

const CartPage: React.FC = () => {
  const navigate = useNavigate()
  const { items, total, itemCount, isLoading, fetchCart, clear } = useCartStore()
  const { backButton, mainButton, haptic, showConfirm } = useTelegram()

  // Check for active order
  const { data: activeOrder } = useQuery({
    queryKey: ['activeOrder'],
    queryFn: getActiveOrder,
  })

  // Fetch cart on mount
  useEffect(() => {
    fetchCart()
  }, [fetchCart])

  // Setup back button
  useEffect(() => {
    backButton?.show()
    const handleBack = () => navigate('/')
    backButton?.onClick(handleBack)
    return () => {
      backButton?.offClick(handleBack)
      backButton?.hide()
    }
  }, [backButton, navigate])

  // Setup main button
  useEffect(() => {
    if (itemCount > 0) {
      mainButton?.setText(`Buyurtma berish • ${formatPrice(total)} so'm`)
      mainButton?.show()
      mainButton?.enable()
      
      const handleCheckout = () => {
        haptic?.impactOccurred('medium')
        navigate('/checkout')
      }
      mainButton?.onClick(handleCheckout)
      
      return () => {
        mainButton?.offClick(handleCheckout)
        mainButton?.hide()
      }
    } else {
      mainButton?.hide()
    }
  }, [mainButton, itemCount, total, navigate, haptic])

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('uz-UZ').format(price)
  }

  const handleClearCart = async () => {
    const confirmed = await showConfirm('Savatni tozalashni xohlaysizmi?')
    if (confirmed) {
      haptic?.impactOccurred('heavy')
      await clear()
    }
  }

  if (isLoading && items.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner text="Savat yuklanmoqda..." />
      </div>
    )
  }

  return (
    <div className="page-container">
      {/* Active Order Banner */}
      {activeOrder && (
        <div className="mx-4 mt-4 p-4 bg-brand-primary/10 rounded-xl border border-brand-primary/20">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-semibold text-tg-text">
                Faol buyurtma #{activeOrder.id}
              </p>
              <p className="text-sm text-tg-hint">
                {ORDER_STATUS_LABELS[activeOrder.status] || activeOrder.status}
              </p>
            </div>
            <button
              onClick={() => navigate(getRedirectPath(activeOrder.id, activeOrder.status))}
              className="px-4 py-2 bg-brand-primary text-white rounded-lg text-sm font-medium"
            >
              Davom etish
            </button>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="px-4 pt-4 pb-2 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-tg-text">Savat</h1>
          <p className="text-tg-hint text-sm mt-1">
            {itemCount > 0 ? `${itemCount} ta mahsulot` : "Bo'sh"}
          </p>
        </div>
        {items.length > 0 && (
          <button
            onClick={handleClearCart}
            className="text-red-500 text-sm font-medium"
          >
            Tozalash
          </button>
        )}
      </div>

      {/* Items */}
      <div className="flex-1 px-4 py-4">
        {items.length > 0 ? (
          <div className="space-y-3">
            {items.map((item) => (
              <CartItem key={item.id} item={item} />
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="text-6xl mb-4">🛒</div>
            <h2 className="text-xl font-semibold text-tg-text mb-2">
              Savat bo'sh
            </h2>
            <p className="text-tg-hint mb-6">
              Menyudan mahsulotlarni qo'shing
            </p>
            <button
              onClick={() => navigate('/')}
              className="btn-primary"
            >
              Menyuga qaytish
            </button>
          </div>
        )}
      </div>

      {/* Summary */}
      {items.length > 0 && (
        <div className="px-4 pb-4 border-t border-tg-secondary-bg">
          <div className="py-4 space-y-2">
            <div className="flex justify-between text-tg-hint text-sm">
              <span>Mahsulotlar ({itemCount})</span>
              <span className="price">{formatPrice(total)} so'm</span>
            </div>
            <div className="flex justify-between text-tg-text font-bold text-lg">
              <span>Jami</span>
              <span className="price text-brand-primary">{formatPrice(total)} so'm</span>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default CartPage

