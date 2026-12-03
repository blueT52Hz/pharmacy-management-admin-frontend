import { useState } from 'react'
import { toast } from 'sonner'
import { PAYMENT_PROVIDER_LABELS, paymentProviderSchema, type PaymentAccount, type PaymentProvider } from '@/api/contract'
import { useSavePaymentAccount } from '@/api/hooks/use-payment-accounts'
import { getApiError } from '@/lib/get-api-error'
import { VN_BANKS } from '@/lib/vietqr'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { PaymentWebhookFields } from './payment-webhook-fields'

/** Thêm / sửa tài khoản nhận tiền. Tạo mới với SePay / Pay2S thì giữ hộp mở để sao chép URL webhook. */
export function PaymentAccountDialog({ row, onClose }: { row?: PaymentAccount; onClose: () => void }) {
  const save = useSavePaymentAccount()
  const [saved, setSaved] = useState(row)
  const [form, setForm] = useState({
    bankCode: row?.bankCode ?? '',
    accountNumber: row?.accountNumber ?? '',
    accountHolder: row?.accountHolder ?? '',
    provider: row?.provider ?? ('MANUAL' as PaymentProvider),
    webhookSecret: '',
    isDefault: row?.isDefault ?? false,
  })
  const [error, setError] = useState<string | null>(null)
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }))

  /** Khoá đã lưu chỉ còn dùng được khi không đổi nhà cung cấp. */
  const hasSecret = Boolean(saved?.webhookConfigured && saved.provider === form.provider)
  const needsWebhook = form.provider !== 'MANUAL'

  const submit = async () => {
    const accountNumber = form.accountNumber.replace(/\s/g, '')
    const accountHolder = form.accountHolder.trim()
    const secret = form.webhookSecret.trim()
    const bankName = VN_BANKS.find((b) => b.code === form.bankCode)?.name ?? saved?.bankName
    if (!form.bankCode || !bankName) return setError('Chọn ngân hàng')
    if (!/^[A-Za-z0-9]{4,19}$/.test(accountNumber)) return setError('Số tài khoản gồm 4-19 chữ hoặc số')
    if (!accountHolder) return setError('Nhập tên chủ tài khoản')
    if (needsWebhook && !secret && !hasSecret) return setError('Nhập khoá webhook của nhà cung cấp')
    if (needsWebhook && secret && secret.length < 8) return setError('Khoá webhook tối thiểu 8 ký tự')
    setError(null)
    try {
      const result = await save.mutateAsync({
        id: saved?.id,
        input: {
          bankCode: form.bankCode,
          bankName,
          accountNumber,
          accountHolder,
          provider: form.provider,
          ...(needsWebhook && secret ? { webhookSecret: secret } : {}),
          // Bỏ tích không gửi `false`: luôn phải còn một tài khoản mặc định, đổi bằng cách đặt tài khoản khác.
          ...(form.isDefault ? { isDefault: true } : {}),
        },
      })
      toast.success(saved ? 'Đã cập nhật tài khoản' : 'Đã thêm tài khoản')
      if (!saved && needsWebhook) {
        setSaved(result)
        set({ webhookSecret: '' })
        return
      }
      onClose()
    } catch (e) {
      setError(getApiError(e)?.message ?? 'Lưu thất bại')
    }
  }

  // Mã đang lưu không có trong danh sách cố định (tạo qua API) vẫn phải hiện được.
  const banks = !saved || VN_BANKS.some((b) => b.code === saved.bankCode)
    ? VN_BANKS
    : [{ code: saved.bankCode, name: saved.bankName }, ...VN_BANKS]

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className='max-h-[90svh] overflow-y-auto sm:max-w-lg'>
        <DialogHeader>
          <DialogTitle>{saved ? 'Sửa tài khoản nhận tiền' : 'Thêm tài khoản nhận tiền'}</DialogTitle>
          <DialogDescription className='sr-only'>Khai báo ngân hàng, số tài khoản và cách xác nhận tiền về.</DialogDescription>
        </DialogHeader>
        <div className='space-y-3 text-sm'>
          <div className='space-y-1.5'>
            <Label htmlFor='pa-bank'>Ngân hàng *</Label>
            <Select value={form.bankCode} onValueChange={(bankCode) => set({ bankCode })}>
              <SelectTrigger id='pa-bank' className='w-full'><SelectValue placeholder='Chọn ngân hàng' /></SelectTrigger>
              <SelectContent>
                {banks.map((b) => <SelectItem key={b.code} value={b.code}>{b.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className='space-y-1.5'>
            <Label htmlFor='pa-number'>Số tài khoản *</Label>
            <Input id='pa-number' value={form.accountNumber} maxLength={25} autoComplete='off'
              onChange={(e) => set({ accountNumber: e.target.value })} />
          </div>
          <div className='space-y-1.5'>
            <Label htmlFor='pa-holder'>Chủ tài khoản *</Label>
            <Input id='pa-holder' value={form.accountHolder} maxLength={100} autoComplete='off'
              onChange={(e) => set({ accountHolder: e.target.value })} />
          </div>
          <div className='space-y-1.5'>
            <Label htmlFor='pa-provider'>Xác nhận tiền về qua</Label>
            <Select value={form.provider}
              onValueChange={(v) => set({ provider: v as PaymentProvider, webhookSecret: '' })}>
              <SelectTrigger id='pa-provider' className='w-full'><SelectValue /></SelectTrigger>
              <SelectContent>
                {paymentProviderSchema.options.map((p) => (
                  <SelectItem key={p} value={p}>{PAYMENT_PROVIDER_LABELS[p]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {form.provider !== 'MANUAL' && (
            <PaymentWebhookFields
              provider={form.provider}
              secret={form.webhookSecret}
              onSecretChange={(webhookSecret) => set({ webhookSecret })}
              hasSecret={hasSecret}
              webhookPath={saved?.webhookPath}
            />
          )}
          <label className='flex items-center gap-2'>
            <Checkbox checked={form.isDefault} disabled={saved?.isDefault}
              onCheckedChange={(c) => set({ isDefault: c === true })} />
            Tài khoản mặc định ở màn bán hàng
          </label>
        </div>
        {error && <p role='alert' className='text-sm text-destructive'>{error}</p>}
        <DialogFooter>
          <Button type='button' variant='outline' onClick={onClose}>Đóng</Button>
          <Button type='button' disabled={save.isPending} onClick={() => void submit()}>Lưu</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
