import { TriangleAlert } from 'lucide-react'
import { Alert, AlertTitle } from '@/components/ui/alert'
import { isUsingMock } from '../components/settings-storage-status'

/** Cảnh báo riêng cho OCR khi mock trả lời thay backend: màn này nhận API key. */
export function OcrMockWarning() {
  if (!isUsingMock('system-setting')) return null
  return (
    <Alert variant='destructive'>
      <TriangleAlert />
      <AlertTitle className='line-clamp-none'>
        Đang dùng dữ liệu giả: lưu ở đây không đổi cấu hình thật. Không nhập API key thật.
      </AlertTitle>
    </Alert>
  )
}
