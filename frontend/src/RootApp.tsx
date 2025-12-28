/**
 * Root app component that routes to customer or admin app
 */
import React, { useEffect, useState } from 'react'
import App from './App'
import AdminApp from './AdminApp'

// Check route immediately (before React renders)
const checkIsAdminRoute = (): boolean => {
  const pathname = window.location.pathname
  const hash = window.location.hash
  const search = window.location.search
  const isAdmin = pathname.startsWith('/admin') || 
                  hash.startsWith('#/admin') || 
                  search.includes('admin=true')
  
  // #region agent log
  fetch('http://127.0.0.1:7242/ingest/d0efcf01-5580-4f91-b3be-fefbbd459cae',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'RootApp.tsx:checkIsAdminRoute',message:'Initial route check',data:{pathname,hash,search,isAdmin,href:window.location.href},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'})}).catch(()=>{});
  // #endregion
  
  console.log('[RootApp] Initial check - Pathname:', pathname, 'Hash:', hash, 'Search:', search, 'IsAdmin:', isAdmin)
  return isAdmin
}

const RootApp: React.FC = () => {
  // Check immediately on first render
  const [isAdminRoute, setIsAdminRoute] = useState(checkIsAdminRoute)

  // #region agent log
  fetch('http://127.0.0.1:7242/ingest/d0efcf01-5580-4f91-b3be-fefbbd459cae',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'RootApp.tsx:RootApp',message:'RootApp render',data:{isAdminRoute,pathname:window.location.pathname},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
  // #endregion

  useEffect(() => {
    // Re-check route on mount and when location changes
    const checkRoute = () => {
      const pathname = window.location.pathname
      const hash = window.location.hash
      const search = window.location.search
      const isAdmin = pathname.startsWith('/admin') || 
                      hash.startsWith('#/admin') || 
                      search.includes('admin=true')
      
      // #region agent log
      fetch('http://127.0.0.1:7242/ingest/d0efcf01-5580-4f91-b3be-fefbbd459cae',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'RootApp.tsx:useEffect:checkRoute',message:'Route check in useEffect',data:{pathname,hash,search,isAdmin},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'C'})}).catch(()=>{});
      // #endregion
      
      console.log('[RootApp] Route changed - Pathname:', pathname, 'Hash:', hash, 'Search:', search, 'IsAdmin:', isAdmin)
      setIsAdminRoute(isAdmin)
    }

    // Check again after mount
    checkRoute()

    // Listen for navigation changes
    window.addEventListener('popstate', checkRoute)
    window.addEventListener('hashchange', checkRoute)

    return () => {
      window.removeEventListener('popstate', checkRoute)
      window.removeEventListener('hashchange', checkRoute)
    }
  }, [])

  // #region agent log
  fetch('http://127.0.0.1:7242/ingest/d0efcf01-5580-4f91-b3be-fefbbd459cae',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'RootApp.tsx:render',message:'RootApp rendering decision',data:{isAdminRoute,rendering:isAdminRoute?'AdminApp':'App',pathname:window.location.pathname},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'D'})}).catch(()=>{});
  // #endregion

  console.log('[RootApp] Rendering:', isAdminRoute ? 'AdminApp' : 'App')
  return isAdminRoute ? <AdminApp /> : <App />
}

export default RootApp

