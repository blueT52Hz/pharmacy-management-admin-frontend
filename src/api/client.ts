import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { toFeApiError, unwrapBeEnvelope } from './adapters/be-response-adapter'

declare module 'axios' {
  interface AxiosRequestConfig {
    /** Request không được kích hoạt refresh khi gặp 401 (chính request refresh). */
    _skipAuthRefresh?: boolean
  }
}

export const BASE_URL = import.meta.env.VITE_API_URL ?? '/api'

export const api = axios.create({
  baseURL: BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  // Refresh token nằm trong cookie httpOnly do BE đặt — phải cho trình duyệt gửi kèm.
  withCredentials: true,
})

/**
 * Access token CHỈ nằm trong bộ nhớ. Refresh token do BE giữ trong cookie httpOnly,
 * JS không đọc được — reload trang thì gọi `refreshAccessToken()` để lấy lại access token.
 */
let accessToken = ''

export function setAccessToken(token: string) {
  accessToken = token
}

export function clearAccessToken() {
  accessToken = ''
}

export const hasAccessToken = () => accessToken !== ''

/** Cho request không đi qua axios (stream SSE bằng fetch) tự gắn Bearer. */
export const getAccessToken = () => accessToken

/**
 * Nhiều request cùng gặp 401 chỉ được gọi refresh MỘT lần — BE throttle 30 lần/phút
 * và refresh lặp sẽ dính 429. Các request còn lại chờ chung promise này.
 */
let refreshing: Promise<string> | null = null

export function refreshAccessToken(): Promise<string> {
  refreshing ??= api
    .post<{ accessToken: string }>('/auth/refresh', null, { _skipAuthRefresh: true })
    .then(({ data }) => {
      setAccessToken(data.accessToken)
      return data.accessToken
    })
    .catch((e) => {
      clearAccessToken()
      throw e
    })
    .finally(() => {
      refreshing = null
    })
  return refreshing
}

api.interceptors.request.use((config) => {
  if (accessToken && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${accessToken}`
  }
  return config
})

/** Cờ đánh dấu request đã thử refresh — chặn lặp vô hạn. */
type Retriable = InternalAxiosRequestConfig & { _retried?: boolean }

api.interceptors.response.use(
  (res) => {
    // BE bọc `{ data, errorCode, traceId }`; mock thì không — hàm tự nhận diện.
    res.data = unwrapBeEnvelope(res.data)
    return res
  },
  async (error: AxiosError) => {
    // Lỗi BE `{ message, errorCode: số }` → `{ code: chuỗi, message }` để getApiError() đọc được.
    if (error.response) error.response.data = toFeApiError(error.response.data)

    const config = error.config as Retriable | undefined
    const shouldRefresh =
      error.response?.status === 401 &&
      config &&
      !config._retried &&
      !config._skipAuthRefresh &&
      // Sai mật khẩu xác nhận / sai thông tin đăng nhập là 401 nghiệp vụ, không phải token hết hạn.
      !['INVALID_PASSWORD', 'INVALID_CREDENTIALS'].includes(
        (error.response?.data as { code?: string } | undefined)?.code ?? ''
      ) &&
      accessToken

    if (!shouldRefresh) throw error

    config._retried = true
    try {
      const token = await refreshAccessToken()
      // config còn giữ Bearer token cũ; interceptor không ghi đè nên phải gán token mới.
      config.headers.Authorization = `Bearer ${token}`
      return api.request(config)
    } catch {
      throw error
    }
  }
)
