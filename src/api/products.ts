import { apiRequest } from './client'

export type InventoryInput = {
  stockQuantity: number
  reservedStock: number
}

export type ProductAddDto = {
  name: string
  description: string
  price: number
  /** Omit or null when no image — both are accepted by the API. */
  imageUrl: string | null
  available: boolean
  inventoryDto: InventoryInput
}

export function imageUrlForAddProduct(value: string): string | null {
  const trimmed = value.trim()
  return trimmed === '' ? null : trimmed
}

export type AddProductsBody = {
  categoryId: number
  productsDto: ProductAddDto[]
}

export type InventoryUpdateDto = {
  id: number
  productDto: null
  stockQuantity: number
  reservedStock: number
}

export type ProductUpdateBody = {
  name: string
  description: string
  price: number
  imageUrl: string
  available: boolean
  unit: string
  categoryDto: null
  inventoryDto: InventoryUpdateDto
}

export function addProductsToCategory(body: AddProductsBody) {
  return apiRequest<unknown>('/api/category/add-products', {
    method: 'POST',
    json: body,
  })
}

/** PUT `/api/product/update/{productId}` — the path segment is the product’s id (not inventory id). */
export function updateProduct(productId: number, body: ProductUpdateBody) {
  return apiRequest<unknown>(`/api/product/update/${productId}`, {
    method: 'PUT',
    json: body,
  })
}
