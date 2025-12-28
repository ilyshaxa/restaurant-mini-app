import React from 'react'

interface NotInTelegramPageProps {
  botUsername?: string
}

const NotInTelegramPage: React.FC<NotInTelegramPageProps> = ({ 
  botUsername = 'restaurant_bot' 
}) => {
  const telegramLink = `https://t.me/${botUsername}`

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-gradient-to-br from-brand-primary/10 to-brand-secondary/10">
      <div className="text-center max-w-sm animate-fade-in">
        {/* Icon */}
        <div className="w-24 h-24 mx-auto mb-6 rounded-full bg-brand-primary/10 flex items-center justify-center">
          <svg 
            className="w-12 h-12 text-brand-primary" 
            fill="none" 
            stroke="currentColor" 
            viewBox="0 0 24 24"
          >
            <path 
              strokeLinecap="round" 
              strokeLinejoin="round" 
              strokeWidth={2} 
              d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" 
            />
          </svg>
        </div>

        {/* Message */}
        <h1 className="text-2xl font-bold text-tg-text mb-3">
          Telegram orqali oching
        </h1>
        <p className="text-tg-hint mb-8 leading-relaxed">
          Bu ilova faqat Telegram orqali ochilishi mumkin. 
          Iltimos, quyidagi tugmani bosing.
        </p>

        {/* Button */}
        <a
          href={telegramLink}
          className="inline-flex items-center justify-center gap-2 btn-primary w-full"
        >
          <svg 
            className="w-5 h-5" 
            viewBox="0 0 24 24" 
            fill="currentColor"
          >
            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.64 6.8c-.15 1.58-.8 5.42-1.13 7.19-.14.75-.42 1-.68 1.03-.58.05-1.02-.38-1.58-.75-.88-.58-1.38-.94-2.23-1.5-.99-.65-.35-1.01.22-1.59.15-.15 2.71-2.48 2.76-2.69a.2.2 0 00-.05-.18c-.06-.05-.14-.03-.21-.02-.09.02-1.49.95-4.22 2.79-.4.27-.76.41-1.08.4-.36-.01-1.04-.2-1.55-.37-.63-.2-1.12-.31-1.08-.66.02-.18.27-.36.74-.55 2.92-1.27 4.86-2.11 5.83-2.51 2.78-1.16 3.35-1.36 3.73-1.36.08 0 .27.02.39.12.1.08.13.19.14.27-.01.06.01.24 0 .38z"/>
          </svg>
          Telegram'da ochish
        </a>

        {/* Telegram logo watermark */}
        <div className="mt-12 opacity-20">
          <svg 
            className="w-8 h-8 mx-auto" 
            viewBox="0 0 24 24" 
            fill="currentColor"
          >
            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.64 6.8c-.15 1.58-.8 5.42-1.13 7.19-.14.75-.42 1-.68 1.03-.58.05-1.02-.38-1.58-.75-.88-.58-1.38-.94-2.23-1.5-.99-.65-.35-1.01.22-1.59.15-.15 2.71-2.48 2.76-2.69a.2.2 0 00-.05-.18c-.06-.05-.14-.03-.21-.02-.09.02-1.49.95-4.22 2.79-.4.27-.76.41-1.08.4-.36-.01-1.04-.2-1.55-.37-.63-.2-1.12-.31-1.08-.66.02-.18.27-.36.74-.55 2.92-1.27 4.86-2.11 5.83-2.51 2.78-1.16 3.35-1.36 3.73-1.36.08 0 .27.02.39.12.1.08.13.19.14.27-.01.06.01.24 0 .38z"/>
          </svg>
        </div>
      </div>
    </div>
  )
}

export default NotInTelegramPage

