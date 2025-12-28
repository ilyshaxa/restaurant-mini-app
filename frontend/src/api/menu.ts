/**
 * Menu API functions
 */
import { get } from './client'

export interface MenuItem {
  id: number
  name_uz: string
  description_uz: string | null
  price: number
  image_url: string | null
}

export interface Category {
  id: number
  name_uz: string
  image_url: string | null
  items: MenuItem[]
}

export interface MenuResponse {
  categories: Category[]
}

export async function getMenu(): Promise<MenuResponse> {
  return get<MenuResponse>('/menu')
}

export async function getCategories(): Promise<Category[]> {
  return get<Category[]>('/menu/categories')
}

export async function getCategoryItems(categoryId: number): Promise<MenuItem[]> {
  return get<MenuItem[]>(`/menu/category/${categoryId}`)
}

export async function getMenuItem(itemId: number): Promise<MenuItem> {
  return get<MenuItem>(`/menu/item/${itemId}`)
}

