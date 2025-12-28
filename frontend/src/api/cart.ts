/**
 * Cart API functions
 */
import { get, post, put, del } from './client'

export interface CartItem {
  id: number
  menu_item_id: number
  name_uz: string
  price: number
  quantity: number
  subtotal: number
  image_url: string | null
}

export interface CartResponse {
  items: CartItem[]
  total: number
  item_count: number
}

export async function getCart(): Promise<CartResponse> {
  return get<CartResponse>('/cart')
}

export async function addToCart(menuItemId: number, quantity: number = 1): Promise<CartItem> {
  return post<CartItem>('/cart/add', { menu_item_id: menuItemId, quantity })
}

export async function updateCartItem(menuItemId: number, quantity: number): Promise<CartItem | null> {
  return put<CartItem | null>('/cart/update', { menu_item_id: menuItemId, quantity })
}

export async function removeFromCart(menuItemId: number): Promise<void> {
  await del(`/cart/remove/${menuItemId}`)
}

export async function clearCart(): Promise<void> {
  await del('/cart/clear')
}

