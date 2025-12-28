import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getAdminItems, getAdminCategories, toggleItemStock, deleteItem, AdminMenuItem } from '@/api/admin'
import { useTelegram } from '@/hooks/useTelegram'
import LoadingSpinner from '@/components/common/LoadingSpinner'

const MenuItemsPage: React.FC = () => {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { backButton, haptic, showAlert, showConfirm } = useTelegram()
  const [categoryFilter, setCategoryFilter] = useState<number | undefined>()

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

  const { data: items, isLoading } = useQuery({
    queryKey: ['admin-items', categoryFilter],
    queryFn: () => getAdminItems(categoryFilter),
  })

  const { data: categories } = useQuery({
    queryKey: ['admin-categories'],
    queryFn: getAdminCategories,
  })

  const toggleStockMutation = useMutation({
    mutationFn: ({ id, isAvailable }: { id: number; isAvailable: boolean }) => 
      toggleItemStock(id, isAvailable),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-items'] })
      haptic?.notificationOccurred('success')
    },
    onError: (error) => {
      haptic?.notificationOccurred('error')
      showAlert(error instanceof Error ? error.message : 'Xatolik')
    },
  })

  const deleteMutation = useMutation({
    mutationFn: deleteItem,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-items'] })
      haptic?.notificationOccurred('success')
    },
    onError: (error) => {
      haptic?.notificationOccurred('error')
      showAlert(error instanceof Error ? error.message : 'Xatolik')
    },
  })

  const handleToggleStock = (item: AdminMenuItem) => {
    haptic?.selectionChanged()
    toggleStockMutation.mutate({ id: item.id, isAvailable: !item.is_available })
  }

  const handleDelete = async (id: number) => {
    const confirmed = await showConfirm("Mahsulotni o'chirishni xohlaysizmi?")
    if (confirmed) {
      haptic?.impactOccurred('heavy')
      deleteMutation.mutate(id)
    }
  }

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
      <div className="px-4 pt-4 pb-2 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-tg-text">Mahsulotlar</h1>
          <p className="text-tg-hint text-sm mt-1">
            {items?.length ?? 0} ta mahsulot
          </p>
        </div>
        <button
          onClick={() => navigate('/admin/items/new')}
          className="w-10 h-10 rounded-full bg-brand-primary flex items-center justify-center text-white"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
        </button>
      </div>

      {/* Category filter */}
      <div className="px-4 py-2">
        <div className="flex gap-2 overflow-x-auto no-scrollbar">
          <button
            onClick={() => setCategoryFilter(undefined)}
            className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${
              !categoryFilter 
                ? 'bg-brand-primary text-white' 
                : 'bg-tg-secondary-bg text-tg-text'
            }`}
          >
            Hammasi
          </button>
          {categories?.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setCategoryFilter(cat.id)}
              className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${
                categoryFilter === cat.id 
                  ? 'bg-brand-primary text-white' 
                  : 'bg-tg-secondary-bg text-tg-text'
              }`}
            >
              {cat.name_uz}
            </button>
          ))}
        </div>
      </div>

      {/* Items list */}
      <div className="px-4 py-4 space-y-3">
        {items?.map((item) => (
          <div 
            key={item.id} 
            className={`card flex gap-3 ${!item.is_active ? 'opacity-50' : ''}`}
          >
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
            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-medium text-tg-text truncate">{item.name_uz}</p>
                  <p className="text-xs text-tg-hint">{item.category_name}</p>
                </div>
                <button
                  onClick={() => handleToggleStock(item)}
                  className={`px-2 py-1 rounded-full text-xs font-medium transition-colors ${
                    item.is_available 
                      ? 'bg-green-500/10 text-green-600' 
                      : 'bg-red-500/10 text-red-600'
                  }`}
                >
                  {item.is_available ? 'Mavjud' : 'Tugagan'}
                </button>
              </div>
              
              <div className="flex items-center justify-between mt-2">
                <span className="font-bold text-brand-primary price text-sm">
                  {formatPrice(item.price)} so'm
                </span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => navigate(`/admin/items/${item.id}/edit`)}
                    className="p-2 text-tg-hint hover:text-tg-text"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                    </svg>
                  </button>
                  <button
                    onClick={() => handleDelete(item.id)}
                    className="p-2 text-tg-hint hover:text-red-500"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  </button>
                </div>
              </div>
            </div>
          </div>
        ))}

        {items?.length === 0 && (
          <div className="text-center py-12 text-tg-hint">
            Mahsulotlar yo'q
          </div>
        )}
      </div>
    </div>
  )
}

export default MenuItemsPage

