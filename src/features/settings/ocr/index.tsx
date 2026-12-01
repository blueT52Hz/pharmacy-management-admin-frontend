import { useOcrSettings } from '@/api/hooks/use-ocr-settings'
import { useCan } from '@/hooks/use-can'
import { getApiError } from '@/lib/get-api-error'
import { Button } from '@/components/ui/button'
import { SettingsEditButton } from '../components/settings-edit-actions'
import { SettingsPage } from '../components/settings-page'
import { OcrMockWarning } from './ocr-mock-warning'
import { OCR_PAGE } from './ocr-page-meta'
import { OcrSettingsForm } from './ocr-settings-form'

/** Thiết lập → OCR: cấu hình dịch vụ đọc tờ hướng dẫn sử dụng (lưu ở backend, dịch vụ OCR đọc trước mỗi job). */
export function SettingsOcr() {
  const { data, error, refetch } = useOcrSettings()
  const canEdit = useCan('system-setting:update')

  if (data) return <OcrSettingsForm settings={data} />

  return (
    <SettingsPage {...OCR_PAGE} actions={canEdit ? <SettingsEditButton disabled /> : undefined}>
      <OcrMockWarning />
      {error ? (
        <div className='space-y-2'>
          <p className='text-sm text-destructive'>{getApiError(error)?.message ?? 'Không tải được cấu hình OCR'}</p>
          <Button variant='outline' size='sm' onClick={() => void refetch()}>
            Thử lại
          </Button>
        </div>
      ) : (
        <p className='text-sm text-muted-foreground'>Đang tải...</p>
      )}
    </SettingsPage>
  )
}
