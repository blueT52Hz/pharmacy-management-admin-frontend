import { useState } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { useCanAccessAllBranches } from '@/hooks/use-can'
import { Button } from '@/components/ui/button'

/**
 * Payload đã gửi lên DQG, dạng JSON mở rộng được. Nút hiện với mọi người xem được phiếu, nhưng chỉ người có thẩm quyền
 * (vai trò toàn chuỗi, khớp BE) bấm được: payload chứa giá và thuốc kiểm soát nên BE không trả field này cho vai khác.
 * Người có thẩm quyền mở mà phiếu chưa có payload (chưa gửi / ngoài phạm vi) thì thấy lời giải thích trong phần nội dung.
 */
export function DqgPayloadBlock({ payload }: { payload: unknown }) {
  const authorized = useCanAccessAllBranches()
  const [open, setOpen] = useState(false)
  const empty = payload === undefined || payload === null

  return (
    <section className='space-y-2'>
      <h3 className='text-sm font-semibold'>Payload đã gửi</h3>
      <Button
        variant='outline'
        size='sm'
        disabled={!authorized}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={authorized && open}
        title={authorized ? undefined : 'Chỉ người có thẩm quyền mới xem được Payload'}
      >
        {authorized && open ? <ChevronDown className='me-1 size-4' /> : <ChevronRight className='me-1 size-4' />}
        {authorized && open ? 'Thu gọn JSON' : 'Mở rộng JSON'}
      </Button>
      {!authorized && (
        <p className='text-muted-foreground text-xs'>Chỉ người có thẩm quyền mới xem được Payload.</p>
      )}
      {authorized &&
        open &&
        (empty ? (
          <p className='text-muted-foreground text-sm'>Chưa có payload (phiếu chưa được dựng hoặc ngoài phạm vi liên thông).</p>
        ) : (
          <pre className='bg-muted max-h-72 overflow-auto rounded-md p-3 text-xs'>{JSON.stringify(payload, null, 2)}</pre>
        ))}
    </section>
  )
}
