import { useRef } from 'react'
import { Loader2, RotateCcw, Upload } from 'lucide-react'
import { toast } from 'sonner'
import {
  SUPPORT_QR_MAX_BYTES, SUPPORT_QR_TYPES, supportQrSrc, useRemoveSupportQr, useReplaceSupportQr, useSupportQr,
} from '@/api/hooks/use-support-qr'
import { useCan } from '@/hooks/use-can'
import { getApiError } from '@/lib/get-api-error'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { SettingsPage } from '../components/settings-page'

const readAsDataUrl = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error ?? new Error('Không đọc được ảnh'))
    reader.readAsDataURL(file)
  })

/** Cài đặt → Hỗ trợ: đổi ảnh QR Zalo của trang Góp ý / Báo lỗi (chỉ người có `system-setting:update`). */
export function SettingsSupport() {
  const canEdit = useCan('system-setting:update')
  const { data, isLoading, error } = useSupportQr()
  const replace = useReplaceSupportQr()
  const remove = useRemoveSupportQr()
  const input = useRef<HTMLInputElement>(null)
  const busy = replace.isPending || remove.isPending

  const onPick = async (file: File | undefined) => {
    if (!file) return
    if (!SUPPORT_QR_TYPES.includes(file.type)) return void toast.error('Chỉ nhận ảnh PNG, JPEG hoặc WEBP')
    if (file.size > SUPPORT_QR_MAX_BYTES) return void toast.error('Ảnh vượt quá 2MB')
    try {
      await replace.mutateAsync(await readAsDataUrl(file))
      toast.success('Đã đổi ảnh QR Zalo')
    } catch (e) {
      toast.error(getApiError(e)?.message ?? 'Không lưu được ảnh')
    }
  }

  const onReset = async () => {
    try {
      await remove.mutateAsync()
      toast.success('Đã quay về ảnh mặc định')
    } catch (e) {
      toast.error(getApiError(e)?.message ?? 'Không xoá được ảnh')
    }
  }

  return (
    <SettingsPage
      page='support'
      title='Hỗ trợ'
      desc='Ảnh mã QR Zalo của kỹ thuật viên, hiện ở trang Góp ý / Báo lỗi của Danh mục tương tác.'
      readOnly={!canEdit}
    >
      <Card className='max-w-md'>
        <CardHeader>
          <CardTitle>Mã QR Zalo</CardTitle>
          <CardDescription>
            {data?.hasCustom ? 'Đang dùng ảnh do quản trị tải lên.' : 'Đang dùng ảnh mặc định.'} Ảnh mới thay ảnh cũ
            (PNG, JPEG hoặc WEBP, tối đa 2MB).
          </CardDescription>
        </CardHeader>
        <CardContent className='space-y-4'>
          {error ? (
            <p className='text-destructive text-sm'>{getApiError(error)?.message ?? 'Không tải được ảnh QR'}</p>
          ) : isLoading ? (
            <p className='text-muted-foreground text-sm'>Đang tải...</p>
          ) : (
            <img src={supportQrSrc(data)} alt='Mã QR Zalo hiện tại' className='max-h-96 w-full rounded-md border object-contain' />
          )}
          {canEdit && (
            <div className='flex flex-wrap gap-2'>
              <input
                ref={input}
                type='file'
                accept={SUPPORT_QR_TYPES.join(',')}
                className='hidden'
                aria-label='Chọn ảnh QR mới'
                onChange={(e) => {
                  void onPick(e.target.files?.[0])
                  e.target.value = ''
                }}
              />
              <Button disabled={busy} onClick={() => input.current?.click()}>
                {replace.isPending ? <Loader2 className='size-4 animate-spin' /> : <Upload className='size-4' />}
                Đổi ảnh
              </Button>
              {data?.hasCustom && (
                <Button variant='outline' disabled={busy} onClick={() => void onReset()}>
                  {remove.isPending ? <Loader2 className='size-4 animate-spin' /> : <RotateCcw className='size-4' />}
                  Dùng ảnh mặc định
                </Button>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </SettingsPage>
  )
}
