import { useEffect } from 'react'
import { useStoreSettings } from '@/api/hooks/use-store-settings'
import { useBranchViewScope } from '@/hooks/use-branch-view-scope'
import { BeMissingNote } from '@/components/be-missing'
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
import { isBeMissingName } from './be-missing-field'
import { NumberField, cardGrid, type DrugForm } from './drug-form-inputs'
import { DrugFormSectionCard } from './drug-form-section-card'

/** Hàng thường: switch theo lô + tồn đầu (chỉ khi tạo và không theo lô). Thuốc luôn theo lô. */
function GoodsLotAndOpeningFields({ form, isUpdate, lotsLocked }: {
  form: DrugForm
  isUpdate: boolean
  lotsLocked: boolean
}) {
  // Toàn chuỗi → null: ẩn Tồn đầu, không ghi tồn vào chi nhánh làm việc ngầm.
  const branchId = useBranchViewScope().branchId
  const lotsEnabled = useStoreSettings().settings.trackLotsEnabled
  const trackLots = form.watch('trackLots')
  const opening = form.watch('openingStock')
  const opts = { shouldDirty: true, shouldValidate: form.formState.isSubmitted }
  // Tồn đầu đã nhập gắn chi nhánh lúc nhập; đổi chi nhánh / sang Toàn chuỗi → bỏ, tránh ghi vào chi nhánh không còn thấy.
  const openingBranch = opening?.branchId
  useEffect(() => {
    if (openingBranch && openingBranch !== branchId) form.setValue('openingStock', undefined, { shouldDirty: true })
  }, [openingBranch, branchId, form])
  // Chế độ BE: tồn đầu gửi `POST /stock/opening` sau khi tạo hàng; cờ theo lô là `trackBatches`.
  const openingMissing = isBeMissingName('openingStock')
  const lotsMissing = isBeMissingName('trackLots')

  // Refine gắn lỗi vào `openingStock`; zod gắn lỗi số vào openingStock.qtyInBase/unitCost.
  const openingErr = form.formState.errors.openingStock
  const openingMessages = [
    openingErr?.message,
    openingErr?.qtyInBase?.message,
    openingErr?.unitCost?.message,
    openingErr?.branchId?.message,
  ].filter((m): m is string => typeof m === 'string' && m !== '')

  return (
    <>
      {!isUpdate && !trackLots && branchId && (
        <>
          <div className='space-y-1'>
            {/* F21: gắn nhãn với ô nhập (bấm nhãn focus ô, trình đọc màn hình đọc đúng tên). */}
            <Label htmlFor='opening-qty' className='text-xs font-normal'>Tồn kho đầu (đơn vị nhỏ nhất)</Label>
            <Input
              id='opening-qty'
              type='number'
              min={0}
              max={1_000_000_000}
              className='text-end'
              value={opening?.qtyInBase ?? ''}
              disabled={openingMissing}
              onChange={(e) => {
                const qty = Number(e.target.value)
                form.setValue(
                  'openingStock',
                  qty > 0 ? { branchId, qtyInBase: qty, unitCost: opening?.unitCost ?? 0 } : undefined,
                  opts
                )
              }}
            />
            {openingMissing && <BeMissingNote />}
          </div>
          <div className='space-y-1'>
            <Label htmlFor='opening-cost' className='text-xs font-normal'>Giá vốn đầu (/đơn vị nhỏ nhất)</Label>
            <Input
              id='opening-cost'
              type='number'
              min={0}
              max={1_000_000_000}
              className='text-end'
              disabled={!opening || openingMissing}
              value={opening?.unitCost ?? ''}
              onChange={(e) =>
                opening && form.setValue('openingStock', { ...opening, unitCost: Number(e.target.value) }, opts)
              }
            />
          </div>
        </>
      )}
      {/* Thiết lập cửa hàng tắt "theo lô" (KiotViet): ẩn công tắc; hàng đã theo lô chỉ ghi chú, giữ nguyên. */}
      {!lotsEnabled ? (
        trackLots && (
          <p className='text-muted-foreground text-xs sm:col-span-2 lg:col-span-4'>
            Hàng này đang quản lý theo lô, hạn sử dụng (thiết lập cửa hàng đã tắt cho hàng mới).
          </p>
        )
      ) : (
      <FormField
        control={form.control}
        name='trackLots'
        render={({ field }) => (
          <FormItem className='sm:col-span-2 lg:col-span-4'>
            <div className='flex items-center gap-2'>
              <FormControl>
                <Switch
                  checked={field.value}
                  disabled={lotsLocked || lotsMissing}
                  onCheckedChange={(v) => {
                    field.onChange(v)
                    // Hàng theo lô nhập tồn qua phiếu nhập (có số lô) — bỏ tồn đầu.
                    if (v) form.setValue('openingStock', undefined, opts)
                  }}
                />
              </FormControl>
              <FormLabel className='font-normal'>Quản lý theo lô, hạn sử dụng</FormLabel>
            </div>
            {lotsMissing && <BeMissingNote />}
            {lotsLocked && (
              <p className='text-muted-foreground text-xs'>
                Hàng đã có phát sinh nhập/xuất kho nên không đổi được cách quản lý lô.
              </p>
            )}
            <FormMessage />
          </FormItem>
        )}
      />
      )}
      {openingMessages.length > 0 && (
        <ul className='text-destructive space-y-1 text-sm sm:col-span-2 lg:col-span-4'>
          {openingMessages.map((m) => <li key={m}>{m}</li>)}
        </ul>
      )}
    </>
  )
}

/** Thẻ "Tồn kho" như KiotViet: định mức thấp/cao nhất (+ lô, tồn đầu với hàng thường). */
export function DrugFormStockCard({ form, isUpdate, lotsLocked }: {
  form: DrugForm
  isUpdate: boolean
  lotsLocked: boolean
}) {
  const isDrug = form.watch('type') === 'drug'
  return (
    <DrugFormSectionCard
      title='Tồn kho'
      description='Quản lý số lượng tồn kho và định mức tồn. Khi tồn kho chạm đến định mức, bạn sẽ nhận được cảnh báo.'
    >
      <div className={cardGrid}>
        <NumberField form={form} name='minStock' label='Định mức tồn thấp nhất' />
        <NumberField form={form} name='maxStock' label='Định mức tồn cao nhất' />
        {!isDrug && <GoodsLotAndOpeningFields form={form} isUpdate={isUpdate} lotsLocked={lotsLocked} />}
      </div>
    </DrugFormSectionCard>
  )
}
