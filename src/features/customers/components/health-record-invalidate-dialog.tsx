import { useState } from 'react'
import { toast } from 'sonner'
import { HEALTH_REASON_MAX, type HealthRecord } from '@/api/contract'
import { useInvalidateHealthRecord } from '@/api/hooks/use-health-records'
import { getApiError } from '@/lib/get-api-error'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { ConfirmDialog } from '@/components/confirm-dialog'

/** Hộp nhỏ đánh dấu bản bệnh sử "không còn đúng": lý do bắt buộc (tối đa 300), nội dung bản không đổi. */
export function HealthRecordInvalidateDialog({ record, onClose }: { record: HealthRecord | null; onClose: () => void }) {
  const [reason, setReason] = useState('')
  const [touched, setTouched] = useState(false)
  const invalidate = useInvalidateHealthRecord()
  const empty = reason.trim() === ''

  const close = () => {
    setReason('')
    setTouched(false)
    onClose()
  }

  const confirm = async () => {
    if (!record) return
    if (empty) {
      setTouched(true)
      return
    }
    try {
      await invalidate.mutateAsync({ id: record.id, input: { reason } })
      toast.success('Đã đánh dấu bản bệnh sử không còn đúng')
      close()
    } catch (e) {
      const err = getApiError(e)
      // 1903: người khác vừa đánh dấu; danh sách được làm mới ở onSettled của mutation nên đóng hộp.
      if (err?.code === 'HEALTH_RECORD_ALREADY_INVALIDATED') {
        toast.info('Bản bệnh sử này đã được đánh dấu trước đó')
        close()
        return
      }
      toast.error(err?.message ?? 'Không đánh dấu được bản bệnh sử')
    }
  }

  return (
    <ConfirmDialog
      open={record !== null}
      onOpenChange={(o) => !o && !invalidate.isPending && close()}
      title='Đánh dấu "Không còn đúng"'
      desc='Bản bệnh sử vẫn được giữ lại để tra cứu, chỉ hiện mờ kèm lý do. Không thể sửa hay xoá nội dung.'
      confirmText='Đánh dấu'
      isLoading={invalidate.isPending}
      handleConfirm={confirm}
    >
      <div className='space-y-1.5'>
        <Label htmlFor='health-invalid-reason'>Lý do *</Label>
        <Textarea id='health-invalid-reason' rows={3} maxLength={HEALTH_REASON_MAX} value={reason}
          aria-invalid={touched && empty} placeholder='Ví dụ: đã khỏi bệnh, khai nhầm người'
          onChange={(e) => setReason(e.target.value)} />
        {touched && empty && <p className='text-destructive text-sm'>Nhập lý do</p>}
      </div>
    </ConfirmDialog>
  )
}
