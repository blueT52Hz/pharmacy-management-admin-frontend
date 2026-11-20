import { z } from 'zod'
import { userStatusSchema } from '@/api/contract'

const str = z.string().optional().catch(undefined)

/** Bộ lọc bảng Người dùng trên URL — q là từ khoá tìm (query `search` của GET /user). */
export const usersSearchSchema = z.object({
  q: str,
  roleCode: str,
  status: userStatusSchema.optional().catch(undefined),
  page: z.number().int().positive().optional().catch(undefined),
  pageSize: z.number().int().positive().max(100).optional().catch(undefined),
  /** Tab "Đã xoá" (cần user:delete). */
  view: z.enum(['deleted']).optional().catch(undefined),
})
export type UsersSearch = z.infer<typeof usersSearchSchema>
