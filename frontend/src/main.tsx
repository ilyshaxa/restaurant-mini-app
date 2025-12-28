import React from 'react'
import ReactDOM from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import RootApp from './RootApp'
import './styles/globals.css'

// #region agent log
fetch('http://127.0.0.1:7242/ingest/d0efcf01-5580-4f91-b3be-fefbbd459cae',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'main.tsx:17',message:'main.tsx entry',data:{href:window.location.href,pathname:window.location.pathname,hash:window.location.hash,search:window.location.search},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'})}).catch(()=>{});
// #endregion

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 1000 * 60, // 1 minute
      refetchOnWindowFocus: false,
      gcTime: 1000 * 60 * 5, // 5 minutes (formerly cacheTime)
      networkMode: 'online',
    },
    mutations: {
      retry: false, // Don't retry mutations automatically
      networkMode: 'online',
    },
  },
})

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <RootApp />
    </QueryClientProvider>
  </React.StrictMode>,
)

