import { useEffect, useMemo } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import type { OcrSettings } from '@/api/contract'
import { useUpdateOcrSettings } from '@/api/hooks/use-ocr-settings'
import { useCan } from '@/hooks/use-can'
import { getApiError } from '@/lib/get-api-error'
import { Button } from '@/components/ui/button'
import { Form } from '@/components/ui/form'
import { buildOcrSettingsPatch } from './build-ocr-settings-patch'
import { OcrExtractionCard, OcrProcessingCards, OcrRecognitionCard } from './ocr-settings-cards'
import {
  ocrSettingsFormSchema,
  toOcrFormValues,
  type OcrSettingsFormOutput,
  type OcrSettingsFormValues,
} from './ocr-settings-form-schema'

export function OcrSettingsForm({ settings }: { settings: OcrSettings }) {
  const canEdit = useCan('system-setting:update')
  const update = useUpdateOcrSettings()
  const values = useMemo(() => toOcrFormValues(settings), [settings])
  const schema = useMemo(() => ocrSettingsFormSchema(String(settings.extraction.baseUrl ?? '')), [settings])
  const form = useForm<OcrSettingsFormValues, unknown, OcrSettingsFormOutput>({
    resolver: zodResolver(schema),
    defaultValues: values,
    values,
    // Tải lại từ máy chủ không ghi đè ô người dùng đang sửa.
    resetOptions: { keepDirtyValues: true },
    // Sửa xong ô nào thì dòng lỗi của ô đó mất ngay, không đợi tới lúc bấm Lưu.
    mode: 'onChange',
  })
  const { isDirty } = form.formState

  // Giá trị đang lưu mà sai luật (sửa bằng SQL) hiện lỗi ngay ở đúng ô. Kiểm lại mỗi khi dữ liệu tải lại, vì
  // reset của form xoá hết lỗi.
  const { trigger } = form
  useEffect(() => {
    void trigger()
  }, [trigger, values])

  const discardChanges = () => {
    form.reset(values)
    void trigger()
  }

  const onSubmit = (output: OcrSettingsFormOutput) => {
    const patch = buildOcrSettingsPatch(settings, output)
    if (!Object.keys(patch).length) {
      discardChanges()
      toast.info('Không có gì thay đổi')
      return
    }
    update.mutate(patch, {
      onSuccess: (saved) => {
        // Xoá luôn nội dung hai ô key vừa nhập.
        form.reset(toOcrFormValues(saved))
        toast.success('Đã lưu cấu hình OCR')
      },
      onError: (error) => toast.error(getApiError(error)?.message ?? 'Lưu thất bại'),
    })
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className='space-y-4'>
        <OcrRecognitionCard settings={settings} canEdit={canEdit} />
        <OcrExtractionCard settings={settings} canEdit={canEdit} />
        <OcrProcessingCards canEdit={canEdit} />
        {canEdit ? (
          <div className='flex justify-end gap-2'>
            <Button type='button' variant='outline' disabled={!isDirty || update.isPending} onClick={discardChanges}>
              Hủy thay đổi
            </Button>
            <Button type='submit' disabled={!isDirty || update.isPending}>
              Lưu
            </Button>
          </div>
        ) : (
          <p className='text-xs text-muted-foreground'>Bạn chỉ xem được thiết lập này.</p>
        )}
      </form>
    </Form>
  )
}
