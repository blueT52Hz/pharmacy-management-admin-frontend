import { TriangleAlert } from 'lucide-react'
import { useFormContext, useWatch } from 'react-hook-form'
import {
  OCR_ENGINES,
  OCR_ENGINE_LABELS,
  OCR_EXTRACTION_PROVIDER_LABELS,
  OCR_EXTRACTION_PROVIDERS,
  type OcrSettings,
} from '@/api/contract'
import { Alert, AlertTitle } from '@/components/ui/alert'
import { SettingsRow } from '../components/settings-row'
import { OcrApiKeyField } from './ocr-api-key-field'
import { OcrSectionSplitSwitch, OcrSelectField, OcrTextField } from './ocr-form-fields'
import type { OcrSettingsFormValues } from './ocr-settings-form-schema'

const ENGINE_OPTIONS = OCR_ENGINES.map((value) => ({ value, label: OCR_ENGINE_LABELS[value] }))
const PROVIDER_OPTIONS = OCR_EXTRACTION_PROVIDERS.map((value) => ({
  value,
  label: OCR_EXTRACTION_PROVIDER_LABELS[value],
}))

type CardProps = { settings: OcrSettings; editing: boolean }

function MissingKeyWarning({ message }: { message: string }) {
  return (
    <Alert variant='destructive' className='col-span-full'>
      <TriangleAlert />
      <AlertTitle className='line-clamp-none'>{message}</AlertTitle>
    </Alert>
  )
}

export function OcrRecognitionCard({ settings, editing }: CardProps) {
  const configured = settings.vision.apiKeyConfigured
  return (
    <SettingsRow title='Nhận dạng chữ' desc='Engine đọc ảnh và khoá Vision.'>
      <OcrSelectField name='engine' label='Engine' options={ENGINE_OPTIONS} disabled={!editing} />
      <OcrTextField
        name='vision.timeoutSeconds'
        label='Timeout Vision'
        unit='giây'
        inputMode='numeric'
        disabled={!editing}
      />
      <OcrTextField
        name='vision.pricePer1000Usd'
        label='Đơn giá Vision'
        unit='USD / 1.000 request'
        inputMode='decimal'
        disabled={!editing}
      />
      <OcrTextField
        name='vision.freeImagesPerMonth'
        label='Request miễn phí mỗi tháng'
        unit='ảnh'
        inputMode='numeric'
        disabled={!editing}
      />
      <OcrApiKeyField name='vision.apiKey' label='API key Vision' configured={configured} editing={editing} />
      {!configured && <MissingKeyWarning message='Chưa có key Vision: mọi lần đọc ảnh sẽ lỗi' />}
    </SettingsRow>
  )
}

/**
 * Quỹ miễn phí là của cả hệ thống, trừ dần theo thứ tự. Khi bật theo dõi giữa tháng, người vận hành nhập số request
 * Vision đã dùng thực tế (xem Google Cloud Console) để không tặng thêm 1.000 request đã dùng mất.
 */
export function OcrVisionQuotaCard({ settings, editing }: CardProps) {
  const { month, freeLimit, usedImages, remainingFree } = settings.visionQuota
  return (
    <SettingsRow
      title='Quỹ Request Vision tháng này'
      desc={`Tháng ${month}: đã dùng ${usedImages}/${freeLimit} request miễn phí, còn ${remainingFree} request.`}
    >
      <OcrTextField
        name='visionQuota.usedImages'
        label='Request Vision đã dùng trong tháng'
        unit='request'
        inputMode='numeric'
        disabled={!editing}
      />
      <p className='text-muted-foreground col-span-full text-xs'>
        Nhập số request Vision đã dùng thực tế trong tháng (xem Google Cloud Console) ngay khi bật theo dõi; nhập sau
        chỉ áp dụng cho các lượt kế tiếp. Hệ thống tự cộng thêm sau mỗi lượt OCR.
      </p>
    </SettingsRow>
  )
}

export function OcrExtractionCard({ settings, editing }: CardProps) {
  const { control } = useFormContext<OcrSettingsFormValues>()
  const baseUrl = useWatch({ control, name: 'extraction.baseUrl' })
  const urlChanged = baseUrl.trim() !== String(settings.extraction.baseUrl ?? '').trim()
  const configured = settings.extraction.apiKeyConfigured
  return (
    <SettingsRow title='Trích xuất trường' desc='Mô hình tách tên thuốc, liều dùng.'>
      <OcrSelectField name='extraction.provider' label='Provider' options={PROVIDER_OPTIONS} disabled={!editing} />
      <OcrTextField name='extraction.model' label='Model' disabled={!editing} />
      <OcrTextField name='extraction.baseUrl' label='URL API' inputMode='url' disabled={!editing} />
      <OcrTextField
        name='extraction.timeoutSeconds'
        label='Timeout'
        unit='giây'
        inputMode='numeric'
        disabled={!editing}
      />
      <OcrTextField
        name='extraction.maxTokens'
        label='Số token tối đa khi trích trường'
        unit='token'
        hint='Giới hạn độ dài câu trả lời của mô hình khi trích trường. Tờ HDSD dài cần số lớn hơn.'
        inputMode='numeric'
        disabled={!editing}
      />
      <OcrApiKeyField
        name='extraction.apiKey'
        label='API key trích xuất'
        configured={configured}
        editing={editing}
        hint={urlChanged ? 'Bạn đã đổi URL API: phải nhập lại API key.' : undefined}
      />
      {!configured && <MissingKeyWarning message='Chưa có key trích xuất: mọi lần trích xuất sẽ lỗi' />}
    </SettingsRow>
  )
}

export function OcrProcessingCards({ editing }: { editing: boolean }) {
  return (
    <>
      <SettingsRow title='Tách đoạn theo tiêu đề' desc='Chia tờ hướng dẫn theo mục.'>
        <OcrSectionSplitSwitch disabled={!editing} />
        <OcrTextField name='sectionSplit.minFound' label='Số tiêu đề tối thiểu' inputMode='numeric' disabled={!editing} />
      </SettingsRow>
      <SettingsRow title='Tải tờ hướng dẫn' desc='Giới hạn áp dụng cho mỗi lần tải tờ HDSD. Dung lượng nhập danh sách HDSD tính theo file ZIP hoặc tổng các file chọn.'>
        <OcrTextField name='upload.maxImages' label='Số ảnh tối đa mỗi lần' unit='ảnh' inputMode='numeric' disabled={!editing} />
        <OcrTextField name='upload.maxImageMb' label='Dung lượng tối đa mỗi ảnh' unit='MiB' inputMode='numeric' disabled={!editing} />
        <OcrTextField name='upload.maxDocumentMb' label='Dung lượng tối đa mỗi tài liệu' unit='MiB' inputMode='numeric' disabled={!editing} />
        <OcrTextField name='upload.maxPdfPages' label='Số trang PDF tối đa' unit='trang' inputMode='numeric' disabled={!editing} />
        <OcrTextField name='upload.maxImportLeaflets' label='Số thuốc tối đa mỗi lần nhập danh sách HDSD' unit='thuốc' inputMode='numeric' disabled={!editing} />
        <OcrTextField name='upload.maxImportMb' label='Dung lượng tối đa khi nhập danh sách HDSD' unit='MiB' inputMode='numeric' disabled={!editing} />
      </SettingsRow>
      <SettingsRow title='Tối ưu ảnh' desc='Thu nhỏ trước khi đọc.'>
        <OcrTextField name='image.maxSide' label='Cạnh dài tối đa' unit='px' inputMode='numeric' disabled={!editing} />
        <OcrTextField
          name='image.quality'
          label='Chất lượng WebP'
          unit='(1-100)'
          inputMode='numeric'
          disabled={!editing}
        />
      </SettingsRow>
      <SettingsRow title='Phản hồi' desc='Phân loại mức người dùng sửa.'>
        <OcrTextField
          name='feedback.minorEditThreshold'
          label='Ngưỡng sửa nhẹ'
          unit='(0-1)'
          inputMode='decimal'
          disabled={!editing}
        />
      </SettingsRow>
    </>
  )
}
