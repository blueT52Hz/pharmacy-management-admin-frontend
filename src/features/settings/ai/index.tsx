import { useAiSettings } from '@/api/hooks/use-ai-settings'
import { useCan } from '@/hooks/use-can'
import { getApiError } from '@/lib/get-api-error'
import { Button } from '@/components/ui/button'
import { SettingsEditButton } from '../components/settings-edit-actions'
import { SettingsPage } from '../components/settings-page'
import { OcrMockWarning } from '../ocr/ocr-mock-warning'
import { AI_PAGE } from './ai-page-meta'
import { AiSettingsForm } from './ai-settings-form'
import { AssistantMockAnswersRow } from './assistant-mock-answers-row'
import { RagCorpusRow } from './rag-corpus-row'

/** Thiết lập → AI: cấu hình LLM tóm tắt sức khỏe khách hàng (lưu ở backend, backend đọc lại trước mỗi lần tóm tắt). */
export function SettingsAi() {
  const { data, error, refetch } = useAiSettings()
  const canEdit = useCan('system-setting:update')

  if (data) return <AiSettingsForm settings={data} />

  return (
    <SettingsPage {...AI_PAGE} actions={canEdit ? <SettingsEditButton disabled /> : undefined}>
      <OcrMockWarning />
      {error ? (
        <div className='space-y-2'>
          <p className='text-sm text-destructive'>{getApiError(error)?.message ?? 'Không tải được cấu hình AI'}</p>
          <Button variant='outline' size='sm' onClick={() => void refetch()}>
            Thử lại
          </Button>
        </div>
      ) : (
        <p className='text-sm text-muted-foreground'>Đang tải...</p>
      )}
      <AssistantMockAnswersRow />
      <RagCorpusRow />
    </SettingsPage>
  )
}
