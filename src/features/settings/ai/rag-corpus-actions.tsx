import { useState } from 'react'
import { toast } from 'sonner'
import { useRebuildRagCorpus } from '@/api/hooks/use-rag-corpus'
import { getApiError } from '@/lib/get-api-error'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/confirm-dialog'

/** Hành động (không phải thiết lập): bấm được ngay, không phụ thuộc chế độ sửa của trang. */
export function RagCorpusActions() {
  const [confirming, setConfirming] = useState(false)
  const { mutate, isPending } = useRebuildRagCorpus()

  const rebuild = (full: boolean) =>
    mutate(
      { full },
      {
        onSuccess: () => {
          setConfirming(false)
          toast.success('Đã gửi yêu cầu cập nhật')
        },
        onError: (error) => toast.error(getApiError(error)?.message ?? 'Không gửi được yêu cầu cập nhật'),
      }
    )

  return (
    <div className='col-span-full flex flex-wrap gap-2'>
      <Button type='button' size='sm' disabled={isPending} onClick={() => rebuild(false)}>
        Cập nhật kiến thức chatbot
      </Button>
      <Button type='button' size='sm' variant='outline' disabled={isPending} onClick={() => setConfirming(true)}>
        Build lại toàn bộ
      </Button>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title='Build lại toàn bộ kiến thức chatbot?'
        desc='Hệ thống dựng lại toàn bộ chỉ mục, có thể mất nhiều giờ. Chatbot vẫn dùng phiên bản hiện tại cho tới khi xong.'
        confirmText='Build lại toàn bộ'
        destructive
        isLoading={isPending}
        handleConfirm={() => rebuild(true)}
        className='sm:max-w-sm'
      />
    </div>
  )
}
