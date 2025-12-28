import React from 'react'
import { useNavigate } from 'react-router-dom'
import { useCartStore } from '@/store/cartStore'
import { useTelegram } from '@/hooks/useTelegram'

const FloatingCart: React.FC = () => {
  const navigate = useNavigate()
  const { itemCount, total } = useCartStore()
  const { haptic } = useTelegram()

  if (itemCount === 0) return null

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('uz-UZ').format(price)
  }

  const handleClick = () => {
    haptic?.impactOccurred('light')
    navigate('/cart')
  }

  return (
    <div className="fixed bottom-0 left-0 right-0 p-4 safe-bottom bg-gradient-to-t from-tg-bg via-tg-bg to-transparent">
      <button
        onClick={handleClick}
        className="w-full btn-primary flex items-center justify-between gap-4 shadow-xl shadow-brand-primary/20"
      >
        <div className="flex items-center gap-3">
          <span className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center text-sm font-bold">
            {itemCount}
          </span>
          <span>Savat</span>
        </div>
        <span className="font-bold price">{formatPrice(total)} so'm</span>
      </button>
    </div>
  )
}

export default FloatingCart

