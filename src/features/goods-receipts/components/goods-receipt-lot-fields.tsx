import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { dateIssue, type LineDraft } from './goods-receipt-line-rules'

type Props = {
  line: LineDraft
  disabled?: boolean
  onPatch: (next: Partial<LineDraft>) => void
}

/** Ba ô Số lô / NSX / HSD — chỉ render cho hàng quản lý theo lô. */
export function GoodsReceiptLotFields({ line, disabled, onPatch }: Props) {
  return (
    <>
      <div className='w-36'>
        <Label>Số lô</Label>
        <Input
          value={line.lotNumber}
          disabled={disabled}
          onChange={(e) => onPatch({ lotNumber: e.target.value })}
        />
      </div>
      <div className='w-40'>
        <Label>NSX</Label>
        <Input
          type='date'
          value={line.mfgDate}
          disabled={disabled}
          onChange={(e) => onPatch({ mfgDate: e.target.value })}
        />
      </div>
      <div className='w-40'>
        <Label>HSD</Label>
        <Input
          type='date'
          value={line.expDate}
          disabled={disabled}
          aria-invalid={!disabled && !!dateIssue(line)}
          onChange={(e) => onPatch({ expDate: e.target.value })}
        />
      </div>
    </>
  )
}
