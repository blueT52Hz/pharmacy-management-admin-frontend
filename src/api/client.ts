import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios'

const BASE_URL = import.meta.env.VITE_API_URL ?? '/api'

export const api = axios.create({
  baseURL: BASE_URL,
  headers: { 'Content-Type': 'application/json' },
})

let accessToken = ''
let refreshToken = ''

export function setAuthTokens(access: string, refresh: string) {
  accessToken = access
  refreshToken = refresh
}

export function clearAuthTokens() {
  accessToken = ''
  refreshToken = ''
}

api.interceptors.request.use((config) => {
  // KHÔNG ghi đè nếu caller đã tự đặt Authorization. Request refresh
  // truyền refresh token qua header; gán vô điều kiện ở đây sẽ thay nó
  // bằng access token đã hết hạn và refresh luôn thất bại.
  if (accessToken && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${accessToken}`
  }
  return config
})

/** Cờ đánh dấu request đã thử refresh — chặn lặp vô hạn. */
type Retriable = InternalAxiosRequestConfig & { _retried?: boolean }

api.interceptors.response.use(
  (res) => res,
  async (error: AxiosError) => {
    const config = error.config as Retriable | undefined

    const shouldRefresh =
      error.response?.status === 401 &&
      config &&
      !config._retried &&
      // chính request refresh thất bại thì không refresh tiếp
      !config.url?.includes('/auth/refresh') &&
      // Sai mật khẩu xác nhận là 401 nghiệp vụ, không phải token hết hạn.
      (error.response?.data as { code?: string } | undefined)?.code !== 'INVALID_PASSWORD' &&
      refreshToken

    if (!shouldRefresh) throw error

    config._retried = true
    try {
      const { data } = await api.post('/auth/refresh', null, {
        headers: { Authorization: `Bearer ${refreshToken}` },
      })
      setAuthTokens(data.accessToken, data.refreshToken)
      // config còn giữ Bearer token cũ; interceptor không ghi đè nên phải gán token mới.
      config.headers.Authorization = `Bearer ${data.accessToken}`
      return api.request(config)
    } catch {
      clearAuthTokens()
      throw error
    }
  }
)
