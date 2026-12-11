import { z } from 'zod'
import { createFileRoute } from '@tanstack/react-router'
import { drugSourceFilterSchema, leafletLevelSchema, nationalSearchFieldSchema } from '@/api/contract'
import { requirePermission } from '@/lib/require-permission'
import { NationalDrugs } from '@/features/national-drugs'

// Danh sách thuốc: thuốc CSDL Dược quốc gia (chỉ đọc) và thuốc tự thêm (thêm / sửa / xoá).
export const Route = createFileRoute('/_authenticated/drug-catalog/')({
  beforeLoad: requirePermission('product:read'),
  component: NationalDrugs,
  validateSearch: z.object({
    page: z.number().int().positive().optional(),
    pageSize: z.number().int().positive().optional(),
    filter: z.string().optional(),
    searchField: nationalSearchFieldSchema.optional(),
    source: drugSourceFilterSchema.optional(),
    /** Xếp thuốc đã có HDSD lên đầu: mặc định BẬT nên URL chỉ ghi `false` khi người dùng tắt. */
    leafletPriority: z.literal(false).optional(),
    /** Lọc theo cấp độ HDSD; trống = tất cả. */
    leafletLevel: leafletLevelSchema.optional(),
    /** Bản nháp tờ HDSD cần mở form thuốc (màn đối chiếu chuyển về). */
    leafletForm: z.string().optional(),
    /** Mở sẵn dialog danh sách bản nháp HDSD (nút quay lại ở màn đối chiếu). */
    leafletDrafts: z.boolean().optional(),
  }),
})
