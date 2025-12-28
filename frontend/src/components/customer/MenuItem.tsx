import React from 'react'
import { MenuItem as MenuItemType } from '@/api/menu'
import { useCartStore } from '@/store/cartStore'
import { useTelegram } from '@/hooks/useTelegram'

interface MenuItemProps {
  item: MenuItemType
  cartQuantity: number
}

const MenuItem: React.FC<MenuItemProps> = ({ item, cartQuantity }) => {
  const { addItem, updateQuantity } = useCartStore()
  const { haptic } = useTelegram()

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('uz-UZ').format(price)
  }

  const handleAdd = async () => {
    haptic?.impactOccurred('light')
    await addItem(item.id)
  }

  const handleIncrease = async () => {
    haptic?.selectionChanged()
    await updateQuantity(item.id, cartQuantity + 1)
  }

  const handleDecrease = async () => {
    haptic?.selectionChanged()
    await updateQuantity(item.id, cartQuantity - 1)
  }

  return (
    <div className="card flex gap-3 animate-fade-in">
      {/* Image */}
      <div className="w-24 h-24 flex-shrink-0 rounded-xl bg-tg-bg overflow-hidden">
        {item.image_url ? (
          <img 
            src={item.image_url} 
            alt={item.name_uz}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-3xl">
            🌭
          </div>
        )}
      </div>

      {/* Content */}
      <div className="flex-1 flex flex-col justify-between min-w-0">
        <div>
          <h3 className="font-semibold text-tg-text truncate">{item.name_uz}</h3>
          {item.description_uz && (
            <p className="text-xs text-tg-hint mt-0.5 line-clamp-2">
              {item.description_uz}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between mt-2">
          <span className="font-bold text-brand-primary price">
            {formatPrice(item.price)} so'm
          </span>

          {cartQuantity > 0 ? (
            <div className="flex items-center gap-2">
              <button
                onClick={handleDecrease}
                className="w-8 h-8 rounded-full bg-tg-secondary-bg flex items-center justify-center text-lg font-bold text-tg-text active:scale-95 transition-transform"
              >
                −
              </button>
              <span className="w-6 text-center font-semibold">{cartQuantity}</span>
              <button
                onClick={handleIncrease}
                className="w-8 h-8 rounded-full bg-brand-primary flex items-center justify-center text-lg font-bold text-white active:scale-95 transition-transform"
              >
                +
              </button>
            </div>
          ) : (
            <button
              onClick={handleAdd}
              className="px-4 py-1.5 rounded-full bg-brand-primary text-white text-sm font-medium active:scale-95 transition-transform"
            >
              Qo'shish
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

export default MenuItem

