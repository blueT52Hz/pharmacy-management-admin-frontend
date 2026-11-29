import { FlaskConical, PowerOff } from 'lucide-react'
import { useDqgStatus } from '@/api/hooks/use-dqg'
import { Alert, AlertDescription } from '@/components/ui/alert'

/**
 * Banner chế độ adapter, thường trực ở đầu trang. Không có dòng này thì người
 * xem demo sẽ tưởng đã liên thông thật với hệ thống quốc gia.
 */
export function DqgModeBanner() {
  const { data } = useDqgStatus()
  if (data?.mode === 'simulated') {
    return (
      <Alert data-tour='dqg-mode-banner' className='border-yellow-500/60 bg-yellow-500/10'>
        <FlaskConical />
        <AlertDescription className='text-foreground'>
          Đang chạy môi trường mô phỏng theo đặc tả v1.1, chưa kết nối hệ thống thật.
        </AlertDescription>
      </Alert>
    )
  }
  if (data?.mode === 'disabled') {
    return (
      <Alert data-tour='dqg-mode-banner'>
        <PowerOff />
        <AlertDescription>
          Liên thông CSDL Dược Quốc gia đang tắt. Gửi, tra trạng thái và đồng bộ danh
          mục tạm thời không dùng được.
        </AlertDescription>
      </Alert>
    )
  }
  return null
}
