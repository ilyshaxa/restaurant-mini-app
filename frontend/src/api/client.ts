/**
 * API client with Telegram WebApp authentication
 */

const API_BASE = '/api'

// Get initData from Telegram WebApp
function getInitData(): string {
  return window.Telegram?.WebApp?.initData ?? ''
}

// Generic fetch wrapper with auth and timeout
async function fetchAPI<T>(
  endpoint: string,
  options: RequestInit = {},
  timeout: number = 30000 // 30 second default timeout
): Promise<T> {
  const initData = getInitData()
  
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...(initData && { Authorization: `tma ${initData}` }),
    ...options.headers,
  }

  // Create AbortController for timeout
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), timeout)

  try {
    const response = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      headers,
      signal: controller.signal,
    })

    clearTimeout(timeoutId)

    if (!response.ok) {
      const error = await response.json().catch(() => ({ detail: 'Xatolik yuz berdi' }))
      throw new Error(error.detail || `HTTP ${response.status}`)
    }

    // Handle empty responses
    const text = await response.text()
    if (!text) return null as T
    
    return JSON.parse(text)
  } catch (error: any) {
    clearTimeout(timeoutId)
    if (error.name === 'AbortError') {
      throw new Error('So\'rov vaqti tugadi. Iltimos, qayta urinib ko\'ring.')
    }
    throw error
  }
}

// GET request
export async function get<T>(endpoint: string): Promise<T> {
  return fetchAPI<T>(endpoint)
}

// POST request
export async function post<T>(endpoint: string, data?: unknown): Promise<T> {
  return fetchAPI<T>(endpoint, {
    method: 'POST',
    body: data ? JSON.stringify(data) : undefined,
  })
}

// PUT request
export async function put<T>(endpoint: string, data?: unknown): Promise<T> {
  return fetchAPI<T>(endpoint, {
    method: 'PUT',
    body: data ? JSON.stringify(data) : undefined,
  })
}

// PATCH request
export async function patch<T>(endpoint: string, data?: unknown): Promise<T> {
  return fetchAPI<T>(endpoint, {
    method: 'PATCH',
    body: data ? JSON.stringify(data) : undefined,
  })
}

// DELETE request
export async function del<T>(endpoint: string): Promise<T> {
  return fetchAPI<T>(endpoint, {
    method: 'DELETE',
  })
}

// File upload with timeout
export async function uploadFile<T>(
  endpoint: string,
  file: File,
  fieldName: string = 'file',
  timeout: number = 60000 // 60 second timeout for file uploads
): Promise<T> {
  const initData = getInitData()
  const formData = new FormData()
  formData.append(fieldName, file)

  // Create AbortController for timeout
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), timeout)

  try {
    const response = await fetch(`${API_BASE}${endpoint}`, {
      method: 'POST',
      headers: {
        ...(initData && { Authorization: `tma ${initData}` }),
      },
      body: formData,
      signal: controller.signal,
    })

    clearTimeout(timeoutId)

    if (!response.ok) {
      const error = await response.json().catch(() => ({ detail: 'Yuklashda xatolik' }))
      throw new Error(error.detail || `HTTP ${response.status}`)
    }

    return response.json()
  } catch (error: any) {
    clearTimeout(timeoutId)
    if (error.name === 'AbortError') {
      throw new Error('Yuklash vaqti tugadi. Iltimos, qayta urinib ko\'ring.')
    }
    throw error
  }
}

export default { get, post, put, patch, del, uploadFile }

