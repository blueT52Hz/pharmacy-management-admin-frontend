import { useState } from 'react'
import { ChevronDown, ChevronRight, Lock } from 'lucide-react'
import { useCan } from '@/hooks/use-can'
import { Button } from '@/components/ui/button'

/**
 * Payload đã gửi lên DQG, dạng JSON mở rộng được. CHỈ người có `dqg:write` thấy vì
 * payload chứa giá và thuốc kiểm soát; handler cũng không trả field này cho vai
 * khác. Dòng giải thích luôn hiện để người dùng biết vì sao bị giới hạn.
 */
export function DqgPayloadBlock({ payload }: { payload: unknown }) {
  const canView = useCan('dqg:write')
  const [open, setOpen] = useState(false)

  return (
    <section className='space-y-2'>
      <h3 className='text-sm font-semibold'>Payload đã gửi</h3>
      <p className='text-muted-foreground flex items-start gap-1.5 text-xs'>
        <Lock className='mt-0.5 size-3 shrink-0' />
        Chỉ vai trò toàn chuỗi xem được vì payload chứa giá và thông tin
        thuốc kiểm soát.
      </p>
      {canView &&
        (payload === undefined || payload === null ? (
          <p className='text-muted-foreground text-sm'>Chưa có payload hoặc tài khoản không thuộc vai trò toàn chuỗi.</p>
        ) : (
          <>
            <Button
              variant='outline'
              size='sm'
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
            >
              {open ? <ChevronDown className='me-1 size-4' /> : <ChevronRight className='me-1 size-4' />}
              {open ? 'Thu gọn JSON' : 'Mở rộng JSON'}
            </Button>
            {open && (
              <pre className='bg-muted max-h-72 overflow-auto rounded-md p-3 text-xs'>
                {JSON.stringify(payload, null, 2)}
              </pre>
            )}
          </>
        ))}
    </section>
  )
}
