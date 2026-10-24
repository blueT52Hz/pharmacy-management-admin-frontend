import { useState } from 'react'
import { ListFilter } from 'lucide-react'
import {
  DRUG_ADVANCED_SEARCH_KEYS, DRUG_ADVANCED_SEARCH_LABELS, type DrugAdvancedSearchKey,
} from '@/api/contract'
import { isProductFromBe } from '@/api/contract/be-missing-fields'
import { isRealDomain } from '@/api/real-domains'
import { BeMissing } from '@/components/be-missing'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import type { ProductsSearch } from '../products-search'
import { useProductsSearch } from './use-products-search'

/**
 * Tìm nâng cao chạy ở mock `/drugs` trên danh mục BE đã nạp: số đăng ký, mô tả/ghi chú BE đã có. Riêng số lô cần
 * lô BE trong store (cầu nối kho, `stock` thật) — thiếu thì khoá, nhãn đỏ gạch ngang.
 */
const isLockedKey = (k: DrugAdvancedSearchKey) => isProductFromBe() && k === 'qLot' && !isRealDomain('stock')

type Draft = Record<DrugAdvancedSearchKey, string>

const toDraft = (s: ProductsSearch): Draft =>
  Object.fromEntries(DRUG_ADVANCED_SEARCH_KEYS.map((k) => [k, s[k] ?? ''])) as Draft

/** Tìm nâng cao 7 ô (AND). "Tìm" ghi URL; "Xoá" xoá hết 7 ô; badge = số ô đang dùng. */
export function ProductsAdvancedSearchPopover() {
  const { search, patch, advancedCount } = useProductsSearch()
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<Draft>(() => toDraft(search))

  const write = (d: Partial<Draft>) =>
    patch(
      Object.fromEntries(
        DRUG_ADVANCED_SEARCH_KEYS.map((k) => [k, d[k]?.trim() || undefined])
      ) as Partial<ProductsSearch>
    )

  return (
    <Popover
      open={open}
      onOpenChange={(v) => {
        // Mỗi lần mở nạp lại từ URL (URL có thể đã đổi do "Bỏ lọc").
        if (v) setDraft(toDraft(search))
        setOpen(v)
      }}
    >
      <PopoverTrigger asChild>
        <Button variant='outline' size='sm' className='h-9'>
          <ListFilter className='size-4' /> Tìm nâng cao
          {advancedCount > 0 && <Badge className='ms-1 px-1.5'>{advancedCount}</Badge>}
        </Button>
      </PopoverTrigger>
      <PopoverContent align='start' className='w-[min(36rem,calc(100vw-2rem))]'>
        <form
          className='space-y-3'
          onSubmit={(e) => {
            e.preventDefault()
            write(draft)
            setOpen(false)
          }}
        >
          <div className='grid gap-3 sm:grid-cols-2'>
            {DRUG_ADVANCED_SEARCH_KEYS.map((k) => {
              const locked = isLockedKey(k)
              return (
                <div key={k} className='space-y-1'>
                  <Label htmlFor={`adv-${k}`}>
                    {locked ? <BeMissing>{DRUG_ADVANCED_SEARCH_LABELS[k]}</BeMissing> : DRUG_ADVANCED_SEARCH_LABELS[k]}
                  </Label>
                  <Input
                    id={`adv-${k}`}
                    className='h-8'
                    value={draft[k]}
                    disabled={locked}
                    onChange={(e) => setDraft((d) => ({ ...d, [k]: e.target.value }))}
                  />
                </div>
              )
            })}
          </div>
          <p className='text-muted-foreground text-xs'>
            Hàng phải khớp tất cả các ô đã nhập. Số lô, hạn sử dụng tìm trong tồn của chi nhánh đang chọn.
          </p>
          <div className='flex justify-end gap-2'>
            <Button
              type='button'
              variant='outline'
              onClick={() => {
                write({})
                setDraft(toDraft({}))
                setOpen(false)
              }}
            >
              Xoá
            </Button>
            <Button type='submit'>Tìm</Button>
          </div>
        </form>
      </PopoverContent>
    </Popover>
  )
}
