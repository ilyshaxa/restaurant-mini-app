import { useEffect, useState, useCallback } from 'react'

// Telegram WebApp types
interface TelegramWebApp {
  initData: string
  initDataUnsafe: {
    user?: {
      id: number
      first_name: string
      last_name?: string
      username?: string
      language_code?: string
    }
    start_param?: string
  }
  colorScheme: 'light' | 'dark'
  themeParams: Record<string, string>
  isExpanded: boolean
  viewportHeight: number
  viewportStableHeight: number
  MainButton: {
    text: string
    color: string
    textColor: string
    isVisible: boolean
    isActive: boolean
    isProgressVisible: boolean
    setText: (text: string) => void
    onClick: (callback: () => void) => void
    offClick: (callback: () => void) => void
    show: () => void
    hide: () => void
    enable: () => void
    disable: () => void
    showProgress: (leaveActive?: boolean) => void
    hideProgress: () => void
  }
  BackButton: {
    isVisible: boolean
    onClick: (callback: () => void) => void
    offClick: (callback: () => void) => void
    show: () => void
    hide: () => void
  }
  HapticFeedback: {
    impactOccurred: (style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft') => void
    notificationOccurred: (type: 'error' | 'success' | 'warning') => void
    selectionChanged: () => void
  }
  ready: () => void
  expand: () => void
  close: () => void
  showAlert: (message: string, callback?: () => void) => void
  showConfirm: (message: string, callback?: (confirmed: boolean) => void) => void
  openLink: (url: string, options?: { try_instant_view?: boolean }) => void
  requestLocation: (callback: (location: { latitude: number; longitude: number } | null) => void) => void
}

declare global {
  interface Window {
    Telegram?: {
      WebApp: TelegramWebApp
    }
  }
}

interface UseTelegramResult {
  webApp: TelegramWebApp | null
  user: TelegramWebApp['initDataUnsafe']['user'] | null
  initData: string
  isInTelegram: boolean
  colorScheme: 'light' | 'dark'
  ready: () => void
  expand: () => void
  close: () => void
  showAlert: (message: string) => Promise<void>
  showConfirm: (message: string) => Promise<boolean>
  haptic: TelegramWebApp['HapticFeedback'] | null
  mainButton: TelegramWebApp['MainButton'] | null
  backButton: TelegramWebApp['BackButton'] | null
}

export function useTelegram(): UseTelegramResult {
  const [webApp, setWebApp] = useState<TelegramWebApp | null>(null)

  useEffect(() => {
    const tg = window.Telegram?.WebApp
    if (tg) {
      setWebApp(tg)
      tg.ready()
      tg.expand()
    }
  }, [])

  const showAlert = useCallback((message: string): Promise<void> => {
    return new Promise((resolve) => {
      if (webApp) {
        webApp.showAlert(message, resolve)
      } else {
        alert(message)
        resolve()
      }
    })
  }, [webApp])

  const showConfirm = useCallback((message: string): Promise<boolean> => {
    return new Promise((resolve) => {
      let resolved = false
      
      const safeResolve = (value: boolean) => {
        if (!resolved) {
          resolved = true
          resolve(value)
        }
      }
      
      if (webApp && typeof webApp.showConfirm === 'function') {
        // Timeout fallback in case callback never fires
        const timeout = setTimeout(() => {
          console.warn('Telegram showConfirm timed out, falling back to browser confirm')
          safeResolve(window.confirm(message))
        }, 5000)
        
        try {
          webApp.showConfirm(message, (confirmed) => {
            clearTimeout(timeout)
            safeResolve(confirmed ?? false)
          })
        } catch (e) {
          clearTimeout(timeout)
          console.error('Telegram showConfirm error:', e)
          safeResolve(window.confirm(message))
        }
      } else {
        safeResolve(window.confirm(message))
      }
    })
  }, [webApp])

  return {
    webApp,
    user: webApp?.initDataUnsafe?.user ?? null,
    initData: webApp?.initData ?? '',
    isInTelegram: !!webApp?.initData,
    colorScheme: webApp?.colorScheme ?? 'light',
    ready: () => webApp?.ready(),
    expand: () => webApp?.expand(),
    close: () => webApp?.close(),
    showAlert,
    showConfirm,
    haptic: webApp?.HapticFeedback ?? null,
    mainButton: webApp?.MainButton ?? null,
    backButton: webApp?.BackButton ?? null,
  }
}

export default useTelegram

