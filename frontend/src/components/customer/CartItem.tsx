import React from 'react'
import { CartItem as CartItemType } from '@/api/cart'
import { useCartStore } from '@/store/cartStore'
import { useTelegram } from '@/hooks/useTelegram'

interface CartItemProps {
  item: CartItemType
}

const CartItem: React.FC<CartItemProps> = ({ item }) => {
  const { updateQuantity, removeItem } = useCartStore()
  const { haptic } = useTelegram()

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('uz-UZ').format(price)
  }

  const handleIncrease = async () => {
    haptic?.selectionChanged()
    await updateQuantity(item.menu_item_id, item.quantity + 1)
  }

  const handleDecrease = async () => {
    haptic?.selectionChanged()
    if (item.quantity <= 1) {
      await removeItem(item.menu_item_id)
    } else {
      await updateQuantity(item.menu_item_id, item.quantity - 1)
    }
  }

  const handleRemove = async () => {
    haptic?.impactOccurred('medium')
    await removeItem(item.menu_item_id)
  }

  return (
    <div className="card flex gap-3 animate-fade-in">
      {/* Image */}
      <div className="w-16 h-16 flex-shrink-0 rounded-xl bg-tg-bg overflow-hidden">
        {item.image_url ? (
          <img 
            src={item.image_url} 
            alt={item.name_uz}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-2xl">
            🌭
          </div>
        )}
      </div>

      {/* Content */}
      <div className="flex-1 flex flex-col justify-between min-w-0">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-semibold text-tg-text truncate">{item.name_uz}</h3>
          <button
            onClick={handleRemove}
            className="text-tg-hint hover:text-red-500 transition-colors p-1"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="flex items-center justify-between mt-2">
          <div className="flex items-center gap-2">
            <button
              onClick={handleDecrease}
              className="w-7 h-7 rounded-full bg-tg-bg flex items-center justify-center text-base font-bold text-tg-text active:scale-95 transition-transform"
            >
              −
            </button>
            <span className="w-5 text-center font-semibold text-sm">{item.quantity}</span>
            <button
              onClick={handleIncrease}
              className="w-7 h-7 rounded-full bg-brand-primary flex items-center justify-center text-base font-bold text-white active:scale-95 transition-transform"
            >
              +
            </button>
          </div>

          <span className="font-bold text-brand-primary price text-sm">
            {formatPrice(item.subtotal)} so'm
          </span>
        </div>
      </div>
    </div>
  )
}

export default CartItem

