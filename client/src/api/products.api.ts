import { httpClient } from '@/lib/http-client'
import type { Product } from '@/types'

export const productsApi = {
  getAll: async (): Promise<Product[]> => {
    const res = await httpClient.get<Product[]>('/products')
    return res.data
  },

  getById: async (id: string): Promise<Product> => {
    const res = await httpClient.get<Product>(`/products/${id}`)
    return res.data
  },
}
