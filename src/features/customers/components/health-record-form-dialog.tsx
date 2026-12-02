import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import type { HealthRecord } from '@/api/contract'
import { useCreateHealthRecord } from '@/api/hooks/use-health-records'
import { getApiError } from '@/lib/get-api-error'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { HealthConsentField } from './health-consent-field'
import { HealthRecordFields, type HealthRecordValue } from './health-record-fields'
import { healthErrorMessage, needsHealthConsent } from './health-record-utils'

const EMPTY: HealthRecordValue = { forWhom: '', content: '' }

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  customerId: string
  /** SĐT khách để tra cứu tại quầy (khách chưa liên kết chi nhánh). */
  lookupPhone?: string | null
  labels?: string[]
  /** Bệnh sử sẵn có: cho "Chép vào" và để biết khách đã đồng ý chưa. */
  records?: HealthRecord[]
}

/** Khai thêm một bản bệnh sử cho khách. Ô đồng ý chỉ hiện khi khách chưa đồng ý (bản đầu tiên của khách). */
export function HealthRecordFormDialog({ open, onOpenChange, customerId, lookupPhone, labels, records }: Props) {
  const create = useCreateHealthRecord(customerId, lookupPhone)
  const [value, setValue] = useState<HealthRecordValue>(EMPTY)
  const [consent, setConsent] = useState(false)
  const askConsent = needsHealthConsent(records)
  const valid = value.forWhom.trim() !== '' && value.content.trim() !== '' && (!askConsent || consent)

  useEffect(() => {
    if (open) {
      setValue(EMPTY)
      setConsent(false)
    }
  }, [open])

  const submit = async () => {
    try {
      await create.mutateAsync({ ...value, consent: askConsent ? consent : undefined })
      toast.success('Đã lưu bệnh sử')
      onOpenChange(false)
    } catch (e) {
      const err = getApiError(e)
      toast.error(healthErrorMessage(err?.code, err?.message, 'Không lưu được bệnh sử'))
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-lg'>
        <DialogHeader>
          <DialogTitle>Khai bệnh sử</DialogTitle>
          <DialogDescription>Bản đã lưu không sửa hay xoá được; nếu thông tin sai chỉ có thể đánh dấu "Không còn đúng".</DialogDescription>
        </DialogHeader>
        <HealthRecordFields value={value} onChange={setValue} labels={labels} records={records} disabled={create.isPending} />
        {askConsent && <HealthConsentField checked={consent} onChange={setConsent} disabled={create.isPending} />}
        <DialogFooter>
          <Button variant='outline' onClick={() => onOpenChange(false)} disabled={create.isPending}>Huỷ</Button>
          <Button onClick={submit} disabled={!valid || create.isPending}>Lưu</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
