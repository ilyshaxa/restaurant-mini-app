/**
 * Cart state management with Zustand
 */
import { create } from 'zustand'
import { CartItem, CartResponse, getCart, addToCart, updateCartItem, removeFromCart, clearCart } from '@/api/cart'

interface CartState {
  items: CartItem[]
  total: number
  itemCount: number
  isLoading: boolean
  error: string | null
  
  // Actions
  fetchCart: () => Promise<void>
  addItem: (menuItemId: number, quantity?: number) => Promise<void>
  updateQuantity: (menuItemId: number, quantity: number) => Promise<void>
  removeItem: (menuItemId: number) => Promise<void>
  clear: () => Promise<void>
}

export const useCartStore = create<CartState>((set, get) => ({
  items: [],
  total: 0,
  itemCount: 0,
  isLoading: false,
  error: null,

  fetchCart: async () => {
    set({ isLoading: true, error: null })
    try {
      const cart = await getCart()
      set({
        items: cart.items,
        total: cart.total,
        itemCount: cart.item_count,
        isLoading: false,
      })
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Xatolik yuz berdi',
        isLoading: false,
      })
    }
  },

  addItem: async (menuItemId: number, quantity: number = 1) => {
    set({ isLoading: true, error: null })
    try {
      await addToCart(menuItemId, quantity)
      await get().fetchCart()
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Xatolik yuz berdi',
        isLoading: false,
      })
    }
  },

  updateQuantity: async (menuItemId: number, quantity: number) => {
    set({ isLoading: true, error: null })
    try {
      await updateCartItem(menuItemId, quantity)
      await get().fetchCart()
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Xatolik yuz berdi',
        isLoading: false,
      })
    }
  },

  removeItem: async (menuItemId: number) => {
    set({ isLoading: true, error: null })
    try {
      await removeFromCart(menuItemId)
      await get().fetchCart()
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Xatolik yuz berdi',
        isLoading: false,
      })
    }
  },

  clear: async () => {
    set({ isLoading: true, error: null })
    try {
      await clearCart()
      set({
        items: [],
        total: 0,
        itemCount: 0,
        isLoading: false,
      })
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Xatolik yuz berdi',
        isLoading: false,
      })
    }
  },
}))

export default useCartStore

