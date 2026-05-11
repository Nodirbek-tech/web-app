import axios, { type AxiosResponse } from 'axios'
import { tg } from './telegram'

const BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1'

export const httpClient = axios.create({
  baseURL: BASE_URL,
  timeout: 15_000,
  headers: { 'Content-Type': 'application/json' },
})

httpClient.interceptors.request.use((config) => {
  if (tg.initData) {
    config.headers['X-Telegram-Init-Data'] = tg.initData
  }
  return config
})

httpClient.interceptors.response.use(
  (response: AxiosResponse) => {
    if (response.data && typeof response.data === 'object' && 'success' in response.data) {
      return { ...response, data: response.data.data }
    }
    return response
  },
  (error) => {
    const msg =
      error.response?.data?.message ||
      error.response?.data?.error ||
      error.message ||
      'Request failed'
    return Promise.reject(new Error(Array.isArray(msg) ? msg.join(', ') : msg))
  },
)
