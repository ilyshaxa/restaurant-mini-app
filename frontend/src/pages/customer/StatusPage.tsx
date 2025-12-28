import React, { useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getOrder, cancelOrder, ORDER_STATUS_LABELS } from '@/api/orders'
import { useTelegram } from '@/hooks/useTelegram'
import LoadingSpinner from '@/components/common/LoadingSpinner'
import ErrorMessage from '@/components/common/ErrorMessage'

// Statuses that can be cancelled by user
const CANCELLABLE_STATUSES = ['pending', 'awaiting_receipt', 'awaiting_confirmation']

const StatusPage: React.FC = () => {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { orderId } = useParams<{ orderId: string }>()
  const { backButton, mainButton, haptic, webApp, showConfirm, showAlert } = useTelegram()

  // Fetch order with polling
  const { data: order, isLoading, error, refetch } = useQuery({
    queryKey: ['order', orderId],
    queryFn: () => getOrder(Number(orderId)),
    enabled: !!orderId,
    refetchInterval: 5000, // Poll every 5 seconds
  })

  // Cancel order mutation
  const cancelMutation = useMutation({
    mutationFn: () => cancelOrder(Number(orderId)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['order', orderId] })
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

  const handleCancelOrder = async () => {
    const confirmed = await showConfirm("Buyurtmani bekor qilmoqchimisiz?")
    if (confirmed) {
      haptic?.impactOccurred('heavy')
      cancelMutation.mutate()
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

  // Setup main button for location
  useEffect(() => {
    if (order?.status === 'awaiting_location') {
      mainButton?.setText('Joylashuvni yuborish')
      mainButton?.show()
      mainButton?.enable()
      
      const handleLocation = () => {
        haptic?.impactOccurred('medium')
        navigate(`/location/${orderId}`)
      }
      mainButton?.onClick(handleLocation)
      
      return () => {
        mainButton?.offClick(handleLocation)
        mainButton?.hide()
      }
    } else {
      mainButton?.hide()
    }
  }, [mainButton, order?.status, orderId, navigate, haptic])

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('uz-UZ').format(price)
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'awaiting_receipt':
        return '📸'
      case 'awaiting_confirmation':
        return '⏳'
      case 'awaiting_location':
        return '📍'
      case 'confirmed':
        return '✅'
      case 'in_delivery':
        return '🚗'
      case 'completed':
        return '🎉'
      case 'rejected':
        return '❌'
      default:
        return '📋'
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed':
        return 'bg-green-500/10 text-green-600'
      case 'rejected':
        return 'bg-red-500/10 text-red-600'
      case 'in_delivery':
        return 'bg-blue-500/10 text-blue-600'
      default:
        return 'bg-brand-secondary/20 text-brand-primary'
    }
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner text="Yuklanmoqda..." />
      </div>
    )
  }

  if (error || !order) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <ErrorMessage 
          message="Buyurtma topilmadi"
          onRetry={() => refetch()}
        />
      </div>
    )
  }

  return (
    <div className="page-container">
      {/* Header */}
      <div className="px-4 pt-4 pb-2 text-center">
        <div className="text-4xl mb-2">{getStatusIcon(order.status)}</div>
        <h1 className="text-2xl font-bold text-tg-text">Buyurtma #{order.id}</h1>
        <div className={`inline-block mt-2 px-3 py-1 rounded-full text-sm font-medium ${getStatusColor(order.status)}`}>
          {ORDER_STATUS_LABELS[order.status] || order.status}
        </div>
      </div>

      {/* Rejection reason */}
      {order.status === 'rejected' && order.rejection_reason && (
        <div className="mx-4 mt-4 p-4 rounded-xl bg-red-500/10 border border-red-500/20">
          <p className="text-sm text-red-600">
            <strong>Sabab:</strong> {order.rejection_reason}
          </p>
        </div>
      )}

      {/* Tracking link */}
      {order.tracking_link && (
        <div className="mx-4 mt-4">
          <button
            onClick={() => webApp?.openLink(order.tracking_link!, { try_instant_view: false })}
            className="w-full card flex items-center gap-3 active:scale-98 transition-transform"
          >
            <div className="w-12 h-12 rounded-full bg-blue-500/10 flex items-center justify-center flex-shrink-0">
              <svg className="w-6 h-6 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            </div>
            <div className="flex-1 text-left">
              <p className="font-medium text-tg-text">Buyurtmani kuzatish</p>
              <p className="text-sm text-tg-hint">Kuryer joylashuvini ko'ring</p>
            </div>
            <svg className="w-5 h-5 text-tg-hint" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>
      )}

      {/* Order details */}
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
            <div className="flex justify-between font-bold">
              <span>Jami</span>
              <span className="text-brand-primary price">{formatPrice(order.total_amount)} so'm</span>
            </div>
          </div>
        </div>
      </div>

      {/* Progress steps */}
      <div className="px-4 py-4">
        <div className="card">
          <h2 className="font-semibold text-tg-text mb-4">Holat</h2>
          <div className="space-y-4">
            <ProgressStep 
              icon="📦" 
              label="Buyurtma qabul qilindi" 
              done={true}
            />
            <ProgressStep 
              icon="📸" 
              label="To'lov cheki yuklandi" 
              done={order.receipt_uploaded}
            />
            <ProgressStep 
              icon="✅" 
              label="Admin tasdiqladi" 
              done={['awaiting_location', 'confirmed', 'in_delivery', 'completed'].includes(order.status)}
            />
            <ProgressStep 
              icon="📍" 
              label="Joylashuv yuborildi" 
              done={order.location_sent}
            />
            <ProgressStep 
              icon="🚗" 
              label="Yetkazib berilmoqda" 
              done={['in_delivery', 'completed'].includes(order.status)}
            />
            <ProgressStep 
              icon="🎉" 
              label="Yetkazildi" 
              done={order.status === 'completed'}
            />
          </div>
        </div>
      </div>

      {/* Cancel order button */}
      {CANCELLABLE_STATUSES.includes(order.status) && (
        <div className="px-4 py-4">
          <button
            onClick={handleCancelOrder}
            disabled={cancelMutation.isPending}
            className="w-full py-3 px-6 rounded-xl border-2 border-red-500 text-red-500 font-medium
                       active:scale-95 transition-all disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none"
          >
            {cancelMutation.isPending ? "Bekor qilinmoqda..." : "Buyurtmani bekor qilish"}
          </button>
        </div>
      )}

      {/* New order button */}
      {['completed', 'rejected'].includes(order.status) && (
        <div className="px-4 py-4">
          <button
            onClick={() => navigate('/')}
            className="w-full btn-primary"
          >
            Yangi buyurtma berish
          </button>
        </div>
      )}
    </div>
  )
}

interface ProgressStepProps {
  icon: string
  label: string
  done: boolean
}

const ProgressStep: React.FC<ProgressStepProps> = ({ icon, label, done }) => {
  return (
    <div className="flex items-center gap-3">
      <div className={`w-10 h-10 rounded-full flex items-center justify-center text-lg ${
        done ? 'bg-green-500/10' : 'bg-tg-secondary-bg'
      }`}>
        {done ? '✓' : icon}
      </div>
      <span className={`${done ? 'text-tg-text' : 'text-tg-hint'}`}>
        {label}
      </span>
    </div>
  )
}

export default StatusPage

