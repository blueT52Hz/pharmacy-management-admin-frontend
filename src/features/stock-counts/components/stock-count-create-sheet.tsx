import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import type { CreateStockCountInput } from '@/api/contract'
import { useDrugCategories } from '@/api/hooks/use-drug-categories'
import { useDrugs } from '@/api/hooks/use-drugs'
import { useStock } from '@/api/hooks/use-stock'
import { useCreateStockCount } from '@/api/hooks/use-stock-counts'
import { todayIso } from '@/lib/format-display'
import { getApiError } from '@/lib/get-api-error'
import { useBranchStore } from '@/stores/branch-store'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Textarea } from '@/components/ui/textarea'
import { CountScopePicker, type ScopeValue } from './count-scope-picker'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
}

const INITIAL_SCOPE: ScopeValue = { scope: 'all', categoryIds: [], drugIds: [] }

export function StockCountCreateSheet({ open, onOpenChange }: Props) {
  const branchId = useBranchStore((s) => s.selectedBranchId)
  const { data: categories = [] } = useDrugCategories()
  const { data: drugPage } = useDrugs({ page: 1, pageSize: 200 })
  const { data: stockRows = [] } = useStock({ branchId })
  const createCount = useCreateStockCount()

  const [countDate, setCountDate] = useState(todayIso())
  const [scopeValue, setScopeValue] = useState<ScopeValue>(INITIAL_SCOPE)
  const [note, setNote] = useState('')
  const [submitted, setSubmitted] = useState(false)

  const drugs = useMemo(() => drugPage?.items ?? [], [drugPage])

  // Số lô sẽ phải đếm, tính cùng luật với handler (buildCountLines): lô còn tồn trong phạm vi.
  // /stock đã bỏ lô tồn <= 0 nên đếm thẳng.
  const lotCount = useMemo(() => {
    const categoryOf = new Map(drugs.map((d) => [d.id, d.categoryId]))
    return stockRows.filter((r) => {
      if (scopeValue.scope === 'all') return true
      if (scopeValue.scope === 'drugs') return scopeValue.drugIds.includes(r.drugId)
      const cat = categoryOf.get(r.drugId)
      return cat !== undefined && scopeValue.categoryIds.includes(cat)
    }).length
  }, [stockRows, drugs, scopeValue])

  const scopeEmpty =
    (scopeValue.scope === 'category' && scopeValue.categoryIds.length === 0) ||
    (scopeValue.scope === 'drugs' && scopeValue.drugIds.length === 0)

  const reset = () => {
    setCountDate(todayIso())
    setScopeValue(INITIAL_SCOPE)
    setNote('')
    setSubmitted(false)
  }

  const handleSave = async () => {
    setSubmitted(true)
    if (!branchId) return
    if (!countDate) {
      toast.error('Chưa chọn ngày kiểm kê')
      return
    }
    if (scopeEmpty) {
      toast.error(
        scopeValue.scope === 'category'
          ? 'Chưa chọn nhóm thuốc nào'
          : 'Chưa chọn thuốc nào'
      )
      return
    }
    const input: CreateStockCountInput = {
      branchId,
      countDate,
      scope: scopeValue.scope,
      categoryIds: scopeValue.scope === 'category' ? scopeValue.categoryIds : undefined,
      drugIds: scopeValue.scope === 'drugs' ? scopeValue.drugIds : undefined,
      note: note.trim() || undefined,
    }
    try {
      const saved = await createCount.mutateAsync(input)
      toast.success(`Đã tạo phiếu ${saved.code} với ${saved.lines.length} dòng cần đếm`)
      reset()
      onOpenChange(false)
    } catch (error) {
      // NO_STOCK_IN_SCOPE, SCOPE_MISMATCH...: message đã đủ rõ.
      toast.error(getApiError(error)?.message ?? 'Đã có lỗi xảy ra!')
    }
  }

  return (
    <Sheet
      open={open}
      onOpenChange={(v) => {
        onOpenChange(v)
        if (!v) reset()
      }}
    >
      <SheetContent className='flex w-full flex-col sm:max-w-lg'>
        <SheetHeader className='text-start'>
          <SheetTitle>Tạo phiếu kiểm kê</SheetTitle>
          <SheetDescription>
            Hệ thống chụp tồn tại thời điểm tạo phiếu. Chưa có thay đổi nào lên kho cho tới khi
            phiếu được hoàn tất.
          </SheetDescription>
        </SheetHeader>

        <div className='flex-1 space-y-5 overflow-y-auto px-4'>
          <div className='space-y-2'>
            <Label htmlFor='count-date'>Ngày kiểm *</Label>
            <Input
              id='count-date'
              type='date'
              value={countDate}
              onChange={(e) => setCountDate(e.target.value)}
              aria-invalid={submitted && !countDate}
            />
          </div>

          <div className='space-y-2'>
            <Label>Phạm vi *</Label>
            <CountScopePicker
              value={scopeValue}
              onChange={setScopeValue}
              categories={categories}
              drugs={drugs}
              invalid={submitted && scopeEmpty}
            />
            {/* Báo trước độ lớn của phiếu: 300 lô mà không biết trước thì thủ kho sẽ bỏ dở. */}
            <p className='rounded-md bg-muted/50 p-3 text-sm'>
              {scopeEmpty ? (
                'Chọn phạm vi để xem số lô cần đếm.'
              ) : (
                <>
                  Phiếu này sẽ có <strong>{lotCount.toLocaleString('vi-VN')} lô</strong> phải đếm.
                </>
              )}
            </p>
          </div>

          <div className='space-y-2'>
            <Label htmlFor='count-note'>Ghi chú</Label>
            <Textarea
              id='count-note'
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
        </div>

        <SheetFooter className='gap-2'>
          <SheetClose asChild>
            <Button variant='outline'>Đóng</Button>
          </SheetClose>
          <Button onClick={handleSave} disabled={createCount.isPending || !branchId}>
            Tạo phiếu
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
