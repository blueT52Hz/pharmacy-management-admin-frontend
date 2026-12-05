import { useEffect, useMemo } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import type { AiSettings } from '@/api/contract'
import { useUpdateAiSettings } from '@/api/hooks/use-ai-settings'
import { useCan } from '@/hooks/use-can'
import { getApiError } from '@/lib/get-api-error'
import { Form } from '@/components/ui/form'
import { SettingsEditActions } from '../components/settings-edit-actions'
import { SettingsPage } from '../components/settings-page'
import { SettingsRows } from '../components/settings-row'
import { useSettingsEdit } from '../components/use-settings-edit'
import { OcrMockWarning } from '../ocr/ocr-mock-warning'
import { AI_PAGE } from './ai-page-meta'
import { buildAiSettingsPatch } from './build-ai-settings-patch'
import { AiSummaryCard } from './ai-summary-card'
import { AssistantMockAnswersRow } from './assistant-mock-answers-row'
import { RagCorpusRow } from './rag-corpus-row'
import {
  aiSettingsFormSchema,
  toAiFormValues,
  type AiSettingsFormOutput,
  type AiSettingsFormValues,
} from './ai-settings-form-schema'

const FORM_ID = 'settings-ai-form'

export function AiSettingsForm({ settings }: { settings: AiSettings }) {
  const canEdit = useCan('system-setting:update')
  const update = useUpdateAiSettings()
  const values = useMemo(() => toAiFormValues(settings), [settings])
  const schema = useMemo(() => aiSettingsFormSchema(String(settings.summary.baseUrl ?? '')), [settings])
  const form = useForm<AiSettingsFormValues, unknown, AiSettingsFormOutput>({
    resolver: zodResolver(schema),
    defaultValues: values,
    // Sửa xong ô nào thì dòng lỗi của ô đó mất ngay, không đợi tới lúc bấm Lưu.
    mode: 'onChange',
  })
  const edit = useSettingsEdit(form, values)

  // Giá trị đang lưu mà sai luật (sửa bằng SQL) hiện lỗi ngay ở đúng ô. Kiểm lại mỗi khi dữ liệu tải lại hoặc đổi
  // chế độ, vì reset của form xoá hết lỗi.
  const { trigger } = form
  useEffect(() => {
    void trigger()
  }, [trigger, values, edit.editing])

  const onSubmit = (output: AiSettingsFormOutput) => {
    if (!edit.editing) return
    const patch = buildAiSettingsPatch(settings, output)
    if (!Object.keys(patch).length) {
      edit.finishEdit()
      toast.info('Không có gì thay đổi')
      return
    }
    update.mutate(patch, {
      onSuccess: (saved) => {
        // Xoá luôn nội dung ô key vừa nhập.
        edit.finishEdit(toAiFormValues(saved))
        toast.success('Đã lưu cấu hình AI')
      },
      onError: (error) => toast.error(getApiError(error)?.message ?? 'Lưu thất bại'),
    })
  }

  return (
    <SettingsPage
      {...AI_PAGE}
      readOnly={!canEdit}
      actions={canEdit ? <SettingsEditActions edit={edit} formId={FORM_ID} isSaving={update.isPending} /> : undefined}
    >
      <OcrMockWarning />
      <Form {...form}>
        <form id={FORM_ID} onSubmit={form.handleSubmit(onSubmit)}>
          <SettingsRows>
            <AiSummaryCard settings={settings} editing={edit.editing} />
          </SettingsRows>
        </form>
      </Form>
      <AssistantMockAnswersRow />
      <RagCorpusRow />
    </SettingsPage>
  )
}
