import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getAdminCategories, createCategory, updateCategory, deleteCategory, AdminCategory } from '@/api/admin'
import { useTelegram } from '@/hooks/useTelegram'
import LoadingSpinner from '@/components/common/LoadingSpinner'

const CategoriesPage: React.FC = () => {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { backButton, haptic, showAlert, showConfirm } = useTelegram()
  const [editingId, setEditingId] = useState<number | null>(null)
  const [newName, setNewName] = useState('')
  const [isAdding, setIsAdding] = useState(false)
  const [addName, setAddName] = useState('')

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

  const { data: categories, isLoading } = useQuery({
    queryKey: ['admin-categories'],
    queryFn: getAdminCategories,
  })

  const createMutation = useMutation({
    mutationFn: (name: string) => createCategory({ name_uz: name }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-categories'] })
      setIsAdding(false)
      setAddName('')
      haptic?.notificationOccurred('success')
    },
    onError: (error) => {
      haptic?.notificationOccurred('error')
      showAlert(error instanceof Error ? error.message : 'Xatolik')
    },
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<AdminCategory> }) => 
      updateCategory(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-categories'] })
      setEditingId(null)
      haptic?.notificationOccurred('success')
    },
    onError: (error) => {
      haptic?.notificationOccurred('error')
      showAlert(error instanceof Error ? error.message : 'Xatolik')
    },
  })

  const deleteMutation = useMutation({
    mutationFn: deleteCategory,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-categories'] })
      haptic?.notificationOccurred('success')
    },
    onError: (error) => {
      haptic?.notificationOccurred('error')
      showAlert(error instanceof Error ? error.message : 'Xatolik')
    },
  })

  const handleCreate = () => {
    if (addName.trim()) {
      createMutation.mutate(addName.trim())
    }
  }

  const handleUpdate = (id: number) => {
    if (newName.trim()) {
      updateMutation.mutate({ id, data: { name_uz: newName.trim() } })
    }
  }

  const handleToggleActive = (cat: AdminCategory) => {
    updateMutation.mutate({ id: cat.id, data: { is_active: !cat.is_active } })
  }

  const handleDelete = async (id: number, itemCount: number) => {
    // Check if category has items
    if (itemCount > 0) {
      haptic?.notificationOccurred('error')
      await showAlert(
        `Bu kategoriyada ${itemCount} ta mahsulot bor.\n\n` +
        `Kategoriyani o'chirish uchun avval barcha mahsulotlarni o'chiring yoki boshqa kategoriyaga ko'chiring.`
      )
      return
    }
    
    // Only show confirmation if category is empty
    const confirmed = await showConfirm("Kategoriyani o'chirishni xohlaysizmi?")
    if (confirmed) {
      haptic?.impactOccurred('heavy')
      deleteMutation.mutate(id)
    }
  }

  const startEdit = (cat: AdminCategory) => {
    setEditingId(cat.id)
    setNewName(cat.name_uz)
    haptic?.selectionChanged()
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
          <h1 className="text-2xl font-bold text-tg-text">Kategoriyalar</h1>
          <p className="text-tg-hint text-sm mt-1">
            {categories?.length ?? 0} ta kategoriya
          </p>
        </div>
        <button
          onClick={() => setIsAdding(true)}
          className="w-10 h-10 rounded-full bg-brand-primary flex items-center justify-center text-white"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
        </button>
      </div>

      {/* Add form */}
      {isAdding && (
        <div className="px-4 py-3">
          <div className="card space-y-3">
            <input
              type="text"
              value={addName}
              onChange={(e) => setAddName(e.target.value)}
              placeholder="Kategoriya nomi"
              className="input"
              autoFocus
            />
            <div className="flex gap-2">
              <button
                onClick={() => setIsAdding(false)}
                className="flex-1 btn-secondary"
              >
                Bekor qilish
              </button>
              <button
                onClick={handleCreate}
                disabled={!addName.trim() || createMutation.isPending}
                className="flex-1 btn-primary disabled:opacity-50"
              >
                {createMutation.isPending ? 'Saqlanmoqda...' : 'Saqlash'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Categories list */}
      <div className="px-4 py-4 space-y-3">
        {categories?.map((cat) => (
          <div key={cat.id} className="card">
            {editingId === cat.id ? (
              <div className="space-y-3">
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="input"
                  autoFocus
                />
                <div className="flex gap-2">
                  <button
                    onClick={() => setEditingId(null)}
                    className="flex-1 btn-secondary text-sm py-2"
                  >
                    Bekor
                  </button>
                  <button
                    onClick={() => handleUpdate(cat.id)}
                    disabled={!newName.trim() || updateMutation.isPending}
                    className="flex-1 btn-primary text-sm py-2 disabled:opacity-50"
                  >
                    Saqlash
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => handleToggleActive(cat)}
                    className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors ${
                      cat.is_active 
                        ? 'bg-green-500 border-green-500 text-white' 
                        : 'border-tg-hint'
                    }`}
                  >
                    {cat.is_active && (
                      <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                        <path d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" />
                      </svg>
                    )}
                  </button>
                  <div>
                    <p className={`font-medium ${cat.is_active ? 'text-tg-text' : 'text-tg-hint line-through'}`}>
                      {cat.name_uz}
                    </p>
                    <p className="text-xs text-tg-hint">
                      {cat.item_count} ta mahsulot
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => startEdit(cat)}
                    className="p-2 text-tg-hint hover:text-tg-text"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                    </svg>
                  </button>
                  <button
                    onClick={() => handleDelete(cat.id, cat.item_count)}
                    className="p-2 text-tg-hint hover:text-red-500"
                    title={cat.item_count > 0 ? `Bu kategoriyada ${cat.item_count} ta mahsulot bor. O'chirish uchun avval mahsulotlarni o'chiring.` : "Kategoriyani o'chirish"}
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}

        {categories?.length === 0 && (
          <div className="text-center py-12 text-tg-hint">
            Kategoriyalar yo'q
          </div>
        )}
      </div>
    </div>
  )
}

export default CategoriesPage

