import { Copy } from 'lucide-react'
import { toast } from 'sonner'
import type { PaymentProvider } from '@/api/contract'
import { BASE_URL } from '@/api/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

const HINTS: Record<Exclude<PaymentProvider, 'MANUAL'>, string> = {
  SEPAY: 'SePay: tạo webhook với URL dưới đây, kiểu chứng thực "API Key", dán cùng một khoá vào cả hai bên.',
  PAY2S: 'Pay2S: tạo Hook với URL dưới đây rồi dán Secret Key của Hook vào ô khoá.',
}

/** URL đầy đủ để dán vào trang nhà cung cấp: API nằm cùng máy chủ web thì đi qua `/api`. */
function webhookUrl(path: string): string {
  const base = /^https?:\/\//.test(BASE_URL) ? BASE_URL : `${window.location.origin}/api`
  return `${base.replace(/\/$/, '')}${path}`
}

export function PaymentWebhookFields({ provider, secret, onSecretChange, hasSecret, webhookPath }: {
  provider: Exclude<PaymentProvider, 'MANUAL'>
  secret: string
  onSecretChange: (v: string) => void
  hasSecret: boolean
  /** Chưa lưu tài khoản thì chưa có URL. */
  webhookPath?: string
}) {
  const url = webhookPath ? webhookUrl(webhookPath) : null
  const copy = async () => {
    if (!url) return
    try {
      await navigator.clipboard.writeText(url)
      toast.success('Đã sao chép URL webhook')
    } catch {
      toast.error('Không sao chép được, hãy chọn và chép tay')
    }
  }

  return (
    <div className='space-y-3 rounded-md border p-3'>
      <div className='space-y-1.5'>
        <Label htmlFor='pa-secret'>Khoá webhook {hasSecret ? '(đã cấu hình)' : '*'}</Label>
        <Input id='pa-secret' type='password' autoComplete='new-password' value={secret} maxLength={255}
          placeholder={hasSecret ? 'Để trống để giữ khoá đang dùng' : 'Tối thiểu 8 ký tự'}
          onChange={(e) => onSecretChange(e.target.value)} />
      </div>
      <div className='space-y-1.5'>
        <Label htmlFor='pa-url'>URL webhook</Label>
        {url ? (
          <div className='flex gap-2'>
            <Input id='pa-url' readOnly value={url} onFocus={(e) => e.target.select()} />
            <Button type='button' variant='outline' size='icon' aria-label='Sao chép URL webhook' onClick={() => void copy()}>
              <Copy className='size-4' />
            </Button>
          </div>
        ) : (
          <p className='text-xs text-muted-foreground'>Lưu tài khoản để lấy URL.</p>
        )}
      </div>
      <p className='text-xs text-muted-foreground'>{HINTS[provider]}</p>
    </div>
  )
}
