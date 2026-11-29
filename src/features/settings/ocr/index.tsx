import { TriangleAlert } from 'lucide-react'
import { useOcrSettings } from '@/api/hooks/use-ocr-settings'
import { isRealDomain } from '@/api/real-domains'
import { getApiError } from '@/lib/get-api-error'
import { Alert, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { ContentSection } from '../components/content-section'
import { OcrSettingsForm } from './ocr-settings-form'

/** Mock đang trả lời thay backend (cùng điều kiện với `startMocks` và danh sách handler mock). */
const usingMockData = import.meta.env.VITE_ENABLE_MOCKS !== 'false' && !isRealDomain('system-setting')

/** Thiết lập → OCR: cấu hình dịch vụ đọc tờ hướng dẫn sử dụng (lưu ở backend, dịch vụ OCR đọc trước mỗi job). */
export function SettingsOcr() {
  const { data, error, refetch } = useOcrSettings()

  return (
    <ContentSection
      title='OCR'
      desc='Cấu hình dịch vụ đọc tờ hướng dẫn sử dụng. Thay đổi áp dụng từ lần đọc tiếp theo.'
    >
      <div className='space-y-4'>
        {usingMockData && (
          <Alert variant='destructive'>
            <TriangleAlert />
            <AlertTitle className='line-clamp-none'>
              Đang dùng dữ liệu giả: lưu ở đây không đổi cấu hình thật. Không nhập API key thật.
            </AlertTitle>
          </Alert>
        )}
        {data ? (
          <OcrSettingsForm settings={data} />
        ) : error ? (
          <div className='space-y-2'>
            <p className='text-sm text-destructive'>{getApiError(error)?.message ?? 'Không tải được cấu hình OCR'}</p>
            <Button variant='outline' size='sm' onClick={() => void refetch()}>
              Thử lại
            </Button>
          </div>
        ) : (
          <p className='text-sm text-muted-foreground'>Đang tải...</p>
        )}
      </div>
    </ContentSection>
  )
}
