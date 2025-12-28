import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { getMenu, Category } from '@/api/menu'
import { useCartStore } from '@/store/cartStore'
import CategoryCard from '@/components/customer/CategoryCard'
import MenuItem from '@/components/customer/MenuItem'
import FloatingCart from '@/components/customer/FloatingCart'
import LoadingSpinner from '@/components/common/LoadingSpinner'
import ErrorMessage from '@/components/common/ErrorMessage'

const MenuPage: React.FC = () => {
  const navigate = useNavigate()
  const [activeCategory, setActiveCategory] = useState<number | null>(null)
  const { items: cartItems, fetchCart } = useCartStore()

  // Fetch menu
  const { data: menu, isLoading, error, refetch } = useQuery({
    queryKey: ['menu'],
    queryFn: getMenu,
  })

  // Fetch cart on mount
  useEffect(() => {
    fetchCart()
  }, [fetchCart])

  // Set first category as active when menu loads
  useEffect(() => {
    if (menu?.categories?.length && !activeCategory) {
      setActiveCategory(menu.categories[0].id)
    }
  }, [menu, activeCategory])

  // Get quantity for an item in cart
  const getCartQuantity = (itemId: number) => {
    const cartItem = cartItems.find(item => item.menu_item_id === itemId)
    return cartItem?.quantity ?? 0
  }

  // Get active category items
  const activeItems = menu?.categories.find(c => c.id === activeCategory)?.items ?? []

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" text="Menyu yuklanmoqda..." />
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <ErrorMessage 
          message="Menyuni yuklashda xatolik yuz berdi"
          onRetry={() => refetch()}
        />
      </div>
    )
  }

  return (
    <div className="page-container">
      {/* Header */}
      <div className="px-4 pt-4 pb-2 flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-tg-text">Menyu</h1>
          <p className="text-tg-hint text-sm mt-1">Mazali taomlar va ichimliklar</p>
        </div>
        <button
          onClick={() => navigate('/orders')}
          className="p-2 rounded-xl bg-tg-secondary-bg active:scale-95 transition-transform"
          title="Buyurtmalar tarixi"
        >
          <svg className="w-6 h-6 text-tg-hint" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
          </svg>
        </button>
      </div>

      {/* Categories */}
      <div className="sticky top-0 z-10 bg-tg-bg py-3">
        <div className="flex gap-2 px-4 overflow-x-auto no-scrollbar">
          {menu?.categories.map((category) => (
            <CategoryCard
              key={category.id}
              category={category}
              isActive={activeCategory === category.id}
              onClick={() => setActiveCategory(category.id)}
            />
          ))}
        </div>
      </div>

      {/* Items */}
      <div className="flex-1 px-4 pb-24">
        <div className="space-y-3">
          {activeItems.map((item, index) => (
            <div 
              key={item.id}
              className={`animate-slide-up stagger-${Math.min(index + 1, 5)}`}
              style={{ animationFillMode: 'both' }}
            >
              <MenuItem 
                item={item} 
                cartQuantity={getCartQuantity(item.id)}
              />
            </div>
          ))}

          {activeItems.length === 0 && (
            <div className="text-center py-12 text-tg-hint">
              Bu kategoriyada mahsulotlar yo'q
            </div>
          )}
        </div>
      </div>

      {/* Floating cart button */}
      <FloatingCart />
    </div>
  )
}

export default MenuPage

