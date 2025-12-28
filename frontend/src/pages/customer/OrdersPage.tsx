import React, { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getOrders, cancelOrder, Order, ORDER_STATUS_LABELS } from '@/api/orders'
import { useTelegram } from '@/hooks/useTelegram'
import LoadingSpinner from '@/components/common/LoadingSpinner'

// Statuses that can be cancelled by user
const CANCELLABLE_STATUSES = ['pending', 'awaiting_receipt', 'awaiting_confirmation']

// Helper to get status color
function getStatusColor(status: string): string {
  switch (status) {
    case 'completed':
      return 'bg-green-500/10 text-green-600'
    case 'rejected':
      return 'bg-red-500/10 text-red-600'
    case 'in_delivery':
      return 'bg-blue-500/10 text-blue-600'
    case 'confirmed':
    case 'awaiting_location':
      return 'bg-yellow-500/10 text-yellow-600'
    default:
      return 'bg-gray-500/10 text-gray-600'
  }
}

// Helper to get redirect path for order
function getOrderPath(order: Order): string {
  switch (order.status) {
    case 'awaiting_receipt':
      return `/receipt/${order.id}`
    case 'awaiting_location':
      return `/location/${order.id}`
    default:
      return `/status/${order.id}`
  }
}

// Check if order is actionable
function isOrderActionable(status: string): boolean {
  return ['awaiting_receipt', 'awaiting_location', 'awaiting_confirmation', 'confirmed', 'in_delivery'].includes(status)
}

const OrdersPage: React.FC = () => {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { backButton, haptic, showConfirm, showAlert } = useTelegram()

  const { data: orders, isLoading, error } = useQuery({
    queryKey: ['orders'],
    queryFn: getOrders,
  })

  // Cancel order mutation
  const cancelMutation = useMutation({
    mutationFn: cancelOrder,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['orders'] })
      queryClient.invalidateQueries({ queryKey: ['activeOrder'] })
      haptic?.notificationOccurred('success')
      showAlert("Buyurtma bekor qilindi")
    },
    onError: (err) => {
      haptic?.notificationOccurred('error')
      showAlert(err instanceof Error ? err.message : "Xatolik yuz berdi")
    },
    retry: false, // Don't retry automatically
  })

  const handleCancelOrder = async (e: React.MouseEvent, orderId: number) => {
    e.stopPropagation() // Prevent card click
    const confirmed = await showConfirm("Buyurtmani bekor qilmoqchimisiz?")
    if (confirmed) {
      haptic?.impactOccurred('heavy')
      cancelMutation.mutate(orderId)
    }
  }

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

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('uz-UZ').format(price)
  }

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr)
    return date.toLocaleDateString('uz-UZ', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Tashkent',
    })
  }

  const handleOrderClick = (order: Order) => {
    haptic?.impactOccurred('light')
    navigate(getOrderPath(order))
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner text="Buyurtmalar yuklanmoqda..." />
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="text-center">
          <div className="text-4xl mb-4">😕</div>
          <p className="text-tg-hint">Xatolik yuz berdi</p>
        </div>
      </div>
    )
  }

  return (
    <div className="page-container">
      {/* Header */}
      <div className="px-4 pt-4 pb-2">
        <h1 className="text-2xl font-bold text-tg-text">Buyurtmalar tarixi</h1>
        <p className="text-tg-hint text-sm mt-1">
          {orders?.length || 0} ta buyurtma
        </p>
      </div>

      {/* Orders list */}
      <div className="flex-1 px-4 py-4">
        {orders && orders.length > 0 ? (
          <div className="space-y-3">
            {orders.map((order) => (
              <div
                key={order.id}
                onClick={() => handleOrderClick(order)}
                className="card cursor-pointer active:scale-[0.98] transition-transform"
              >
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <p className="font-semibold text-tg-text">
                      Buyurtma #{order.id}
                    </p>
                    <p className="text-xs text-tg-hint mt-0.5">
                      {formatDate(order.created_at)}
                    </p>
                  </div>
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(order.status)}`}>
                    {ORDER_STATUS_LABELS[order.status] || order.status}
                  </span>
                </div>

                {/* Order items summary */}
                <div className="text-sm text-tg-hint mb-2">
                  {order.items.slice(0, 2).map((item, idx) => (
                    <span key={item.id}>
                      {item.name_uz} × {item.quantity}
                      {idx < Math.min(order.items.length, 2) - 1 && ', '}
                    </span>
                  ))}
                  {order.items.length > 2 && (
                    <span> va yana {order.items.length - 2} ta</span>
                  )}
                </div>

                {/* Rejection reason */}
                {order.status === 'rejected' && order.rejection_reason && (
                  <div className="text-xs text-red-500 mb-2">
                    Sabab: {order.rejection_reason}
                  </div>
                )}

                {/* Total and action */}
                <div className="flex items-center justify-between pt-2 border-t border-tg-bg">
                  <span className="font-bold text-tg-text price">
                    {formatPrice(order.total_amount)} so'm
                  </span>
                  <div className="flex items-center gap-2">
                    {CANCELLABLE_STATUSES.includes(order.status) && (
                      <button
                        onClick={(e) => handleCancelOrder(e, order.id)}
                        disabled={cancelMutation.isPending}
                        className="text-red-500 text-sm font-medium px-2 py-1 rounded-lg 
                                   bg-red-500/10 active:bg-red-500/20 transition-colors
                                   disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none"
                      >
                        Bekor qilish
                      </button>
                    )}
                    {isOrderActionable(order.status) && (
                      <span className="text-brand-primary text-sm font-medium">
                        Davom etish →
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="text-6xl mb-4">📋</div>
            <h2 className="text-xl font-semibold text-tg-text mb-2">
              Buyurtmalar yo'q
            </h2>
            <p className="text-tg-hint mb-6">
              Siz hali buyurtma bermadingiz
            </p>
            <button
              onClick={() => navigate('/')}
              className="btn-primary"
            >
              Menyuga o'tish
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

export default OrdersPage

