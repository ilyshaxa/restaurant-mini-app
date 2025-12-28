import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery } from '@tanstack/react-query'
import { createOrder, CreateOrderResponse, getActiveOrder, Order } from '@/api/orders'
import { useCartStore } from '@/store/cartStore'
import { useTelegram } from '@/hooks/useTelegram'
import LoadingSpinner from '@/components/common/LoadingSpinner'

// Helper to redirect based on order status
function getRedirectPath(order: Order): string {
  switch (order.status) {
    case 'awaiting_receipt':
      return `/receipt/${order.id}`
    case 'awaiting_location':
      return `/location/${order.id}`
    case 'awaiting_confirmation':
    case 'confirmed':
    case 'in_delivery':
      return `/status/${order.id}`
    default:
      return `/status/${order.id}`
  }
}

const CheckoutPage: React.FC = () => {
  const navigate = useNavigate()
  const { items, total, clear } = useCartStore()
  const { backButton, mainButton, haptic, showAlert } = useTelegram()
  const [orderData, setOrderData] = useState<CreateOrderResponse | null>(null)
  const [checkedForActive, setCheckedForActive] = useState(false)

  // Check for existing active order first
  const { data: activeOrder, isLoading: checkingActive } = useQuery({
    queryKey: ['activeOrder'],
    queryFn: getActiveOrder,
    enabled: !orderData && !checkedForActive,
  })

  // Redirect to active order if exists
  useEffect(() => {
    if (activeOrder && !orderData) {
      const path = getRedirectPath(activeOrder)
      navigate(path, { replace: true })
    } else if (activeOrder === null) {
      setCheckedForActive(true)
    }
  }, [activeOrder, orderData, navigate])

  // Create order mutation
  const createOrderMutation = useMutation({
    mutationFn: createOrder,
    onSuccess: (data) => {
      setOrderData(data)
      haptic?.notificationOccurred('success')
      clear() // Clear cart after successful order creation
    },
    onError: (error) => {
      haptic?.notificationOccurred('error')
      showAlert(error instanceof Error ? error.message : 'Xatolik yuz berdi')
      // Reset state on error to prevent infinite loading
      setCheckedForActive(false)
    },
    retry: false, // Don't retry automatically
  })

  // Create order only after checking for active orders
  useEffect(() => {
    if (!orderData && items.length > 0 && !createOrderMutation.isPending && checkedForActive) {
      createOrderMutation.mutate()
    }
  }, [items.length, checkedForActive])

  // Redirect if cart is empty
  useEffect(() => {
    if (items.length === 0 && !orderData) {
      navigate('/cart')
    }
  }, [items, orderData, navigate])

  // Setup back button
  useEffect(() => {
    if (!orderData) {
      backButton?.show()
      const handleBack = () => navigate('/cart')
      backButton?.onClick(handleBack)
      return () => {
        backButton?.offClick(handleBack)
        backButton?.hide()
      }
    }
  }, [backButton, navigate, orderData])

  // Setup main button for payment confirmation
  useEffect(() => {
    if (orderData) {
      mainButton?.setText("To'lov qildim")
      mainButton?.show()
      mainButton?.enable()
      
      const handlePaid = () => {
        haptic?.impactOccurred('medium')
        navigate(`/receipt/${orderData.order.id}`)
      }
      mainButton?.onClick(handlePaid)
      
      return () => {
        mainButton?.offClick(handlePaid)
        mainButton?.hide()
      }
    }
  }, [mainButton, orderData, navigate, haptic])

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('uz-UZ').format(price)
  }

  const formatCardNumber = (number: string) => {
    return number.replace(/(\d{4})/g, '$1 ').trim()
  }

  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      haptic?.notificationOccurred('success')
      showAlert('Nusxalandi!')
    } catch {
      haptic?.notificationOccurred('error')
    }
  }

  if (checkingActive || createOrderMutation.isPending) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" text={checkingActive ? "Tekshirilmoqda..." : "Buyurtma yaratilmoqda..."} />
      </div>
    )
  }

  if (!orderData) {
    return null
  }

  const { order, payment_info } = orderData

  return (
    <div className="page-container">
      {/* Header */}
      <div className="px-4 pt-4 pb-2 text-center">
        <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-green-500/10 flex items-center justify-center">
          <svg className="w-8 h-8 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <h1 className="text-2xl font-bold text-tg-text">Buyurtma #{order.id}</h1>
        <p className="text-tg-hint text-sm mt-1">To'lovni amalga oshiring</p>
      </div>

      {/* Order summary */}
      <div className="px-4 py-4">
        <div className="card">
          <h2 className="font-semibold text-tg-text mb-3">Buyurtma tarkibi</h2>
          <div className="space-y-2">
            {order.items.map((item) => (
              <div key={item.id} className="flex justify-between text-sm">
                <span className="text-tg-hint">
                  {item.name_uz} × {item.quantity}
                </span>
                <span className="text-tg-text price">{formatPrice(item.subtotal)} so'm</span>
              </div>
            ))}
          </div>
          <div className="border-t border-tg-bg mt-3 pt-3">
            <div className="flex justify-between font-bold text-lg">
              <span>Jami</span>
              <span className="text-brand-primary price">{formatPrice(order.total_amount)} so'm</span>
            </div>
          </div>
        </div>
      </div>

      {/* Payment info */}
      <div className="px-4 py-2">
        <div className="card bg-gradient-to-br from-brand-dark to-brand-dark/80 text-white">
          <h2 className="font-semibold mb-4 text-white/80">To'lov ma'lumotlari</h2>
          
          <div className="space-y-4">
            {/* Card number */}
            <div>
              <p className="text-xs text-white/60 mb-1">Karta raqami</p>
              <div className="flex items-center justify-between">
                <span className="text-xl font-mono tracking-wider">
                  {formatCardNumber(payment_info.card_number)}
                </span>
                <button
                  onClick={() => copyToClipboard(payment_info.card_number)}
                  className="p-2 rounded-lg bg-white/10 active:bg-white/20 transition-colors"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                  </svg>
                </button>
              </div>
            </div>

            {/* Card holder */}
            {payment_info.card_holder && (
              <div>
                <p className="text-xs text-white/60 mb-1">Karta egasi</p>
                <p className="font-medium">{payment_info.card_holder}</p>
              </div>
            )}

            {/* Amount */}
            <div>
              <p className="text-xs text-white/60 mb-1">To'lov summasi</p>
              <div className="flex items-center justify-between">
                <span className="text-2xl font-bold price">
                  {formatPrice(payment_info.amount)} so'm
                </span>
                <button
                  onClick={() => copyToClipboard(payment_info.amount.toString())}
                  className="p-2 rounded-lg bg-white/10 active:bg-white/20 transition-colors"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                  </svg>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Instructions */}
      <div className="px-4 py-4">
        <div className="text-center text-tg-hint text-sm">
          <p className="mb-2">1. Yuqoridagi kartaga to'lovni o'tkazing</p>
          <p className="mb-2">2. "To'lov qildim" tugmasini bosing</p>
          <p>3. To'lov cheki rasmini yuklang</p>
        </div>
      </div>
    </div>
  )
}

export default CheckoutPage

