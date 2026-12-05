import { useState } from 'react'
import { toast } from 'sonner'
import { formulaNeedsBranch, type PriceBook } from '@/api/contract'
import { useCreatePriceBook, useDeletePriceBook, usePriceBooks, useUpdatePriceBook } from '@/api/hooks/use-price-books'
import { getApiError } from '@/lib/get-api-error'
import { useBranchStore } from '@/stores/branch-store'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { UNDERLINE_TAB, UNDERLINE_TAB_LIST } from '@/features/drugs/components/underline-tabs-classes'
import { PriceBookDialogInfoTab } from './price-book-dialog-info-tab'
import { PriceBookDialogScopeTab } from './price-book-dialog-scope-tab'
import { emptyFormValues, toFormValues, toInput, type PriceBookFormValues } from './price-book-form-values'
import { SCROLL_BODY, SCROLL_DIALOG_CONTENT } from '@/components/ui/scroll-layout'

type Props = {
  /** 'new' = tạo; id = sửa. Nơi gọi đặt key={state} để form khởi tạo lại đúng bảng. */
  state: 'new' | string
  onClose: () => void
  onCreated: (book: PriceBook) => void
}

export function PriceBookDialog({ state, onClose, onCreated }: Props) {
  const { data: books = [] } = usePriceBooks()
  const editing = state !== 'new' ? books.find((b) => b.id === state) : undefined
  const [values, setValues] = useState<PriceBookFormValues>(() => (editing ? toFormValues(editing) : emptyFormValues()))
  const [tab, setTab] = useState<'info' | 'scope'>('info')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const branchId = useBranchStore((s) => s.selectedBranchId)
  const create = useCreatePriceBook()
  const update = useUpdatePriceBook()
  const remove = useDeletePriceBook()
  const busy = create.isPending || update.isPending || remove.isPending
  const set = (patch: Partial<PriceBookFormValues>) => setValues((v) => ({ ...v, ...patch }))

  const save = async () => {
    const input = toInput(values)
    if ('error' in input) {
      setTab(input.tab)
      toast.error(input.error)
      return
    }
    // D1: áp lại công thức theo giá vốn / giá nhập cuối cần chi nhánh (BE trả 1002 nếu thiếu).
    if (editing && values.useFormula && values.reapplyFormula && formulaNeedsBranch(values.formula) && !branchId) {
      setTab('info')
      toast.error('Công thức theo giá vốn / giá nhập cuối phải chọn chi nhánh - chọn chi nhánh làm việc trước khi áp lại')
      return
    }
    try {
      if (editing) {
        // branchId: chi nhánh lấy giá vốn khi "Áp dụng lại công thức".
        await update.mutateAsync({ id: editing.id, input, branchId: branchId ?? undefined })
        toast.success('Đã lưu bảng giá')
        onClose()
      } else {
        const book = await create.mutateAsync(input)
        toast.success('Đã tạo bảng giá')
        onCreated(book)
      }
    } catch (e) {
      toast.error(getApiError(e)?.message ?? 'Lưu bảng giá thất bại')
    }
  }

  const doDelete = async () => {
    if (!editing) return
    try {
      await remove.mutateAsync(editing.id)
      toast.success(`Đã xoá bảng giá "${editing.name}"`)
      onClose()
    } catch (e) {
      toast.error(getApiError(e)?.message ?? 'Xoá bảng giá thất bại')
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className={`${SCROLL_DIALOG_CONTENT} rounded-xl sm:max-w-3xl`}>
        <DialogHeader className='px-6 pt-5 pb-3 text-start'>
          <DialogTitle>{editing ? 'Sửa bảng giá' : 'Tạo bảng giá'}</DialogTitle>
          <DialogDescription className='sr-only'>Thông tin và phạm vi áp dụng của bảng giá</DialogDescription>
        </DialogHeader>
        <Tabs value={tab} onValueChange={(t) => setTab(t as 'info' | 'scope')} className='min-h-0 flex-1 gap-0'>
          <div className={`${SCROLL_BODY} px-6 pb-4`}>
            <TabsList className={`${UNDERLINE_TAB_LIST} bg-background sticky top-0 z-10 mb-4`}>
              <TabsTrigger value='info' className={UNDERLINE_TAB}>Thông tin</TabsTrigger>
              <TabsTrigger value='scope' className={UNDERLINE_TAB}>Phạm vi áp dụng</TabsTrigger>
            </TabsList>
            <TabsContent value='info'>
              <PriceBookDialogInfoTab
                values={values}
                set={set}
                otherBooks={books.filter((b) => b.id !== editing?.id)}
                itemCount={editing?.itemCount}
              />
            </TabsContent>
            <TabsContent value='scope'>
              <PriceBookDialogScopeTab values={values} set={set} />
            </TabsContent>
          </div>
        </Tabs>
        <DialogFooter className='border-t px-6 py-3 sm:justify-between'>
          <div>
            {editing &&
              (confirmDelete ? (
                <div className='flex flex-wrap items-center gap-2 text-sm'>
                  <span>Xoá bảng "{editing.name}" và {editing.itemCount} giá? Hoá đơn cũ vẫn giữ tên bảng.</span>
                  <Button variant='destructive' size='sm' disabled={busy} onClick={doDelete}>Xoá</Button>
                  <Button variant='ghost' size='sm' onClick={() => setConfirmDelete(false)}>Không</Button>
                </div>
              ) : (
                <Button variant='ghost' className='text-destructive' disabled={busy} onClick={() => setConfirmDelete(true)}>
                  Xoá
                </Button>
              ))}
          </div>
          <div className='flex gap-2'>
            <Button variant='outline' disabled={busy} onClick={onClose}>Huỷ</Button>
            <Button disabled={busy || confirmDelete} onClick={save}>Lưu</Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
