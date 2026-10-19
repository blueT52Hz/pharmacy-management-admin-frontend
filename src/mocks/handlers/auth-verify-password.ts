import { http, HttpResponse } from 'msw'
import { verifyPasswordSchema, type ApiError } from '@/api/contract'
import { passwordOf } from '@/mocks/lib/session'
import { requireAuth } from './auth'

const err = (status: number, code: string, message: string, details?: unknown) =>
  HttpResponse.json({ code, message, details } satisfies ApiError, { status })

/**
 * BE chưa có endpoint này nên nó KHÔNG thuộc domain `auth`: bật auth thật vẫn giữ mock
 * (domain `interactions`, dùng khi ghi đè cảnh báo tương tác ở quầy).
 *
 * Nhập lại mật khẩu để gắn trách nhiệm vào MỘT người cụ thể (ghi đè cảnh báo
 * major): session đang mở không chứng minh được ai đang đứng ở quầy.
 * Chỉ so mật khẩu của CHÍNH user đang đăng nhập, không nhận username từ body.
 */
export const verifyPasswordHandlers = [
  http.post('/api/auth/verify-password', async ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth

    const parsed = verifyPasswordSchema.safeParse(await request.json())
    if (!parsed.success) {
      return err(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', parsed.error.issues)
    }
    if (parsed.data.password !== passwordOf(auth.user.id)) {
      return err(401, 'INVALID_PASSWORD', 'Mật khẩu không đúng')
    }
    return HttpResponse.json({ ok: true })
  }),
]
