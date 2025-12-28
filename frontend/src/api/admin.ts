/**
 * Admin API functions
 */
import { get, post, put, patch, del, uploadFile } from './client'

// Categories
export interface AdminCategory {
  id: number
  name_uz: string
  image_url: string | null
  sort_order: number
  is_active: boolean
  item_count: number
}

export async function getAdminCategories(): Promise<AdminCategory[]> {
  return get<AdminCategory[]>('/admin/categories')
}

export async function createCategory(data: {
  name_uz: string
  image_url?: string
  sort_order?: number
}): Promise<AdminCategory> {
  return post<AdminCategory>('/admin/categories', data)
}

export async function updateCategory(
  id: number,
  data: Partial<{
    name_uz: string
    image_url: string
    sort_order: number
    is_active: boolean
  }>
): Promise<AdminCategory> {
  return put<AdminCategory>(`/admin/categories/${id}`, data)
}

export async function deleteCategory(id: number): Promise<void> {
  await del(`/admin/categories/${id}`)
}

// Menu Items
export interface AdminMenuItem {
  id: number
  category_id: number
  category_name: string | null
  name_uz: string
  description_uz: string | null
  price: number
  image_url: string | null
  is_available: boolean
  is_active: boolean
  sort_order: number
}

export async function getAdminItems(categoryId?: number): Promise<AdminMenuItem[]> {
  const query = categoryId ? `?category_id=${categoryId}` : ''
  return get<AdminMenuItem[]>(`/admin/items${query}`)
}

export async function createItem(data: {
  category_id: number
  name_uz: string
  description_uz?: string
  price: number
  sort_order?: number
}): Promise<AdminMenuItem> {
  return post<AdminMenuItem>('/admin/items', data)
}

export async function updateItem(
  id: number,
  data: Partial<{
    category_id: number
    name_uz: string
    description_uz: string
    price: number
    image_url: string
    is_available: boolean
    is_active: boolean
    sort_order: number
  }>
): Promise<AdminMenuItem> {
  return put<AdminMenuItem>(`/admin/items/${id}`, data)
}

export async function toggleItemStock(id: number, isAvailable: boolean): Promise<void> {
  await patch(`/admin/items/${id}/stock`, { is_available: isAvailable })
}

export async function deleteItem(id: number): Promise<void> {
  await del(`/admin/items/${id}`)
}

export async function uploadItemImage(id: number, file: File): Promise<{ image_url: string }> {
  return uploadFile<{ image_url: string }>(`/admin/items/${id}/image`, file)
}

// Orders
export interface AdminOrderUser {
  telegram_id: number
  username: string | null
  first_name: string | null
  last_name: string | null
  phone_number: string | null
}

export interface AdminOrder {
  id: number
  user: AdminOrderUser
  status: string
  total_amount: number
  items: Array<{
    id: number
    name_uz: string
    price: number
    quantity: number
    subtotal: number
  }>
  receipt_file_path: string | null
  latitude: number | null
  longitude: number | null
  address_text: string | null
  tracking_link: string | null
  rejection_reason: string | null
  created_at: string
  updated_at: string
}

export interface DashboardStats {
  today_orders: number
  today_revenue: number
  pending_orders: number
  total_orders: number
}

export async function getDashboard(): Promise<DashboardStats> {
  return get<DashboardStats>('/admin/orders/dashboard')
}

export async function getAdminOrders(status?: string): Promise<AdminOrder[]> {
  const query = status ? `?status_filter=${status}` : ''
  return get<AdminOrder[]>(`/admin/orders${query}`)
}

export async function getPendingOrders(): Promise<AdminOrder[]> {
  return get<AdminOrder[]>('/admin/orders/pending')
}

export async function confirmOrder(id: number): Promise<void> {
  await post(`/admin/orders/${id}/confirm`)
}

export async function rejectOrder(id: number, reason?: string): Promise<void> {
  await post(`/admin/orders/${id}/reject`, { reason })
}

export async function requestNewReceipt(id: number): Promise<void> {
  await post(`/admin/orders/${id}/request-receipt`)
}

export async function addTrackingLink(id: number, trackingLink: string): Promise<void> {
  await post(`/admin/orders/${id}/tracking`, { tracking_link: trackingLink })
}

export async function completeOrder(id: number): Promise<void> {
  await post(`/admin/orders/${id}/complete`)
}

