import { TriangleAlert } from 'lucide-react'
import { useFormContext, useWatch } from 'react-hook-form'
import { OCR_ENGINES, OCR_ENGINE_LABELS, OCR_EXTRACTION_PROVIDERS, type OcrSettings } from '@/api/contract'
import { Alert, AlertTitle } from '@/components/ui/alert'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { OcrApiKeyField } from './ocr-api-key-field'
import { OcrSectionSplitSwitch, OcrSelectField, OcrTextField } from './ocr-form-fields'
import type { OcrSettingsFormValues } from './ocr-settings-form-schema'

const ENGINE_OPTIONS = OCR_ENGINES.map((value) => ({ value, label: OCR_ENGINE_LABELS[value] }))
const PROVIDER_OPTIONS = OCR_EXTRACTION_PROVIDERS.map((value) => ({ value, label: value }))

type CardProps = { settings: OcrSettings; canEdit: boolean }

function SettingsCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card className='gap-4 py-4'>
      <CardHeader className='px-4'>
        <CardTitle className='text-sm'>{title}</CardTitle>
      </CardHeader>
      <CardContent className='space-y-4 px-4'>{children}</CardContent>
    </Card>
  )
}

function MissingKeyWarning({ message }: { message: string }) {
  return (
    <Alert variant='destructive'>
      <TriangleAlert />
      <AlertTitle className='line-clamp-none'>{message}</AlertTitle>
    </Alert>
  )
}

export function OcrRecognitionCard({ settings, canEdit }: CardProps) {
  const configured = settings.vision.apiKeyConfigured
  return (
    <SettingsCard title='Nhận dạng chữ'>
      <OcrSelectField name='engine' label='Engine' options={ENGINE_OPTIONS} disabled={!canEdit} />
      <OcrTextField
        name='vision.timeoutSeconds'
        label='Timeout Vision'
        unit='giây'
        inputMode='numeric'
        disabled={!canEdit}
      />
      <OcrApiKeyField name='vision.apiKey' label='API key Vision' configured={configured} canEdit={canEdit} />
      {!configured && <MissingKeyWarning message='Chưa có key Vision: mọi lần đọc ảnh sẽ lỗi' />}
    </SettingsCard>
  )
}

export function OcrExtractionCard({ settings, canEdit }: CardProps) {
  const { control } = useFormContext<OcrSettingsFormValues>()
  const baseUrl = useWatch({ control, name: 'extraction.baseUrl' })
  const urlChanged = baseUrl.trim() !== String(settings.extraction.baseUrl ?? '').trim()
  const configured = settings.extraction.apiKeyConfigured
  return (
    <SettingsCard title='Trích xuất trường'>
      <OcrSelectField name='extraction.provider' label='Provider' options={PROVIDER_OPTIONS} disabled={!canEdit} />
      <OcrTextField name='extraction.model' label='Model' disabled={!canEdit} />
      <OcrTextField name='extraction.baseUrl' label='URL API' inputMode='url' disabled={!canEdit} />
      <OcrTextField
        name='extraction.timeoutSeconds'
        label='Timeout'
        unit='giây'
        inputMode='numeric'
        disabled={!canEdit}
      />
      <OcrApiKeyField
        name='extraction.apiKey'
        label='API key trích xuất'
        configured={configured}
        canEdit={canEdit}
        hint={urlChanged ? 'Bạn đã đổi URL API: phải nhập lại API key.' : undefined}
      />
      {!configured && <MissingKeyWarning message='Chưa có key trích xuất: mọi lần trích xuất sẽ lỗi' />}
    </SettingsCard>
  )
}

export function OcrProcessingCards({ canEdit }: { canEdit: boolean }) {
  return (
    <>
      <SettingsCard title='Tách đoạn theo tiêu đề'>
        <OcrSectionSplitSwitch disabled={!canEdit} />
        <OcrTextField name='sectionSplit.minFound' label='Số tiêu đề tối thiểu' inputMode='numeric' disabled={!canEdit} />
      </SettingsCard>
      <SettingsCard title='Tối ưu ảnh'>
        <OcrTextField name='image.maxSide' label='Cạnh dài tối đa' unit='px' inputMode='numeric' disabled={!canEdit} />
        <OcrTextField
          name='image.quality'
          label='Chất lượng WebP'
          unit='(1-100)'
          inputMode='numeric'
          disabled={!canEdit}
        />
      </SettingsCard>
      <SettingsCard title='Phản hồi'>
        <OcrTextField
          name='feedback.minorEditThreshold'
          label='Ngưỡng sửa nhẹ'
          unit='(0-1)'
          inputMode='decimal'
          disabled={!canEdit}
        />
      </SettingsCard>
    </>
  )
}
