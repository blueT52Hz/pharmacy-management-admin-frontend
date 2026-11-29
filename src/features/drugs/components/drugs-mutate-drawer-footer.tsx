import { Button } from '@/components/ui/button'
import { DialogClose, DialogFooter } from '@/components/ui/dialog'

type Props = {
  isUpdate: boolean
  isDrug: boolean
  /** Đang lưu: khoá nút lưu. */
  busy: boolean
  /** Nút nào bấm submit: true = "Lưu & Tạo thêm" (giữ modal mở). */
  onSubmitIntent: (saveAndNew: boolean) => void
}

/** Footer drawer thêm/sửa thuốc: nút gửi form `drugs-form` (form nằm ở thân drawer). */
export function DrugsMutateDrawerFooter({ isUpdate, isDrug, busy, onSubmitIntent }: Props) {
  return (
    // Nút cao 40px, chữ đậm như KiotViet.
    <DialogFooter className='border-t px-6 py-3 sm:items-center [&>button]:h-10 [&>button]:rounded-[8px] [&>button]:px-4 [&>button]:font-semibold'>
      <DialogClose asChild>
        <Button variant='outline'>Huỷ</Button>
      </DialogClose>
      {!isUpdate && (
        <Button
          form='drugs-form'
          type='submit'
          variant='outline'
          disabled={busy}
          onClick={() => onSubmitIntent(true)}
        >
          Lưu & Tạo thêm {isDrug ? 'thuốc' : 'hàng'}
        </Button>
      )}
      <Button form='drugs-form' type='submit' disabled={busy} onClick={() => onSubmitIntent(false)}>
        Lưu
      </Button>
    </DialogFooter>
  )
}
