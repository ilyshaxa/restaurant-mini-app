import React, { useEffect, useState, useRef } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery } from '@tanstack/react-query'
import { getOrder, uploadReceipt } from '@/api/orders'
import { useTelegram } from '@/hooks/useTelegram'
import LoadingSpinner from '@/components/common/LoadingSpinner'
import ErrorMessage from '@/components/common/ErrorMessage'

const ReceiptPage: React.FC = () => {
  const navigate = useNavigate()
  const { orderId } = useParams<{ orderId: string }>()
  const { backButton, mainButton, haptic, showAlert } = useTelegram()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const uploadHandlerRef = useRef<(() => void) | null>(null)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)

  // Fetch order
  const { data: order, isLoading, error, refetch } = useQuery({
    queryKey: ['order', orderId],
    queryFn: () => getOrder(Number(orderId)),
    enabled: !!orderId,
  })

  // Upload mutation
  const uploadMutation = useMutation({
    mutationFn: (file: File) => uploadReceipt(Number(orderId), file),
    onSuccess: () => {
      haptic?.notificationOccurred('success')
      navigate(`/status/${orderId}`)
    },
    onError: (error) => {
      haptic?.notificationOccurred('error')
      showAlert(error instanceof Error ? error.message : 'Yuklashda xatolik')
      // Reset button on error
      mainButton?.hide()
    },
    retry: false, // Don't retry automatically
  })

  // Setup back button
  useEffect(() => {
    backButton?.show()
    const handleBack = () => navigate(`/checkout`)
    backButton?.onClick(handleBack)
    return () => {
      backButton?.offClick(handleBack)
      backButton?.hide()
    }
  }, [backButton, navigate])

  // Setup main button
  useEffect(() => {
    // Remove any existing handler first
    if (uploadHandlerRef.current) {
      mainButton?.offClick(uploadHandlerRef.current)
      uploadHandlerRef.current = null
    }
    
    if (selectedFile && !uploadMutation.isPending) {
      mainButton?.setText('Chekni yuborish')
      mainButton?.show()
      mainButton?.enable()
      mainButton?.hideProgress() // Ensure progress is hidden
      
      const handleUpload = () => {
        haptic?.impactOccurred('medium')
        uploadMutation.mutate(selectedFile)
      }
      uploadHandlerRef.current = handleUpload
      mainButton?.onClick(handleUpload)
    } else if (uploadMutation.isPending) {
      mainButton?.show()
      mainButton?.showProgress()
      mainButton?.disable()
    } else {
      mainButton?.hide()
      mainButton?.hideProgress()
    }
    
    return () => {
      if (uploadHandlerRef.current) {
        mainButton?.offClick(uploadHandlerRef.current)
        uploadHandlerRef.current = null
      }
      mainButton?.hide()
      mainButton?.hideProgress()
    }
  }, [mainButton, selectedFile, uploadMutation.isPending, haptic])

  // Handle file selection
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      setSelectedFile(file)
      
      // Create preview URL
      const url = URL.createObjectURL(file)
      setPreviewUrl(url)
      
      haptic?.impactOccurred('light')
    }
  }

  // Cleanup preview URL
  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl)
      }
    }
  }, [previewUrl])

  const openFilePicker = () => {
    fileInputRef.current?.click()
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
        <h1 className="text-2xl font-bold text-tg-text">To'lov cheki</h1>
        <p className="text-tg-hint text-sm mt-1">
          Buyurtma #{order.id} uchun to'lov cheki rasmini yuklang
        </p>
      </div>

      {/* Upload area */}
      <div className="flex-1 px-4 py-6">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleFileChange}
          className="hidden"
        />

        {previewUrl ? (
          <div className="space-y-4">
            {/* Preview */}
            <div className="relative rounded-2xl overflow-hidden bg-tg-secondary-bg">
              <img 
                src={previewUrl} 
                alt="Chek rasmi"
                className="w-full max-h-96 object-contain"
              />
              <button
                onClick={openFilePicker}
                className="absolute bottom-4 right-4 p-3 rounded-full bg-tg-bg/90 backdrop-blur shadow-lg"
              >
                <svg className="w-5 h-5 text-tg-text" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
              </button>
            </div>

            {/* File info */}
            <div className="text-center text-tg-hint text-sm">
              <p>{selectedFile?.name}</p>
              <p>{(selectedFile?.size ?? 0 / 1024 / 1024).toFixed(2)} MB</p>
            </div>
          </div>
        ) : (
          <button
            onClick={openFilePicker}
            disabled={uploadMutation.isPending}
            className="w-full aspect-square max-h-80 rounded-2xl border-2 border-dashed border-tg-hint/30 flex flex-col items-center justify-center gap-4 active:bg-tg-secondary-bg/50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none"
          >
            <div className="w-20 h-20 rounded-full bg-brand-primary/10 flex items-center justify-center">
              <svg className="w-10 h-10 text-brand-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            </div>
            <div className="text-center">
              <p className="font-medium text-tg-text">Rasm yuklash</p>
              <p className="text-sm text-tg-hint mt-1">
                Kamera yoki galereyadan tanlang
              </p>
            </div>
          </button>
        )}
      </div>

      {/* Loading overlay */}
      {uploadMutation.isPending && (
        <div className="fixed inset-0 bg-tg-bg/80 backdrop-blur-sm flex items-center justify-center z-50">
          <LoadingSpinner size="lg" text="Yuklanmoqda..." />
        </div>
      )}
    </div>
  )
}

export default ReceiptPage

