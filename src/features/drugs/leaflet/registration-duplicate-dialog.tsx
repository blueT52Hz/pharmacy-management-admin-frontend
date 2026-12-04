import type { DrugBrief, DuplicateResolution } from '@/api/contract'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import type { ManualRegistrationDuplicateError } from './registration-duplicate-error'

/** Một dòng mô tả thuốc: tên · mã, hàm lượng, hãng. */
// eslint-disable-next-line react-refresh/only-export-components
export function DrugBriefText({ drug }: { drug: DrugBrief }) {
  const extra = [drug.strength, drug.manufacturerName].filter(Boolean).join(' - ')
  return (
    <div className='min-w-0'>
      <p className='text-sm font-medium'>
        {drug.name} <span className='text-muted-foreground font-mono text-xs'>{drug.code}</span>
      </p>
      {extra && <p className='text-muted-foreground text-xs'>{extra}</p>}
    </div>
  )
}

type Props = {
  /** Lỗi 1617 đang chờ xử lý; null = đóng modal. */
  error: ManualRegistrationDuplicateError | null
  /** Đang gửi lại kèm `resolution`: khoá nút, không đóng được. */
  pending?: boolean
  /** "Ghi đè" (OVERWRITE_MANUAL); caller gửi lại cùng body kèm `resolution`. */
  onResolve: (resolution: DuplicateResolution) => void
  /** "Huỷ" hoặc đóng modal: quay về form. */
  onCancel: () => void
}

/** Modal trùng số đăng ký với thuốc tự thêm khác (1617) khi thêm thuốc: ghi đè thuốc đó theo form, hoặc huỷ. */
export function RegistrationDuplicateDialog({ error, pending, onResolve, onCancel }: Props) {
  return (
    <Dialog open={error !== null} onOpenChange={(open) => { if (!open && !pending) onCancel() }}>
      <DialogContent className='sm:max-w-lg'>
        {error && (
          <>
            <DialogHeader>
              <DialogTitle>Số đăng ký đã có trong danh mục thuốc</DialogTitle>
              <DialogDescription>
                Đã có thuốc tự thêm cùng số đăng ký. Ghi đè sẽ cập nhật thuốc này theo thông tin trên form: ô để trống sẽ
                bị xoá, cờ kê đơn và kiểm soát đặc biệt lấy theo form.
              </DialogDescription>
            </DialogHeader>
            <div className='space-y-1 rounded-md border p-3'>
              <DrugBriefText drug={error.drug} />
              {error.drug.productCount > 0 && (
                <p className='text-xs text-amber-600'>Thuốc này đang dùng cho {error.drug.productCount} hàng hóa.</p>
              )}
            </div>
            <DialogFooter>
              <Button type='button' variant='outline' onClick={onCancel} disabled={pending}>Huỷ</Button>
              <Button
                type='button'
                onClick={() => onResolve({ type: 'OVERWRITE_MANUAL', drugId: error.drug.id })}
                disabled={pending}
              >
                Ghi đè
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
