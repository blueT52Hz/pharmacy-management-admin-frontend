import { createFileRoute } from '@tanstack/react-router'
import { InteractionCatalog } from '@/features/interaction-catalog'

// Mọi vai đã đăng nhập đều xem được (kể cả quản trị toàn hệ thống); quyền sửa ghi chú chặn ở BE và ẩn nút ở UI.
export const Route = createFileRoute('/_authenticated/interaction-catalog/')({
  component: InteractionCatalog,
})
