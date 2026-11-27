import { Button } from '@/components/ui/button'
import { DialogClose, DialogFooter } from '@/components/ui/dialog'
import { StarRatingInput } from '../leaflet/star-rating-input'

type Props = {
  isUpdate: boolean
  isDrug: boolean
  /** Đang lưu / đang tải bản nháp: khoá nút lưu. */
  busy: boolean
  /** Nguồn bản nháp tờ HDSD: chấm sao bắt buộc ở trái footer, ẩn "Lưu & Tạo thêm". */
  rating?: { value: number; onChange: (value: number) => void; error?: string }
  /** Nút nào bấm submit: true = "Lưu & Tạo thêm" (giữ modal mở). */
  onSubmitIntent: (saveAndNew: boolean) => void
}

/** Footer drawer thêm/sửa thuốc: nút gửi form `drugs-form` (form nằm ở thân drawer). */
export function DrugsMutateDrawerFooter({ isUpdate, isDrug, busy, rating, onSubmitIntent }: Props) {
  return (
    // Nút cao 40px, chữ đậm như KiotViet (chỉ nút con trực tiếp, không đụng nút sao).
    <DialogFooter className='border-t px-6 py-3 sm:items-center [&>button]:h-10 [&>button]:rounded-[8px] [&>button]:px-4 [&>button]:font-semibold'>
      {rating && (
        <div className='sm:me-auto'>
          <StarRatingInput value={rating.value} onChange={rating.onChange} error={rating.error} required />
        </div>
      )}
      <DialogClose asChild>
        <Button variant='outline'>Bỏ qua</Button>
      </DialogClose>
      {!isUpdate && !rating && (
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
