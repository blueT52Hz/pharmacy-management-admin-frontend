import { useFormContext } from 'react-hook-form'
import { FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import type { OcrSettingsFormValues } from './ocr-settings-form-schema'

type TextFieldName =
  | 'vision.timeoutSeconds'
  | 'vision.pricePer1000Usd'
  | 'vision.freeImagesPerMonth'
  | 'visionQuota.usedImages'
  | 'extraction.model'
  | 'extraction.baseUrl'
  | 'extraction.timeoutSeconds'
  | 'extraction.maxTokens'
  | 'sectionSplit.minFound'
  | 'image.maxSide'
  | 'image.quality'
  | 'upload.maxImages'
  | 'upload.maxImageMb'
  | 'upload.maxDocumentMb'
  | 'upload.maxPdfPages'
  | 'upload.maxImportLeaflets'
  | 'upload.maxImportMb'
  | 'feedback.minorEditThreshold'

export function OcrTextField({ name, label, unit, hint, inputMode, disabled }: {
  name: TextFieldName
  label: string
  unit?: string
  hint?: string
  inputMode?: 'numeric' | 'decimal' | 'url'
  disabled: boolean
}) {
  const { control } = useFormContext<OcrSettingsFormValues>()
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <div className='flex items-center gap-2'>
            <FormControl>
              <Input {...field} inputMode={inputMode} disabled={disabled} />
            </FormControl>
            {unit && <span className='shrink-0 text-sm text-muted-foreground'>{unit}</span>}
          </div>
          {hint && <FormDescription>{hint}</FormDescription>}
          <FormMessage />
        </FormItem>
      )}
    />
  )
}

export function OcrSelectField({ name, label, options, disabled }: {
  name: 'engine' | 'extraction.provider'
  label: string
  options: readonly { value: string; label: string }[]
  disabled: boolean
}) {
  const { control } = useFormContext<OcrSettingsFormValues>()
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <Select value={field.value} onValueChange={field.onChange} disabled={disabled}>
            <FormControl>
              <SelectTrigger className='w-full'>
                <SelectValue placeholder='Chọn' />
              </SelectTrigger>
            </FormControl>
            <SelectContent>
              {options.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FormMessage />
        </FormItem>
      )}
    />
  )
}

export function OcrSectionSplitSwitch({ disabled }: { disabled: boolean }) {
  const { control } = useFormContext<OcrSettingsFormValues>()
  return (
    <FormField
      control={control}
      name='sectionSplit.enabled'
      render={({ field }) => (
        <FormItem>
          <div className='flex items-center justify-between gap-4'>
            <FormLabel>Bật tách đoạn theo tiêu đề</FormLabel>
            <FormControl>
              <Switch checked={field.value === true} onCheckedChange={field.onChange} disabled={disabled} />
            </FormControl>
          </div>
          <FormMessage />
        </FormItem>
      )}
    />
  )
}
