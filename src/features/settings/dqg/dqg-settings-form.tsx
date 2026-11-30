import { useEffect, useMemo } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm, useFormContext } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { dqgFieldRules, type DqgSettings, type UpdateDqgSettingsInput } from '@/api/contract'
import { useUpdateDqgSettings } from '@/api/hooks/use-dqg-settings'
import { useCan } from '@/hooks/use-can'
import { getApiError } from '@/lib/get-api-error'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'

const WHOLE_TEXT = /^-?\d+$/
const DECIMAL_TEXT = /^-?(\d+([.,]\d*)?|[.,]\d+)$/

/** Ô số giữ chuỗi trong lúc gõ, đổi sang số khi kiểm; chuỗi sai dạng thành `NaN` để luật của trường báo lỗi. */
const numeric = (rule: z.ZodNumber, pattern: RegExp) =>
  z
    .string()
    .transform((v) => (pattern.test(v.trim()) ? Number(v.trim().replace(',', '.')) : Number.NaN))
    .pipe(rule)

const formSchema = z.object({
  sourceUrl: dqgFieldRules.sourceUrl,
  syncConcurrency: numeric(dqgFieldRules.syncConcurrency, WHOLE_TEXT),
  syncRps: numeric(dqgFieldRules.syncRps, DECIMAL_TEXT),
  syncHistoryRetentionDays: numeric(dqgFieldRules.syncHistoryRetentionDays, WHOLE_TEXT),
})
type FormValues = { sourceUrl: string; syncConcurrency: string; syncRps: string; syncHistoryRetentionDays: string }
type FormOutput = z.output<typeof formSchema>

const toFormValues = (s: DqgSettings): FormValues => ({
  sourceUrl: String(s.sourceUrl ?? ''),
  syncConcurrency: String(s.syncConcurrency ?? ''),
  syncRps: String(s.syncRps ?? ''),
  syncHistoryRetentionDays: String(s.syncHistoryRetentionDays ?? 30),
})

function buildPatch(loaded: DqgSettings, values: FormOutput): UpdateDqgSettingsInput {
  const patch: UpdateDqgSettingsInput = {}
  if (values.sourceUrl !== loaded.sourceUrl) patch.sourceUrl = values.sourceUrl
  if (values.syncConcurrency !== loaded.syncConcurrency) patch.syncConcurrency = values.syncConcurrency
  if (values.syncRps !== loaded.syncRps) patch.syncRps = values.syncRps
  if (values.syncHistoryRetentionDays !== loaded.syncHistoryRetentionDays) {
    patch.syncHistoryRetentionDays = values.syncHistoryRetentionDays
  }
  return patch
}

function TextField({ name, label, hint, unit, inputMode, disabled }: {
  name: keyof FormValues
  label: string
  hint: string
  unit?: string
  inputMode?: 'numeric' | 'decimal' | 'url'
  disabled: boolean
}) {
  const { control } = useFormContext<FormValues>()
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
          <p className='text-xs text-muted-foreground'>{hint}</p>
          <FormMessage />
        </FormItem>
      )}
    />
  )
}

function Fields({ settings, canEdit }: { settings: DqgSettings; canEdit: boolean }) {
  const configured = settings.secretKeyConfigured
  return (
    <>
      <Card className='gap-4 py-4'>
        <CardHeader className='px-4'>
          <CardTitle className='text-sm'>Khoá mã hoá tài khoản</CardTitle>
        </CardHeader>
        <CardContent className='space-y-2 px-4'>
          <div className='flex items-center justify-between gap-2'>
            <span className='text-sm font-medium'>Khoá mã hoá tài khoản (DQG_SECRET_KEY)</span>
            <Badge variant={configured ? 'secondary' : 'outline'}>{configured ? 'Đã cấu hình' : 'Chưa cấu hình'}</Badge>
          </div>
          <p className='text-xs text-muted-foreground'>
            Đặt trong biến môi trường server, không sửa được ở đây. Đổi khoá phải nhập lại mật khẩu mọi tài khoản.
          </p>
        </CardContent>
      </Card>
      <Card className='gap-4 py-4'>
        <CardHeader className='px-4'>
          <CardTitle className='text-sm'>Kết nối và đồng bộ</CardTitle>
        </CardHeader>
        <CardContent className='space-y-4 px-4'>
          <TextField
            name='sourceUrl'
            label='URL API CSDL Dược'
            hint='Sandbox: https://api-sandbox.csdlduoc.com.vn/v2. Môi trường thật: dùng URL do CSDL Dược cấp (gồm /v2).'
            inputMode='url'
            disabled={!canEdit}
          />
          <TextField
            name='syncConcurrency'
            label='Số trang tải song song'
            hint='Tăng quá cao có thể bị CSDL Dược chặn (lỗi 429) và chiếm nhiều kết nối; nên giữ 3.'
            unit='(1-10)'
            inputMode='numeric'
            disabled={!canEdit}
          />
          <TextField
            name='syncRps'
            label='Số request mỗi giây tối đa'
            hint='CSDL Dược không công bố ngưỡng; vượt ngưỡng sẽ bị từ chối tạm thời (429). Nên giữ 5.'
            unit='(1-50)'
            inputMode='decimal'
            disabled={!canEdit}
          />
          <div className='space-y-1'>
            <div className='flex items-center justify-between gap-2'>
              <span className='text-sm font-medium'>Lịch tự động đồng bộ thuốc</span>
              <Switch checked={settings.syncCronEnabled} disabled aria-label='Lịch tự động đồng bộ thuốc' />
            </div>
            <p className='text-xs text-muted-foreground'>
              Tạm khoá, chưa cho bật trên web. Khi bật: đồng bộ thay đổi gần đây 01:00 hằng ngày, đồng bộ đầy đủ 02:00 Chủ nhật.
            </p>
          </div>
        </CardContent>
      </Card>
      <Card className='gap-4 py-4'>
        <CardHeader className='px-4'>
          <CardTitle className='text-sm'>Đồng bộ danh sách thuốc</CardTitle>
        </CardHeader>
        <CardContent className='space-y-4 px-4'>
          <TextField
            name='syncHistoryRetentionDays'
            label='Giữ danh sách chi tiết của mỗi đợt (ngày)'
            hint='Quá hạn sẽ tự xoá danh sách thuốc/đơn vị của đợt; dòng lịch sử, con số và xung đột vẫn giữ.'
            unit='(7-365)'
            inputMode='numeric'
            disabled={!canEdit}
          />
        </CardContent>
      </Card>
    </>
  )
}

export function DqgSettingsForm({ settings }: { settings: DqgSettings }) {
  const canEdit = useCan('system-setting:update')
  const update = useUpdateDqgSettings()
  const values = useMemo(() => toFormValues(settings), [settings])
  const form = useForm<FormValues, unknown, FormOutput>({
    resolver: zodResolver(formSchema),
    defaultValues: values,
    mode: 'onChange',
  })
  // Tự so với giá trị đang lưu thay vì `formState.isDirty`: dùng `values` + `keepDirtyValues` làm isDirty không bật
  // nên nút "Hủy thay đổi"/"Lưu" bị khoá dù đã sửa.
  const watched = form.watch()
  const isDirty =
    watched.sourceUrl !== values.sourceUrl ||
    watched.syncConcurrency !== values.syncConcurrency ||
    watched.syncRps !== values.syncRps ||
    watched.syncHistoryRetentionDays !== values.syncHistoryRetentionDays

  // Dữ liệu tải lại (sau khi lưu / refetch) mà người dùng chưa sửa gì → đồng bộ form theo giá trị mới.
  const { reset } = form
  useEffect(() => {
    reset(values)
  }, [reset, values])

  // Giá trị đang lưu mà sai luật (sửa bằng SQL) hiện lỗi ngay ở đúng ô.
  const { trigger } = form
  useEffect(() => {
    void trigger()
  }, [trigger, values])

  const discardChanges = () => {
    form.reset(values, { keepDefaultValues: false })
    void trigger()
  }

  const onSubmit = (output: FormOutput) => {
    const patch = buildPatch(settings, output)
    if (!Object.keys(patch).length) {
      discardChanges()
      toast.info('Không có gì thay đổi')
      return
    }
    update.mutate(patch, {
      onSuccess: (saved) => {
        form.reset(toFormValues(saved))
        toast.success('Đã lưu cấu hình liên thông CSDL Dược')
      },
      onError: (error) => toast.error(getApiError(error)?.message ?? 'Lưu thất bại'),
    })
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className='space-y-4'>
        <Fields settings={settings} canEdit={canEdit} />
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
