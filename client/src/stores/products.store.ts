import { create } from 'zustand'
import { productsApi } from '@/api/products.api'
import type { Product, ProductType } from '@/types'

interface ProductsStore {
  products: Product[]
  loading: boolean
  error: string | null
  fetchProducts: () => Promise<void>
  getById: (id: string) => Product | undefined
  getByType: (type: ProductType) => Product[]
}

export const useProductsStore = create<ProductsStore>((set, get) => ({
  products: [],
  loading: false,
  error: null,

  fetchProducts: async () => {
    if (get().loading) return
    set({ loading: true, error: null })
    try {
      const products = await productsApi.getAll()
      set({ products, loading: false })
    } catch (e: unknown) {
      set({ error: e instanceof Error ? e.message : 'Failed to load products', loading: false })
    }
  },

  getById: (id) => get().products.find((p) => p.id === id),

  getByType: (type) => get().products.filter((p) => p.type === type),
}))
