import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { toFeApiError, unwrapBeEnvelope } from './adapters/be-response-adapter'
import { hasSessionRevokeReason, reportSessionRevoked, resetSessionEnded } from './session-revoked'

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
  // Có token mới = phiên mới đang sống: lần bị thu hồi sau lại được báo lý do.
  resetSessionEnded()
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

/** Số lần thử lại refresh khi lỗi tạm thời (429 / mất mạng / 5xx) trước khi bỏ cuộc. */
const REFRESH_RETRIES = 3
const MAX_RETRY_DELAY_MS = 10_000

/**
 * F7 (20/11): lỗi TẠM THỜI của refresh — bị giới hạn tần suất (429, BE B1 đếm theo IP nên cả nhà thuốc chung hạn
 * mức), mất mạng, máy chủ lỗi. Những lỗi này KHÔNG có nghĩa phiên đã hết → không được đăng xuất người dùng.
 */
export function isTransientAuthError(e: unknown): boolean {
  if (!axios.isAxiosError(e)) return false
  const status = e.response?.status
  return status === undefined || status === 429 || status >= 500
}

/** Chờ trước lần thử lại: theo `Retry-After` của BE (giây) nếu có, không thì 1s, 2s, 4s… (tối đa 10s). */
export function refreshRetryDelay(e: unknown, attempt: number): number {
  const header = axios.isAxiosError(e) ? Number(e.response?.headers?.['retry-after']) : NaN
  const ms = Number.isFinite(header) && header > 0 ? header * 1000 : 1000 * 2 ** attempt
  return Math.min(ms, MAX_RETRY_DELAY_MS)
}

const sleep = (ms: number) => new Promise((ok) => setTimeout(ok, ms))

async function doRefresh(): Promise<string> {
  for (let attempt = 0; ; attempt++) {
    try {
      const { data } = await api.post<{ accessToken: string }>('/auth/refresh', null, { _skipAuthRefresh: true })
      setAccessToken(data.accessToken)
      return data.accessToken
    } catch (e) {
      if (isTransientAuthError(e) && attempt < REFRESH_RETRIES) {
        await sleep(refreshRetryDelay(e, attempt))
        continue
      }
      // Chỉ bỏ token khi BE từ chối refresh token (hết hạn / bị thu hồi); lỗi tạm thời giữ nguyên để lần sau thử lại.
      if (!isTransientAuthError(e)) clearAccessToken()
      throw e
    }
  }
}

export function refreshAccessToken(): Promise<string> {
  refreshing ??= doRefresh().finally(() => {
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

    if (!shouldRefresh) {
      // Đa phiên: 401 SESSION_REVOKED (kể cả của chính request refresh) → báo lý do MỘT lần cho cả đợt.
      reportSessionRevoked(error)
      throw error
    }

    config._retried = true
    try {
      const token = await refreshAccessToken()
      // config còn giữ Bearer token cũ; interceptor không ghi đè nên phải gán token mới.
      config.headers.Authorization = `Bearer ${token}`
      return api.request(config)
    } catch (refreshError) {
      // F7: refresh lỗi tạm thời (429 / mạng / 5xx) → ném lỗi ĐÓ (không phải 401) để nơi xử lý 401 không đăng xuất;
      // màn chỉ báo lỗi tải, lần gọi sau thử refresh lại.
      if (isTransientAuthError(refreshError)) throw refreshError
      // Lỗi refresh SESSION_REVOKED đã báo ở lượt interceptor của chính nó. Refresh trả mã khác (1300/1301 — BE đã
      // xoá cookie sau lần từ chối trước) thì chỉ báo khi request gốc là 1303 CÓ lý do (thiết bị bị đá). Request gốc
      // 1301 (phiên hết hạn tự nhiên) hay 1303 không lý do → kết thúc như hết hạn thường, không báo "bị đăng xuất".
      if (hasSessionRevokeReason(error)) reportSessionRevoked(error)
      throw error
    }
  }
)
