/**
 * Orders API functions
 */
import { get, post, uploadFile } from './client'

export interface OrderItem {
  id: number
  name_uz: string
  price: number
  quantity: number
  subtotal: number
}

export interface Order {
  id: number
  status: string
  total_amount: number
  items: OrderItem[]
  receipt_uploaded: boolean
  location_sent: boolean
  tracking_link: string | null
  rejection_reason: string | null
  created_at: string
}

export interface PaymentInfo {
  card_number: string
  card_holder: string
  amount: number
}

export interface CreateOrderResponse {
  order: Order
  payment_info: PaymentInfo
}

export async function createOrder(): Promise<CreateOrderResponse> {
  return post<CreateOrderResponse>('/orders')
}

export async function getActiveOrder(): Promise<Order | null> {
  return get<Order | null>('/orders/active')
}

export async function getOrder(orderId: number): Promise<Order> {
  return get<Order>(`/orders/${orderId}`)
}

export async function getOrders(): Promise<Order[]> {
  return get<Order[]>('/orders')
}

export async function uploadReceipt(orderId: number, file: File): Promise<void> {
  await uploadFile(`/upload/receipt/${orderId}`, file)
}

export async function submitLocation(
  orderId: number,
  latitude: number,
  longitude: number,
  addressText?: string
): Promise<void> {
  await post(`/orders/${orderId}/location`, {
    latitude,
    longitude,
    address_text: addressText,
  })
}

export async function cancelOrder(orderId: number): Promise<void> {
  await post(`/orders/${orderId}/cancel`)
}

// Order status labels in Uzbek
export const ORDER_STATUS_LABELS: Record<string, string> = {
  pending: 'Kutilmoqda',
  awaiting_receipt: "To'lov kutilmoqda",
  awaiting_confirmation: 'Tasdiqlanmoqda',
  awaiting_location: 'Joylashuv kutilmoqda',
  confirmed: 'Tasdiqlandi',
  in_delivery: 'Yetkazilmoqda',
  completed: 'Yakunlandi',
  rejected: 'Rad etildi',
}

