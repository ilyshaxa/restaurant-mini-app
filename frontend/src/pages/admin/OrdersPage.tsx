import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getAdminOrders, confirmOrder, rejectOrder, requestNewReceipt, completeOrder, type AdminOrder } from '@/api/admin'
import { ORDER_STATUS_LABELS } from '@/api/orders'
import { useTelegram } from '@/hooks/useTelegram'
import LoadingSpinner from '@/components/common/LoadingSpinner'

const OrdersPage: React.FC = () => {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { backButton, haptic, showAlert, showConfirm } = useTelegram()
  const [statusFilter, setStatusFilter] = useState<string | undefined>()
  const [expandedId, setExpandedId] = useState<number | null>(null)

  // Setup back button
  React.useEffect(() => {
    backButton?.show()
    const handleBack = () => navigate('/admin')
    backButton?.onClick(handleBack)
    return () => {
      backButton?.offClick(handleBack)
      backButton?.hide()
    }
  }, [backButton, navigate])

  const { data: orders, isLoading } = useQuery({
    queryKey: ['admin-orders', statusFilter],
    queryFn: () => getAdminOrders(statusFilter),
    refetchInterval: 10000,
  })

  const confirmMutation = useMutation({
    mutationFn: confirmOrder,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-orders'] })
      haptic?.notificationOccurred('success')
    },
    onError: (err: Error) => {
      haptic?.notificationOccurred('error')
      showAlert(err.message || 'Xatolik')
    },
  })

  const rejectMutation = useMutation({
    mutationFn: (id: number) => rejectOrder(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-orders'] })
      haptic?.notificationOccurred('success')
    },
    onError: (err: Error) => {
      haptic?.notificationOccurred('error')
      showAlert(err.message || 'Xatolik')
    },
  })

  const requestReceiptMutation = useMutation({
    mutationFn: requestNewReceipt,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-orders'] })
      haptic?.notificationOccurred('success')
    },
    onError: (err: Error) => {
      haptic?.notificationOccurred('error')
      showAlert(err.message || 'Xatolik')
    },
  })

  const completeMutation = useMutation({
    mutationFn: completeOrder,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-orders'] })
      haptic?.notificationOccurred('success')
    },
    onError: (err: Error) => {
      haptic?.notificationOccurred('error')
      showAlert(err.message || 'Xatolik')
    },
  })

  const handleConfirm = async (e: React.MouseEvent, id: number) => {
    e.stopPropagation()
    e.preventDefault()
    const confirmed = await showConfirm('Buyurtmani tasdiqlaysizmi?')
    if (confirmed) {
      haptic?.impactOccurred('medium')
      confirmMutation.mutate(id)
    }
  }

  const handleReject = async (e: React.MouseEvent, id: number) => {
    e.stopPropagation()
    e.preventDefault()
    const confirmed = await showConfirm('Buyurtmani bekor qilasizmi?')
    if (confirmed) {
      haptic?.impactOccurred('heavy')
      // Reason is optional - backend will use default if not provided
      rejectMutation.mutate(id)
    }
  }

  const handleRequestReceipt = async (e: React.MouseEvent, id: number) => {
    e.stopPropagation()
    e.preventDefault()
    haptic?.impactOccurred('light')
    requestReceiptMutation.mutate(id)
  }

  const handleComplete = async (e: React.MouseEvent, id: number) => {
    e.stopPropagation()
    e.preventDefault()
    const confirmed = await showConfirm("Buyurtma yetkazildimi?")
    if (confirmed) {
      haptic?.impactOccurred('medium')
      completeMutation.mutate(id)
    }
  }

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('uz-UZ').format(price)
  }

  const formatDate = (date: string) => {
    return new Date(date).toLocaleString('uz-UZ', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'awaiting_confirmation':
        return 'bg-yellow-500/10 text-yellow-600'
      case 'awaiting_location':
      case 'confirmed':
        return 'bg-blue-500/10 text-blue-600'
      case 'in_delivery':
        return 'bg-purple-500/10 text-purple-600'
      case 'completed':
        return 'bg-green-500/10 text-green-600'
      case 'rejected':
        return 'bg-red-500/10 text-red-600'
      default:
        return 'bg-tg-secondary-bg text-tg-hint'
    }
  }

  const statuses = [
    { value: undefined, label: 'Hammasi' },
    { value: 'awaiting_confirmation', label: 'Kutilmoqda' },
    { value: 'awaiting_location', label: 'Joylashuv' },
    { value: 'confirmed', label: 'Tasdiqlangan' },
    { value: 'in_delivery', label: 'Yetkazilmoqda' },
    { value: 'completed', label: 'Yakunlangan' },
    { value: 'rejected', label: 'Rad etilgan' },
  ]

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner text="Yuklanmoqda..." />
      </div>
    )
  }

  return (
    <div className="page-container">
      {/* Header */}
      <div className="px-4 pt-4 pb-2">
        <h1 className="text-2xl font-bold text-tg-text">Buyurtmalar</h1>
        <p className="text-tg-hint text-sm mt-1">
          {orders?.length ?? 0} ta buyurtma
        </p>
      </div>

      {/* Status filter */}
      <div className="px-4 py-2">
        <div className="flex gap-2 overflow-x-auto no-scrollbar">
          {statuses.map((s) => (
            <button
              key={s.value ?? 'all'}
              onClick={() => setStatusFilter(s.value)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${
                statusFilter === s.value 
                  ? 'bg-brand-primary text-white' 
                  : 'bg-tg-secondary-bg text-tg-text'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {/* Orders list */}
      <div className="px-4 py-4 space-y-3">
        {orders?.map((order: AdminOrder) => (
          <div key={order.id} className="card">
            {/* Header */}
            <div 
              onClick={() => setExpandedId(expandedId === order.id ? null : order.id)}
              className="flex items-center justify-between cursor-pointer"
            >
              <div>
                <p className="font-medium text-tg-text">
                  Buyurtma #{order.id}
                </p>
                <p className="text-xs text-tg-hint">
                  {order.user.username ? `@${order.user.username}` : order.user.first_name} • {formatDate(order.created_at)}
                </p>
              </div>
              <div className="text-right">
                <p className="font-bold text-brand-primary price text-sm">
                  {formatPrice(order.total_amount)} so'm
                </p>
                <span className={`inline-block mt-1 px-2 py-0.5 rounded-full text-xs font-medium ${getStatusColor(order.status)}`}>
                  {ORDER_STATUS_LABELS[order.status]}
                </span>
              </div>
            </div>

            {/* Expanded content */}
            {expandedId === order.id && (
              <div className="mt-4 pt-4 border-t border-tg-bg space-y-4 animate-fade-in">
                {/* User info */}
                <div>
                  <p className="text-xs text-tg-hint mb-2">Mijoz ma'lumotlari:</p>
                  <div className="space-y-1 text-sm">
                    <p className="text-tg-text">
                      {order.user.first_name || ''} {order.user.last_name || ''}
                      {order.user.username && ` (@${order.user.username})`}
                    </p>
                    {order.user.phone_number && (
                      <p className="text-tg-hint">
                        📱 <a href={`tel:+${order.user.phone_number}`} className="text-tg-link">
                          +{order.user.phone_number}
                        </a>
                      </p>
                    )}
                    <p className="text-tg-hint text-xs">
                      ID: {order.user.telegram_id}
                    </p>
                  </div>
                </div>

                {/* Items */}
                <div>
                  <p className="text-xs text-tg-hint mb-2">Mahsulotlar:</p>
                  {order.items.map((item: { id: number; name_uz: string; quantity: number; subtotal: number }) => (
                    <div key={item.id} className="flex justify-between text-sm">
                      <span>{item.name_uz} × {item.quantity}</span>
                      <span className="price">{formatPrice(item.subtotal)} so'm</span>
                    </div>
                  ))}
                </div>

                {/* Receipt */}
                {order.receipt_file_path && (
                  <div>
                    <p className="text-xs text-tg-hint mb-2">Chek:</p>
                    <img 
                      src={`/uploads/${order.receipt_file_path}`}
                      alt="Receipt"
                      className="max-h-48 rounded-lg"
                    />
                  </div>
                )}

                {/* Location */}
                {order.latitude && order.longitude && (
                  <div>
                    <p className="text-xs text-tg-hint mb-1">Joylashuv:</p>
                    <a
                      href={`https://maps.google.com/?q=${order.latitude},${order.longitude}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-tg-link text-sm"
                    >
                      📍 Xaritada ko'rish
                    </a>
                    {order.address_text && (
                      <p className="text-sm text-tg-hint mt-1">{order.address_text}</p>
                    )}
                  </div>
                )}

                {/* Actions */}
                {order.status === 'awaiting_confirmation' && (
                  <div className="flex gap-2">
                    <button
                      onClick={(e) => handleConfirm(e, order.id)}
                      disabled={confirmMutation.isPending}
                      className="flex-1 btn-primary text-sm py-2 disabled:opacity-50"
                    >
                      {confirmMutation.isPending ? '...' : '✅ Tasdiqlash'}
                    </button>
                    <button
                      onClick={(e) => handleReject(e, order.id)}
                      disabled={rejectMutation.isPending}
                      className="flex-1 bg-red-500 text-white font-semibold py-2 px-4 rounded-xl text-sm disabled:opacity-50"
                    >
                      {rejectMutation.isPending ? '...' : '❌ Rad etish'}
                    </button>
                  </div>
                )}

                {order.status === 'awaiting_confirmation' && (
                  <button
                    onClick={(e) => handleRequestReceipt(e, order.id)}
                    disabled={requestReceiptMutation.isPending}
                    className="w-full btn-secondary text-sm py-2 disabled:opacity-50"
                  >
                    {requestReceiptMutation.isPending ? '...' : '🧾 Boshqa chek so\'rash'}
                  </button>
                )}

                {['confirmed', 'in_delivery'].includes(order.status) && (
                  <div className="flex gap-2">
                    <button
                      onClick={(e) => handleComplete(e, order.id)}
                      disabled={completeMutation.isPending}
                      className="flex-1 btn-primary text-sm py-2 disabled:opacity-50"
                    >
                      {completeMutation.isPending ? '...' : '🎉 Yetkazildi'}
                    </button>
                    <button
                      onClick={(e) => handleReject(e, order.id)}
                      disabled={rejectMutation.isPending}
                      className="flex-1 bg-red-500 text-white font-semibold py-2 px-4 rounded-xl text-sm disabled:opacity-50"
                    >
                      {rejectMutation.isPending ? '...' : '❌ Bekor qilish'}
                    </button>
                  </div>
                )}

                {/* Cancel button for other active statuses */}
                {['awaiting_location', 'pending', 'awaiting_receipt'].includes(order.status) && (
                  <button
                    onClick={(e) => handleReject(e, order.id)}
                    disabled={rejectMutation.isPending}
                    className="w-full bg-red-500 text-white font-semibold py-2 px-4 rounded-xl text-sm disabled:opacity-50"
                  >
                    {rejectMutation.isPending ? '...' : '❌ Bekor qilish'}
                  </button>
                )}
              </div>
            )}
          </div>
        ))}

        {orders?.length === 0 && (
          <div className="text-center py-12 text-tg-hint">
            Buyurtmalar yo'q
          </div>
        )}
      </div>
    </div>
  )
}

export default OrdersPage

