import React from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { getDashboard, getPendingOrders } from '@/api/admin'
import LoadingSpinner from '@/components/common/LoadingSpinner'

const DashboardPage: React.FC = () => {
  const navigate = useNavigate()

  const { data: stats, isLoading } = useQuery({
    queryKey: ['admin-dashboard'],
    queryFn: getDashboard,
    refetchInterval: 30000,
  })

  const { data: pendingOrders } = useQuery({
    queryKey: ['admin-pending-orders'],
    queryFn: getPendingOrders,
    refetchInterval: 10000,
  })

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('uz-UZ').format(price)
  }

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
        <h1 className="text-2xl font-bold text-tg-text">Boshqaruv paneli</h1>
        <p className="text-tg-hint text-sm mt-1">Restoran Mini App</p>
      </div>

      {/* Stats */}
      <div className="px-4 py-4 grid grid-cols-2 gap-3">
        <StatCard
          icon="📦"
          label="Bugungi buyurtmalar"
          value={stats?.today_orders ?? 0}
        />
        <StatCard
          icon="💰"
          label="Bugungi daromad"
          value={`${formatPrice(stats?.today_revenue ?? 0)} so'm`}
        />
        <StatCard
          icon="⏳"
          label="Kutilmoqda"
          value={stats?.pending_orders ?? 0}
          highlight={stats?.pending_orders ? stats.pending_orders > 0 : false}
        />
        <StatCard
          icon="📊"
          label="Jami buyurtmalar"
          value={stats?.total_orders ?? 0}
        />
      </div>

      {/* Navigation */}
      <div className="px-4 py-4 space-y-3">
        <h2 className="font-semibold text-tg-text">Boshqarish</h2>
        
        <NavButton
          icon="📋"
          label="Buyurtmalar"
          sublabel={pendingOrders?.length ? `${pendingOrders.length} ta kutilmoqda` : undefined}
          onClick={() => navigate('/admin/orders')}
          badge={pendingOrders?.length}
        />
        
        <NavButton
          icon="📁"
          label="Kategoriyalar"
          onClick={() => navigate('/admin/categories')}
        />
        
        <NavButton
          icon="🍔"
          label="Mahsulotlar"
          onClick={() => navigate('/admin/items')}
        />
      </div>

      {/* Recent pending orders */}
      {pendingOrders && pendingOrders.length > 0 && (
        <div className="px-4 py-4">
          <h2 className="font-semibold text-tg-text mb-3">
            Tasdiqlash kutilmoqda
          </h2>
          <div className="space-y-2">
            {pendingOrders.slice(0, 3).map((order) => (
              <div
                key={order.id}
                onClick={() => navigate('/admin/orders')}
                className="card flex items-center justify-between cursor-pointer active:scale-98 transition-transform"
              >
                <div>
                  <p className="font-medium text-tg-text">
                    Buyurtma #{order.id}
                  </p>
                  <p className="text-sm text-tg-hint">
                    {order.user.username ? `@${order.user.username}` : order.user.first_name}
                  </p>
                </div>
                <p className="font-bold text-brand-primary price">
                  {formatPrice(order.total_amount)} so'm
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

interface StatCardProps {
  icon: string
  label: string
  value: number | string
  highlight?: boolean
}

const StatCard: React.FC<StatCardProps> = ({ icon, label, value, highlight }) => {
  return (
    <div className={`card ${highlight ? 'ring-2 ring-brand-primary' : ''}`}>
      <div className="text-2xl mb-2">{icon}</div>
      <p className="text-xs text-tg-hint">{label}</p>
      <p className={`text-lg font-bold ${highlight ? 'text-brand-primary' : 'text-tg-text'}`}>
        {value}
      </p>
    </div>
  )
}

interface NavButtonProps {
  icon: string
  label: string
  sublabel?: string
  onClick: () => void
  badge?: number
}

const NavButton: React.FC<NavButtonProps> = ({ icon, label, sublabel, onClick, badge }) => {
  return (
    <button
      onClick={onClick}
      className="w-full card flex items-center gap-4 active:scale-98 transition-transform"
    >
      <div className="text-2xl">{icon}</div>
      <div className="flex-1 text-left">
        <p className="font-medium text-tg-text">{label}</p>
        {sublabel && <p className="text-sm text-tg-hint">{sublabel}</p>}
      </div>
      {badge !== undefined && badge > 0 && (
        <span className="px-2 py-0.5 rounded-full bg-brand-primary text-white text-xs font-bold">
          {badge}
        </span>
      )}
      <svg className="w-5 h-5 text-tg-hint" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
      </svg>
    </button>
  )
}

export default DashboardPage

