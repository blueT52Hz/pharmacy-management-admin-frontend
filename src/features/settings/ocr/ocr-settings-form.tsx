import { useEffect, useMemo } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import type { OcrSettings } from '@/api/contract'
import { useUpdateOcrSettings } from '@/api/hooks/use-ocr-settings'
import { useCan } from '@/hooks/use-can'
import { getApiError } from '@/lib/get-api-error'
import { Form } from '@/components/ui/form'
import { SettingsEditActions } from '../components/settings-edit-actions'
import { SettingsPage } from '../components/settings-page'
import { SettingsRows } from '../components/settings-row'
import { useSettingsEdit } from '../components/use-settings-edit'
import { buildOcrSettingsPatch } from './build-ocr-settings-patch'
import { OcrMockWarning } from './ocr-mock-warning'
import { OCR_PAGE } from './ocr-page-meta'
import { OcrExtractionCard, OcrProcessingCards, OcrRecognitionCard, OcrVisionQuotaCard } from './ocr-settings-cards'
import {
  ocrSettingsFormSchema,
  toOcrFormValues,
  type OcrSettingsFormOutput,
  type OcrSettingsFormValues,
} from './ocr-settings-form-schema'

const FORM_ID = 'settings-ocr-form'

export function OcrSettingsForm({ settings }: { settings: OcrSettings }) {
  const canEdit = useCan('system-setting:update')
  const update = useUpdateOcrSettings()
  const values = useMemo(() => toOcrFormValues(settings), [settings])
  const schema = useMemo(() => ocrSettingsFormSchema(String(settings.extraction.baseUrl ?? '')), [settings])
  const form = useForm<OcrSettingsFormValues, unknown, OcrSettingsFormOutput>({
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

  const onSubmit = (output: OcrSettingsFormOutput) => {
    if (!edit.editing) return
    const patch = buildOcrSettingsPatch(settings, output)
    if (!Object.keys(patch).length) {
      edit.finishEdit()
      toast.info('Không có gì thay đổi')
      return
    }
    update.mutate(patch, {
      onSuccess: (saved) => {
        // Xoá luôn nội dung hai ô key vừa nhập.
        edit.finishEdit(toOcrFormValues(saved))
        toast.success('Đã lưu cấu hình OCR')
      },
      onError: (error) => toast.error(getApiError(error)?.message ?? 'Lưu thất bại'),
    })
  }

  return (
    <SettingsPage
      {...OCR_PAGE}
      readOnly={!canEdit}
      actions={canEdit ? <SettingsEditActions edit={edit} formId={FORM_ID} isSaving={update.isPending} /> : undefined}
    >
      <OcrMockWarning />
      <Form {...form}>
        <form id={FORM_ID} onSubmit={form.handleSubmit(onSubmit)}>
          <SettingsRows>
            <OcrRecognitionCard settings={settings} editing={edit.editing} />
            <OcrVisionQuotaCard settings={settings} editing={edit.editing} />
            <OcrExtractionCard settings={settings} editing={edit.editing} />
            <OcrProcessingCards editing={edit.editing} />
          </SettingsRows>
        </form>
      </Form>
    </SettingsPage>
  )
}
