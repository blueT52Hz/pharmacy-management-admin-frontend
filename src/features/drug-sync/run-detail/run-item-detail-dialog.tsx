import { useState } from 'react'
import {
  DRUG_SYNC_ITEM_ACTION_LABELS,
  type DrugSyncRunItem,
} from '@/api/hooks/use-drug-sync'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { changedFieldList, formatChangeValue } from './run-item-changes'

interface Props {
  item: DrugSyncRunItem | null
  onClose: () => void
}

/** Khung chi tiết một thuốc trong đợt: liệt kê đủ cột đã đổi (cũ → mới). */
export function RunItemDetailDialog({ item: itemProp, onClose }: Props) {
  // Giữ item cuối để nội dung không nháy trong animation đóng.
  const [last, setLast] = useState<DrugSyncRunItem | null>(itemProp)
  if (itemProp && itemProp !== last) setLast(itemProp)
  const item = itemProp ?? last
  const fields = item ? changedFieldList(item) : []
  return (
    <Dialog open={!!itemProp} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className='max-h-[85vh] overflow-y-auto sm:max-w-2xl'>
        <DialogHeader className='text-start'>
          <DialogTitle className='break-words'>
            {item?.drug?.name ?? item?.code ?? 'Chi tiết thuốc'}
          </DialogTitle>
          <DialogDescription className='sr-only'>
            Các cột thay đổi của thuốc trong đợt đồng bộ
          </DialogDescription>
        </DialogHeader>
        {item && (
          <div className='space-y-4 text-sm'>
            <dl className='grid grid-cols-[auto_1fr] gap-x-4 gap-y-1'>
              <dt className='text-muted-foreground'>Mã DQG</dt>
              <dd className='font-mono break-all'>{item.code}</dd>
              <dt className='text-muted-foreground'>Số ĐK</dt>
              <dd>{item.drug?.registrationNumber ?? '—'}</dd>
              <dt className='text-muted-foreground'>Kết quả</dt>
              <dd>{DRUG_SYNC_ITEM_ACTION_LABELS[item.action]}</dd>
            </dl>

            <div className='space-y-2'>
              <h4 className='font-semibold'>Cột thay đổi ({fields.length})</h4>
              {fields.length === 0 ? (
                <p className='text-muted-foreground'>
                  {item.changes && item.action === 'UPDATED'
                    ? 'Giá trị trong máy đã trùng nguồn, không cần cập nhật.'
                    : 'Không có cột nào thay đổi.'}
                </p>
              ) : item.changes === null ? (
                <>
                  <ul className='list-disc space-y-0.5 ps-5'>
                    {fields.map((f) => (
                      <li key={f.key}>{f.label}</li>
                    ))}
                  </ul>
                  <p className='text-xs text-muted-foreground'>
                    Đợt đồng bộ cũ chưa lưu giá trị cũ/mới.
                  </p>
                </>
              ) : (
                <ul className='space-y-2'>
                  {fields.map((f) => {
                    const c = item.changes![f.key]
                    return (
                      <li key={f.key} className='rounded-md border p-2.5'>
                        <div className='flex flex-wrap items-center gap-2'>
                          <span className='font-medium'>{f.label}</span>
                          {c.conflict && (
                            <Badge
                              variant='outline'
                              className='border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400'
                            >
                              Xung đột — chưa áp, chờ duyệt
                            </Badge>
                          )}
                        </div>
                        <p className='mt-1 break-words whitespace-pre-wrap'>
                          <span className='text-muted-foreground'>
                            {formatChangeValue(f.key, c.from)}
                          </span>
                          <span className='mx-1.5 text-muted-foreground'>
                            →
                          </span>
                          <span className='font-medium'>
                            {formatChangeValue(f.key, c.to)}
                          </span>
                        </p>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
