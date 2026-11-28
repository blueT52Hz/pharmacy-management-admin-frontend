import { useState } from 'react'
import { toast } from 'sonner'
import type { DqgMappingRow } from '@/api/contract'
import { useDqgSuggestions, useSaveDqgMapping } from '@/api/hooks/use-dqg'
import { reportDqgError } from '@/lib/dqg-action-error'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { DqgNationalDrugPicker } from './dqg-national-drug-picker'
import { DqgNotFoundNotice } from './dqg-not-found-notice'
import { DqgSuggestionList } from './dqg-suggestion-list'
import { DqgUnitMappingTable } from './dqg-unit-mapping-table'
import { SCROLL_BODY, SCROLL_SHEET_CONTENT } from '@/components/ui/scroll-layout'

type Props = {
  row: DqgMappingRow
  canEdit: boolean
  onOpenChange: (open: boolean) => void
}

/** Mở từ một dòng: chọn mã thuốc quốc gia (gợi ý hoặc tìm tay) rồi ghép từng đơn vị. */
export function DqgMappingSheet({ row, canEdit, onOpenChange }: Props) {
  const save = useSaveDqgMapping()
  const { data: suggestions, isLoading } = useDqgSuggestions(row.drugId)

  const [nationalDrugId, setNationalDrugId] = useState(row.nationalDrugId ?? '')
  // Nhãn hiển thị mã đã chọn: chọn từ gợi ý/tìm tay thì có tên, còn mã cũ chỉ có id.
  const [pickedLabel, setPickedLabel] = useState('')
  const [unitMap, setUnitMap] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      row.units.flatMap((u) => (u.nationalUnitId ? [[u.unitId, u.nationalUnitId]] : []))
    )
  )

  const pick = (id: string, label: string) => {
    setNationalDrugId(id)
    setPickedLabel(label)
  }

  const onSave = () =>
    save.mutate(
      {
        drugId: row.drugId,
        nationalDrugId,
        units: Object.entries(unitMap).map(([unitId, nationalUnitId]) => ({
          unitId,
          nationalUnitId,
        })),
      },
      {
        onSuccess: (saved) => {
          toast.success(
            saved.isFullyMapped
              ? `Đã ghép mã đầy đủ cho ${row.drugName}`
              : `Đã lưu ghép mã cho ${row.drugName}, còn đơn vị chưa ghép`
          )
          onOpenChange(false)
        },
        onError: (e) => reportDqgError(e, 'Không lưu được ghép mã'),
      }
    )

  return (
    <Sheet open onOpenChange={onOpenChange}>
      <SheetContent className={`${SCROLL_SHEET_CONTENT} w-full sm:max-w-xl`}>
        <SheetHeader className='text-start'>
          <SheetTitle>Ghép mã: {row.drugName}</SheetTitle>
          <SheetDescription>
            {row.genericName} {row.strength} · SĐK {row.registrationNumber || '—'}
            {!canEdit && ' · Chỉ quản lý và chủ nhà thuốc được sửa ghép mã.'}
          </SheetDescription>
        </SheetHeader>

        <div className={`${SCROLL_BODY} space-y-5 px-4`}>
          <section className='space-y-2'>
            <h3 className='text-sm font-semibold'>Gợi ý tự động</h3>
            <p className='text-muted-foreground text-xs'>
              Gợi ý theo so khớp chuỗi (số đăng ký, tên, hoạt chất), không dùng AI.
              Hãy đối chiếu lý do và nhà sản xuất trước khi chọn.
            </p>
            {isLoading ? (
              <Skeleton className='h-20 w-full' />
            ) : suggestions && suggestions.length > 0 ? (
              <DqgSuggestionList
                suggestions={suggestions}
                ourRegistrationNumber={row.registrationNumber}
                selectedId={nationalDrugId}
                disabled={!canEdit}
                onSelect={(s) => pick(s.nationalDrugId, s.nationalName)}
              />
            ) : (
              <DqgNotFoundNotice canSync={canEdit} />
            )}
          </section>

          {canEdit && (
            <section className='space-y-2'>
              <h3 className='text-sm font-semibold'>Không có gợi ý nào đúng?</h3>
              <DqgNationalDrugPicker
                onPick={(d) => pick(d.nationalDrugId, d.name)}
              />
            </section>
          )}

          <section className='space-y-1 text-sm'>
            <h3 className='font-semibold'>Mã thuốc quốc gia đã chọn</h3>
            {nationalDrugId ? (
              <p>
                <code className='bg-muted rounded px-1.5 py-0.5 text-xs'>{nationalDrugId}</code>
                {pickedLabel && <span className='ms-2'>{pickedLabel}</span>}
              </p>
            ) : (
              <p className='text-muted-foreground'>Chưa chọn</p>
            )}
          </section>

          <section className='space-y-2'>
            <h3 className='text-sm font-semibold'>Ghép đơn vị</h3>
            <DqgUnitMappingTable
              units={row.units}
              value={unitMap}
              disabled={!canEdit}
              onChange={(unitId, nId) => setUnitMap((m) => ({ ...m, [unitId]: nId }))}
            />
          </section>
        </div>

        <SheetFooter className='gap-2'>
          <SheetClose asChild>
            <Button variant='outline'>Đóng</Button>
          </SheetClose>
          {canEdit && (
            <Button onClick={onSave} disabled={!nationalDrugId || save.isPending}>
              {save.isPending ? 'Đang lưu...' : 'Lưu ghép mã'}
            </Button>
          )}
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
