import { useBranchStore } from '@/stores/branch-store'
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { grid, sectionTitle, type DrugForm } from './drug-form-inputs'

/** Hàng thường: switch theo lô + tồn đầu (chỉ khi tạo và không theo lô). */
export function GoodsFormStockFields({ form, isUpdate, lotsLocked }: {
  form: DrugForm
  isUpdate: boolean
  lotsLocked: boolean
}) {
  const branchId = useBranchStore((s) => s.selectedBranchId)
  const trackLots = form.watch('trackLots')
  const opening = form.watch('openingStock')
  const opts = { shouldDirty: true, shouldValidate: form.formState.isSubmitted }

  // Refine gắn lỗi vào `openingStock`; zod gắn lỗi số vào openingStock.qtyInBase/unitCost.
  const openingErr = form.formState.errors.openingStock
  const openingMessages = [
    openingErr?.message,
    openingErr?.qtyInBase?.message,
    openingErr?.unitCost?.message,
    openingErr?.branchId?.message,
  ].filter((m): m is string => typeof m === 'string' && m !== '')

  return (
    <section className='space-y-3'>
      <h3 className={sectionTitle}>Tồn kho</h3>
      <FormField
        control={form.control}
        name='trackLots'
        render={({ field }) => (
          <FormItem>
            <div className='flex items-center gap-2'>
              <FormControl>
                <Switch
                  checked={field.value}
                  disabled={lotsLocked}
                  onCheckedChange={(v) => {
                    field.onChange(v)
                    // Hàng theo lô nhập tồn qua phiếu nhập (có số lô) — bỏ tồn đầu.
                    if (v) form.setValue('openingStock', undefined, opts)
                  }}
                />
              </FormControl>
              <FormLabel className='font-normal'>Quản lý theo lô, hạn sử dụng</FormLabel>
            </div>
            <FormMessage />
          </FormItem>
        )}
      />
      {lotsLocked && (
        <p className='text-muted-foreground text-xs'>
          Hàng đã có phát sinh nhập/xuất kho nên không đổi được cách quản lý lô.
        </p>
      )}
      {!isUpdate && !trackLots && branchId && (
        <div className={grid}>
          <div className='space-y-1'>
            <Label>Tồn kho đầu (đơn vị gốc)</Label>
            <Input
              type='number'
              min={0}
              value={opening?.qtyInBase ?? ''}
              onChange={(e) => {
                const qty = Number(e.target.value)
                form.setValue(
                  'openingStock',
                  qty > 0 ? { branchId, qtyInBase: qty, unitCost: opening?.unitCost ?? 0 } : undefined,
                  opts
                )
              }}
            />
          </div>
          <div className='space-y-1'>
            <Label>Giá vốn đầu (/đơn vị gốc)</Label>
            <Input
              type='number'
              min={0}
              disabled={!opening}
              value={opening?.unitCost ?? ''}
              onChange={(e) =>
                opening && form.setValue('openingStock', { ...opening, unitCost: Number(e.target.value) }, opts)
              }
            />
          </div>
          <p className='text-muted-foreground text-xs sm:col-span-2'>Ghi vào chi nhánh đang chọn.</p>
        </div>
      )}
      {openingMessages.length > 0 && (
        <ul className='text-destructive space-y-1 text-sm'>
          {openingMessages.map((m) => <li key={m}>{m}</li>)}
        </ul>
      )}
    </section>
  )
}
