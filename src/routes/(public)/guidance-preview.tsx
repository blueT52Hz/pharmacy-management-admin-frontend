import { createFileRoute } from '@tanstack/react-router'
import { GuidancePreviewPage } from '@/features/guidance/preview-page'

/** Trang demo cho nhân viên: xem trang khách sẽ thấy từ bản nháp đang duyệt trong hộp thoại in. */
export const Route = createFileRoute('/(public)/guidance-preview')({
  component: GuidancePreviewPage,
})
