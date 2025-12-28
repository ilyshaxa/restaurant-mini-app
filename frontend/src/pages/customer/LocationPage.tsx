import React, { useEffect, useState, useRef } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery } from '@tanstack/react-query'
import { getOrder, submitLocation } from '@/api/orders'
import { useTelegram } from '@/hooks/useTelegram'
import LoadingSpinner from '@/components/common/LoadingSpinner'
import ErrorMessage from '@/components/common/ErrorMessage'

// Yandex Maps types
declare global {
  interface Window {
    ymaps: any
  }
}

const LocationPage: React.FC = () => {
  const navigate = useNavigate()
  const { orderId } = useParams<{ orderId: string }>()
  const { backButton, mainButton, haptic, showAlert, webApp } = useTelegram()
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null)
  const [address, setAddress] = useState('')
  const [isMapLoading, setIsMapLoading] = useState(true)
  const [isYandexMapsReady, setIsYandexMapsReady] = useState(false)
  const mapRef = useRef<HTMLDivElement>(null)
  const mapInstanceRef = useRef<any>(null)
  const placemarkRef = useRef<any>(null)
  const submitHandlerRef = useRef<(() => void) | null>(null)

  // Fetch order
  const { data: order, isLoading, error, refetch } = useQuery({
    queryKey: ['order', orderId],
    queryFn: () => getOrder(Number(orderId)),
    enabled: !!orderId,
  })

  // Submit location mutation
  const submitMutation = useMutation({
    mutationFn: () => submitLocation(
      Number(orderId),
      location!.lat,
      location!.lng,
      address || undefined
    ),
    onSuccess: () => {
      haptic?.notificationOccurred('success')
      navigate(`/status/${orderId}`)
    },
    onError: (error) => {
      haptic?.notificationOccurred('error')
      showAlert(error instanceof Error ? error.message : 'Xatolik yuz berdi')
      // Ensure button is reset on error
      mainButton?.hide()
    },
    retry: false, // Don't retry automatically
  })

  // Setup back button
  useEffect(() => {
    backButton?.show()
    const handleBack = () => navigate(`/status/${orderId}`)
    backButton?.onClick(handleBack)
    return () => {
      backButton?.offClick(handleBack)
      backButton?.hide()
    }
  }, [backButton, navigate, orderId])

  // Load Yandex Maps script
  useEffect(() => {
    if (window.ymaps) {
      setIsYandexMapsReady(true)
      return
    }

    // Timeout for script loading
    const loadTimeout = setTimeout(() => {
      setIsMapLoading(false)
      setIsYandexMapsReady(false)
      showAlert('Xarita yuklash vaqti tugadi. Iltimos, qayta urinib ko\'ring.')
    }, 15000) // 15 second timeout

    const script = document.createElement('script')
    script.src = 'https://api-maps.yandex.ru/2.1/?apikey=&lang=ru_RU'
    script.async = true
    script.onload = () => {
      clearTimeout(loadTimeout)
      // Timeout for ymaps.ready
      const readyTimeout = setTimeout(() => {
        setIsMapLoading(false)
        setIsYandexMapsReady(false)
        showAlert('Xarita tayyorlash vaqti tugadi.')
      }, 10000) // 10 second timeout for ready

      window.ymaps.ready(() => {
        clearTimeout(readyTimeout)
        setIsYandexMapsReady(true)
      })
    }
    script.onerror = () => {
      clearTimeout(loadTimeout)
      setIsMapLoading(false)
      setIsYandexMapsReady(false)
      showAlert('Xarita yuklanmadi. Iltimos, qayta urinib ko\'ring.')
    }
    document.head.appendChild(script)

    return () => {
      clearTimeout(loadTimeout)
      if (script.parentNode) {
        script.parentNode.removeChild(script)
      }
    }
  }, [showAlert])

  // Initialize Yandex Map
  useEffect(() => {
    if (!isYandexMapsReady || !mapRef.current || mapInstanceRef.current) {
      return
    }

    const initMap = async () => {
      try {
        // Try to get user's current location first
        let initialCoords = [41.3111, 69.2797] // Tashkent default
        let gotUserLocation = false

        // Try Telegram location API first
        if (webApp?.requestLocation) {
          try {
            webApp.requestLocation((loc) => {
              if (loc && loc.latitude && loc.longitude) {
                initialCoords = [loc.latitude, loc.longitude]
                gotUserLocation = true
              }
              createMap(initialCoords, gotUserLocation)
            })
            return // Don't continue, wait for callback
          } catch (e) {
            console.log('Telegram location API failed, trying browser geolocation')
          }
        }

        // Try browser geolocation
        if ('geolocation' in navigator) {
          navigator.geolocation.getCurrentPosition(
            (position) => {
              initialCoords = [position.coords.latitude, position.coords.longitude]
              gotUserLocation = true
              createMap(initialCoords, gotUserLocation)
            },
            () => {
              // Location denied or failed, use default
              createMap(initialCoords, false)
            },
            { 
              enableHighAccuracy: true, 
              timeout: 10000,
              maximumAge: 60000 // Accept cached location up to 1 minute old
            }
          )
        } else {
          createMap(initialCoords, false)
        }
      } catch (e) {
        console.error('Error initializing map:', e)
        setIsMapLoading(false)
      }
    }

    const createMap = async (coords: number[], useUserLocation: boolean) => {
      try {
        const map = new window.ymaps.Map(mapRef.current, {
          center: coords,
          zoom: useUserLocation ? 16 : 12, // Zoom in more if we have user's location
          controls: ['zoomControl', 'fullscreenControl'],
        })

        // Create placemark at user's location or default
        const placemark = new window.ymaps.Placemark(
          coords,
          { balloonContent: 'Yetkazib berish manzili' },
          {
            draggable: true,
            preset: 'islands#redDotIcon',
          }
        )

        placemark.events.add('dragend', async () => {
          const newCoords = placemark.geometry.getCoordinates()
          await updateLocation(newCoords[0], newCoords[1])
        })

        map.geoObjects.add(placemark)
        map.events.add('click', async (e: any) => {
          const coords = e.get('coords')
          placemark.geometry.setCoordinates(coords)
          await updateLocation(coords[0], coords[1])
        })

        mapInstanceRef.current = map
        placemarkRef.current = placemark

        // Get initial address
        await updateLocation(coords[0], coords[1])
        setIsMapLoading(false)
      } catch (e) {
        console.error('Error creating map:', e)
        setIsMapLoading(false)
        showAlert('Xarita yaratishda xatolik')
      }
    }

    initMap()

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.destroy()
        mapInstanceRef.current = null
      }
    }
  }, [isYandexMapsReady, webApp, showAlert])

  // Function to request current location and center map
  const requestCurrentLocation = () => {
    if (!mapInstanceRef.current || !placemarkRef.current) {
      return
    }

    haptic?.impactOccurred('light')
    setIsMapLoading(true)

    const getLocation = () => {
      // Try Telegram location API first
      if (webApp?.requestLocation) {
        webApp.requestLocation((loc) => {
          if (loc && loc.latitude && loc.longitude) {
            const coords = [loc.latitude, loc.longitude]
            mapInstanceRef.current.setCenter(coords, 16)
            placemarkRef.current.geometry.setCoordinates(coords)
            updateLocation(loc.latitude, loc.longitude)
            setIsMapLoading(false)
            haptic?.notificationOccurred('success')
          } else {
            tryBrowserLocation()
          }
        })
      } else {
        tryBrowserLocation()
      }
    }

    const tryBrowserLocation = () => {
      if ('geolocation' in navigator) {
        navigator.geolocation.getCurrentPosition(
          (position) => {
            const coords = [position.coords.latitude, position.coords.longitude]
            mapInstanceRef.current.setCenter(coords, 16)
            placemarkRef.current.geometry.setCoordinates(coords)
            updateLocation(position.coords.latitude, position.coords.longitude)
            setIsMapLoading(false)
            haptic?.notificationOccurred('success')
          },
          () => {
            setIsMapLoading(false)
            haptic?.notificationOccurred('error')
            showAlert('Joylashuvga ruxsat berilmadi yoki aniqlanmadi')
          },
          { enableHighAccuracy: true, timeout: 10000 }
        )
      } else {
        setIsMapLoading(false)
        showAlert('Joylashuv xizmati mavjud emas')
      }
    }

    getLocation()
  }

  // Update location and get address from Yandex Geocoder
  const updateLocation = async (lat: number, lng: number) => {
    try {
      setLocation({ lat, lng })
      haptic?.impactOccurred('light')

      // Get address from coordinates using Yandex Geocoder with timeout
      const geocodePromise = window.ymaps.geocode([lat, lng], { results: 1 })
      const timeoutPromise = new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Geocoding timeout')), 10000)
      )

      try {
        const res = await Promise.race([geocodePromise, timeoutPromise]) as any
        const firstGeoObject = res.geoObjects.get(0)
        if (firstGeoObject) {
          const addressText = firstGeoObject.getAddressLine()
          setAddress(addressText || '')
        }
      } catch (geocodeError) {
        // Geocoding failed or timed out - set empty address but don't block UI
        console.warn('Geocoding failed:', geocodeError)
        setAddress('')
      }
    } catch (e) {
      console.error('Error updating location:', e)
      // Ensure location is still set even if geocoding fails
      if (!location) {
        setLocation({ lat, lng })
      }
    }
  }

  // Setup main button
  useEffect(() => {
    // Remove any existing handler first
    if (submitHandlerRef.current) {
      mainButton?.offClick(submitHandlerRef.current)
      submitHandlerRef.current = null
    }
    
    if (location && !submitMutation.isPending) {
      mainButton?.setText('Joylashuvni yuborish')
      mainButton?.show()
      mainButton?.enable()
      mainButton?.hideProgress() // Ensure progress is hidden
      
      const handleSubmit = () => {
        haptic?.impactOccurred('medium')
        submitMutation.mutate()
      }
      submitHandlerRef.current = handleSubmit
      mainButton?.onClick(handleSubmit)
    } else if (submitMutation.isPending) {
      mainButton?.show()
      mainButton?.showProgress()
      mainButton?.disable()
    } else {
      mainButton?.hide()
      mainButton?.hideProgress()
    }
    
    return () => {
      if (submitHandlerRef.current) {
        mainButton?.offClick(submitHandlerRef.current)
        submitHandlerRef.current = null
      }
      mainButton?.hide()
      mainButton?.hideProgress()
    }
  }, [mainButton, location, submitMutation.isPending, haptic])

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
        <h1 className="text-2xl font-bold text-tg-text">Yetkazib berish</h1>
        <p className="text-tg-hint text-sm mt-1">
          Buyurtma #{order.id} uchun joylashuvingizni yuboring
        </p>
      </div>

      {/* Content */}
      <div className="flex-1 flex flex-col px-4 py-6 space-y-4">
        {/* Yandex Map */}
        <div className="card p-0 overflow-hidden">
          <div className="relative">
            {isMapLoading && (
              <div className="absolute inset-0 bg-tg-secondary-bg flex items-center justify-center z-10">
                <LoadingSpinner text="Xarita yuklanmoqda..." />
              </div>
            )}
            <div
              ref={mapRef}
              className="w-full h-64 bg-tg-secondary-bg"
              style={{ minHeight: '256px' }}
            />
          </div>
          <div className="p-3 border-t border-tg-bg flex items-center justify-between gap-2">
            <p className="text-xs text-tg-hint flex-1">
              Xaritada joylashuvni tanlang yoki belgini sudrab o'zgartiring
            </p>
            <button
              onClick={requestCurrentLocation}
              disabled={isMapLoading || !isYandexMapsReady || submitMutation.isPending}
              className="px-3 py-1.5 text-xs font-medium bg-brand-primary text-white rounded-lg active:scale-95 transition-transform disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none flex items-center gap-1.5"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              Mening joylashuvim
            </button>
          </div>
        </div>

        {/* Selected location info */}
        {location && (
          <div className="card space-y-2">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-green-500/10 flex items-center justify-center flex-shrink-0">
                <svg className="w-5 h-5 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-tg-text text-sm">Joylashuv tanlandi</p>
                <p className="text-xs text-tg-hint truncate">
                  {location.lat.toFixed(6)}, {location.lng.toFixed(6)}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Address input */}
        <div className="space-y-2">
          <label className="text-sm font-medium text-tg-text">
            Manzil
          </label>
          <textarea
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Manzil avtomatik to'ldiriladi yoki qo'lda kiriting..."
            className="input resize-none h-24"
          />
          <p className="text-xs text-tg-hint">
            Xaritadan tanlangan manzil yoki qo'shimcha ma'lumot (uy, kvartira, podyezd, qavat...)
          </p>
        </div>

        {/* Info */}
        <div className="text-center text-tg-hint text-sm">
          <p>Joylashuvingiz faqat yetkazib berish uchun ishlatiladi</p>
        </div>
      </div>

      {/* Loading overlay */}
      {submitMutation.isPending && (
        <div className="fixed inset-0 bg-tg-bg/80 backdrop-blur-sm flex items-center justify-center z-50">
          <LoadingSpinner size="lg" text="Yuborilmoqda..." />
        </div>
      )}
    </div>
  )
}

export default LocationPage

