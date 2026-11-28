import { useState } from 'react'
import { toast } from 'sonner'
import { EXPENSE_KIND_LABELS, purchaseExpenseTypeInputSchema, type PurchaseExpenseType, type PurchaseExpenseTypeInput } from '@/api/contract'
import { useBranches } from '@/api/hooks/use-branches'
import { useSavePurchaseExpenseType } from '@/api/hooks/use-purchase-expense-types'
import { getApiError } from '@/lib/get-api-error'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { NumberInput } from '@/components/number-input'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { MoneyInput } from '@/features/suppliers/components/amount-input'

const EMPTY: PurchaseExpenseTypeInput = {
  name: '', valueType: 'vnd', value: 0, kind: 'supplier', autoApply: true, refundOnReturn: false, scope: 'all', branchIds: [],
}

/** "Tạo chi phí nhập hàng" / "Sửa chi phí nhập hàng" — 2 tab như KiotViet. `row` có = sửa. */
export function PurchaseExpenseTypeDialog({ open, onOpenChange, row }: {
  open: boolean
  onOpenChange: (v: boolean) => void
  row?: PurchaseExpenseType
}) {
  const { data: branches = [] } = useBranches()
  const save = useSavePurchaseExpenseType()
  const [v, setV] = useState<PurchaseExpenseTypeInput>(row ? { ...row } : EMPTY)
  const [err, setErr] = useState<string | null>(null)
  const set = (patch: Partial<PurchaseExpenseTypeInput>) => setV((x) => ({ ...x, ...patch }))

  const submit = async () => {
    const parsed = purchaseExpenseTypeInputSchema.safeParse(v)
    if (!parsed.success) return setErr(parsed.error.issues[0]?.message ?? 'Dữ liệu không hợp lệ')
    try {
      await save.mutateAsync({ id: row?.id, input: parsed.data })
      toast.success(row ? 'Đã cập nhật chi phí nhập hàng' : 'Đã tạo chi phí nhập hàng')
      onOpenChange(false)
    } catch (e) {
      setErr(getApiError(e)?.message ?? 'Lưu thất bại')
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-lg'>
        <DialogHeader>
          <DialogTitle>{row ? 'Sửa chi phí nhập hàng' : 'Tạo chi phí nhập hàng'}</DialogTitle>
          <DialogDescription className='sr-only'>Khai báo mã, tên, giá trị và phạm vi áp dụng của chi phí nhập hàng.</DialogDescription>
        </DialogHeader>
        <Tabs defaultValue='info'>
          <TabsList>
            <TabsTrigger value='info'>Thông tin</TabsTrigger>
            <TabsTrigger value='scope'>Phạm vi áp dụng</TabsTrigger>
          </TabsList>
          <TabsContent value='info' className='space-y-3 pt-2 text-sm'>
            <label className='grid grid-cols-[8rem_1fr] items-center gap-2'>
              <span className='text-muted-foreground'>Mã chi phí</span>
              <Input disabled value={row?.code ?? ''} placeholder='Mã chi phí tự động' />
            </label>
            <label className='grid grid-cols-[8rem_1fr] items-center gap-2'>
              <span className='text-muted-foreground'>Tên chi phí *</span>
              <Input autoFocus value={v.name} maxLength={100} onChange={(e) => set({ name: e.target.value })} />
            </label>
            <div className='grid grid-cols-[8rem_1fr] items-center gap-2'>
              <span className='text-muted-foreground' title='% của giá trị nhập hàng đã trừ giảm giá'>Giá trị ⓘ</span>
              <div className='flex gap-2'>
                {v.valueType === 'pct' ? (
                  <NumberInput decimal step='0.01' min={0} max={100} className='h-9 flex-1 text-end'
                    aria-label='Giá trị chi phí' value={v.value}
                    onValueChange={(n) => set({ value: Math.min(100, Math.max(0, n)) })} />
                ) : (
                  <MoneyInput className='h-9 flex-1 text-end' aria-label='Giá trị chi phí' emptyValue={0} value={v.value}
                    onChange={(n) => set({ value: n ?? 0 })} />
                )}
                <Select value={v.valueType} onValueChange={(t) => set({ valueType: t as 'vnd' | 'pct' })}>
                  <SelectTrigger className='w-20'><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value='vnd'>VND</SelectItem><SelectItem value='pct'>%</SelectItem></SelectContent>
                </Select>
              </div>
            </div>
            <div className='grid grid-cols-[8rem_1fr] items-center gap-2'>
              <span className='text-muted-foreground'>Hình thức</span>
              <Select value={v.kind} onValueChange={(k) => set({ kind: k as 'supplier' | 'other' })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value='supplier'>{EXPENSE_KIND_LABELS.supplier}</SelectItem>
                  <SelectItem value='other'>{EXPENSE_KIND_LABELS.other}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <label className='flex items-center gap-2'>
              <Checkbox checked={v.autoApply} onCheckedChange={(c) => set({ autoApply: c === true })} /> Tự động áp dụng khi nhập hàng
            </label>
            <label className='flex items-center gap-2'>
              <Checkbox checked={v.refundOnReturn} onCheckedChange={(c) => set({ refundOnReturn: c === true })} /> Hoàn lại khi trả hàng nhập
            </label>
          </TabsContent>
          <TabsContent value='scope' className='space-y-3 pt-2 text-sm'>
            <RadioGroup value={v.scope} onValueChange={(s) => set({ scope: s as 'all' | 'branches' })}>
              <label className='flex items-center gap-2'><RadioGroupItem value='all' /> Toàn hệ thống</label>
              <label className='flex items-center gap-2'><RadioGroupItem value='branches' /> Chi nhánh</label>
            </RadioGroup>
            {v.scope === 'branches' && (
              <div className='space-y-1.5 ps-6'>
                {branches.map((b) => (
                  <label key={b.id} className='flex items-center gap-2'>
                    <Checkbox
                      checked={v.branchIds.includes(b.id)}
                      onCheckedChange={(c) => set({ branchIds: c === true ? [...v.branchIds, b.id] : v.branchIds.filter((x) => x !== b.id) })}
                    />
                    {b.name}
                  </label>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
        {err && <p className='text-destructive text-sm'>{err}</p>}
        <DialogFooter>
          <Button variant='outline' onClick={() => onOpenChange(false)}>Huỷ</Button>
          <Button disabled={save.isPending} onClick={() => void submit()}>Lưu</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
