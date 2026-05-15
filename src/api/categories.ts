import { apiRequest } from './client'
import type { ProductUpdateBody } from './products'

export async function fetchAllCategories() {
  return apiRequest<unknown>('/api/category/all', { method: 'GET' })
}

export type NormalizedProduct = {
  id: number
  categoryId: number
  categoryLabel: string
  name: string
  description: string
  price: number
  imageUrl: string
  available: boolean
  unit: string
  inventoryId: number
  stockQuantity: number
  reservedStock: number
}

function asObj(v: unknown): Record<string, unknown> | null {
  return v && typeof v === 'object' && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : null
}

function num(v: unknown, fallback: number): number {
  const n = Number(v)
  return Number.isFinite(n) ? n : fallback
}

function str(v: unknown, fallback = ''): string {
  if (typeof v === 'string') return v
  if (v == null) return fallback
  return String(v)
}

function bool(v: unknown, fallback: boolean): boolean {
  return typeof v === 'boolean' ? v : fallback
}

/** Supports array root, `{ value: [] }`, `{ data: [] }`, `{ content: [] }`, and nested products on each category. */
export function flattenCategoriesFromResponse(data: unknown): NormalizedProduct[] {
  let list: unknown[] = []
  if (Array.isArray(data)) list = data
  else {
    const o = asObj(data)
    if (Array.isArray(o?.value)) list = o.value as unknown[]
    else if (Array.isArray(o?.data)) list = o.data as unknown[]
    else if (Array.isArray(o?.content)) list = o.content as unknown[]
  }

  const out: NormalizedProduct[] = []
  for (const item of list) {
    const cat = asObj(item)
    if (!cat) continue
    const categoryId = num(cat.id, NaN)
    const categoryLabel = str(cat.name, Number.isFinite(categoryId) ? `Category ${categoryId}` : 'Category')
    const rawProducts =
      cat.products ?? cat.productDtos ?? cat.productList ?? cat.productsDto
    const products = Array.isArray(rawProducts) ? rawProducts : []
    for (const pr of products) {
      const p = asObj(pr)
      if (!p) continue
      const id = num(p.id, NaN)
      if (!Number.isFinite(id)) continue
      const inv = asObj(p.inventoryDto) ?? {}
      const inventoryId = num(inv.id, NaN)
      out.push({
        id,
        categoryId: Number.isFinite(categoryId) ? categoryId : 0,
        categoryLabel,
        name: str(p.name, ''),
        description: str(p.description, ''),
        price: num(p.price, 0),
        imageUrl: str(p.imageUrl, ''),
        available: bool(p.available, true),
        unit: str(p.unit, 'kg'),
        inventoryId: Number.isFinite(inventoryId) ? inventoryId : 0,
        stockQuantity: num(inv.stockQuantity, 0),
        reservedStock: num(inv.reservedStock, 0),
      })
    }
  }
  return out
}

export function toUpdatePayload(np: NormalizedProduct): ProductUpdateBody | null {
  if (!np.inventoryId) {
    return null
  }
  return {
    name: np.name,
    description: np.description,
    price: np.price,
    imageUrl: np.imageUrl,
    available: np.available,
    unit: np.unit || 'kg',
    categoryDto: null,
    inventoryDto: {
      id: np.inventoryId,
      productDto: null,
      stockQuantity: np.stockQuantity,
      reservedStock: np.reservedStock,
    },
  }
}
