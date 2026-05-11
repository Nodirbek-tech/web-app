import axios, { type AxiosInstance, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios'

export const ADMIN_ACCESS_TOKEN = 'starpay_admin_token'

const BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1'

let _onUnauthorized: (() => void) | null = null

export function setAdminUnauthorizedHandler(fn: () => void) {
  _onUnauthorized = fn
}

export const adminHttpClient: AxiosInstance = axios.create({
  baseURL: BASE_URL,
  timeout: 20_000,
  headers: { 'Content-Type': 'application/json' },
})

adminHttpClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = localStorage.getItem(ADMIN_ACCESS_TOKEN)
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

adminHttpClient.interceptors.response.use(
  (response: AxiosResponse) => {
    // Unwrap { success: true, data: ... } wrapper from ResponseInterceptor
    if (
      response.data &&
      typeof response.data === 'object' &&
      'success' in response.data &&
      'data' in response.data
    ) {
      return { ...response, data: response.data.data }
    }
    return response
  },
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem(ADMIN_ACCESS_TOKEN)
      _onUnauthorized?.()
    }
    const msg =
      error.response?.data?.message ||
      error.response?.data?.error ||
      error.message ||
      'Request failed'
    return Promise.reject(new Error(Array.isArray(msg) ? msg.join(', ') : String(msg)))
  },
)
