import React, { useEffect, useState, useRef } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getAdminCategories, getAdminItems, createItem, updateItem, uploadItemImage, AdminMenuItem } from '@/api/admin'
import { useTelegram } from '@/hooks/useTelegram'
import LoadingSpinner from '@/components/common/LoadingSpinner'

const ItemFormPage: React.FC = () => {
  const navigate = useNavigate()
  const { itemId } = useParams<{ itemId: string }>()
  const queryClient = useQueryClient()
  const { backButton, mainButton, haptic, showAlert } = useTelegram()
  const fileInputRef = useRef<HTMLInputElement>(null)
  
  const isEditing = !!itemId

  const [formData, setFormData] = useState({
    name_uz: '',
    description_uz: '',
    price: '',
    category_id: '',
  })
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)

  // Fetch categories
  const { data: categories } = useQuery({
    queryKey: ['admin-categories'],
    queryFn: getAdminCategories,
  })

  // Fetch item if editing
  const { data: existingItem, isLoading: isLoadingItem } = useQuery({
    queryKey: ['admin-item', itemId],
    queryFn: async () => {
      const items = await getAdminItems()
      return items.find(i => i.id === Number(itemId))
    },
    enabled: isEditing,
  })

  // Populate form when editing
  useEffect(() => {
    if (existingItem) {
      setFormData({
        name_uz: existingItem.name_uz,
        description_uz: existingItem.description_uz || '',
        price: existingItem.price.toString(),
        category_id: existingItem.category_id.toString(),
      })
      setImagePreview(existingItem.image_url)
    }
  }, [existingItem])

  // Setup back button
  useEffect(() => {
    backButton?.show()
    const handleBack = () => navigate('/admin/items')
    backButton?.onClick(handleBack)
    return () => {
      backButton?.offClick(handleBack)
      backButton?.hide()
    }
  }, [backButton, navigate])

  // Setup main button
  useEffect(() => {
    const isValid = formData.name_uz && formData.price && formData.category_id
    
    if (isValid) {
      mainButton?.setText(isEditing ? 'Saqlash' : 'Yaratish')
      mainButton?.show()
      mainButton?.enable()
      
      const handleSave = () => {
        haptic?.impactOccurred('medium')
        handleSubmit()
      }
      mainButton?.onClick(handleSave)
      
      return () => {
        mainButton?.offClick(handleSave)
        mainButton?.hide()
      }
    } else {
      mainButton?.hide()
    }
  }, [mainButton, formData, isEditing, haptic])

  // Create mutation
  const createMutation = useMutation({
    mutationFn: async () => {
      const item = await createItem({
        name_uz: formData.name_uz,
        description_uz: formData.description_uz || undefined,
        price: parseInt(formData.price),
        category_id: parseInt(formData.category_id),
      })
      
      // Upload image if selected
      if (selectedFile) {
        await uploadItemImage(item.id, selectedFile)
      }
      
      return item
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-items'] })
      haptic?.notificationOccurred('success')
      navigate('/admin/items')
    },
    onError: (error) => {
      haptic?.notificationOccurred('error')
      showAlert(error instanceof Error ? error.message : 'Xatolik')
    },
  })

  // Update mutation
  const updateMutation = useMutation({
    mutationFn: async () => {
      await updateItem(Number(itemId), {
        name_uz: formData.name_uz,
        description_uz: formData.description_uz || undefined,
        price: parseInt(formData.price),
        category_id: parseInt(formData.category_id),
      })
      
      // Upload image if selected
      if (selectedFile) {
        await uploadItemImage(Number(itemId), selectedFile)
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-items'] })
      haptic?.notificationOccurred('success')
      navigate('/admin/items')
    },
    onError: (error) => {
      haptic?.notificationOccurred('error')
      showAlert(error instanceof Error ? error.message : 'Xatolik')
    },
  })

  const handleSubmit = () => {
    if (isEditing) {
      updateMutation.mutate()
    } else {
      createMutation.mutate()
    }
  }

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      setSelectedFile(file)
      setImagePreview(URL.createObjectURL(file))
      haptic?.impactOccurred('light')
    }
  }

  const isPending = createMutation.isPending || updateMutation.isPending

  if (isEditing && isLoadingItem) {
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
        <h1 className="text-2xl font-bold text-tg-text">
          {isEditing ? 'Tahrirlash' : 'Yangi mahsulot'}
        </h1>
      </div>

      {/* Form */}
      <div className="px-4 py-4 space-y-4">
        {/* Image */}
        <div>
          <label className="text-sm font-medium text-tg-text mb-2 block">
            Rasm
          </label>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleImageChange}
            className="hidden"
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            className="w-full aspect-video max-h-48 rounded-xl border-2 border-dashed border-tg-hint/30 overflow-hidden flex items-center justify-center bg-tg-secondary-bg"
          >
            {imagePreview ? (
              <img 
                src={imagePreview} 
                alt="Preview"
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="text-center text-tg-hint">
                <svg className="w-10 h-10 mx-auto mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                <p className="text-sm">Rasm yuklash</p>
              </div>
            )}
          </button>
        </div>

        {/* Name */}
        <div>
          <label className="text-sm font-medium text-tg-text mb-2 block">
            Nomi *
          </label>
          <input
            type="text"
            value={formData.name_uz}
            onChange={(e) => setFormData(prev => ({ ...prev, name_uz: e.target.value }))}
            placeholder="Mahsulot nomi"
            className="input"
          />
        </div>

        {/* Description */}
        <div>
          <label className="text-sm font-medium text-tg-text mb-2 block">
            Tavsif
          </label>
          <textarea
            value={formData.description_uz}
            onChange={(e) => setFormData(prev => ({ ...prev, description_uz: e.target.value }))}
            placeholder="Qisqacha tavsif"
            className="input resize-none h-24"
          />
        </div>

        {/* Category */}
        <div>
          <label className="text-sm font-medium text-tg-text mb-2 block">
            Kategoriya *
          </label>
          <select
            value={formData.category_id}
            onChange={(e) => setFormData(prev => ({ ...prev, category_id: e.target.value }))}
            className="input"
          >
            <option value="">Tanlang...</option>
            {categories?.filter(c => c.is_active).map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name_uz}
              </option>
            ))}
          </select>
        </div>

        {/* Price */}
        <div>
          <label className="text-sm font-medium text-tg-text mb-2 block">
            Narxi (so'm) *
          </label>
          <input
            type="number"
            value={formData.price}
            onChange={(e) => setFormData(prev => ({ ...prev, price: e.target.value }))}
            placeholder="15000"
            className="input"
            min="0"
          />
        </div>
      </div>

      {/* Loading overlay */}
      {isPending && (
        <div className="fixed inset-0 bg-tg-bg/80 backdrop-blur-sm flex items-center justify-center z-50">
          <LoadingSpinner size="lg" text="Saqlanmoqda..." />
        </div>
      )}
    </div>
  )
}

export default ItemFormPage

