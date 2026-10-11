import { Plus } from 'lucide-react'
import type { DrugWithUnits } from '@/api/contract'
import { Button } from '@/components/ui/button'
import { TransferLineRow } from './transfer-line-row'
import { emptyLine, lineIssue, type LineDraft } from './transfer-line-rules'

type Props = {
  value: LineDraft[]
  onChange: (lines: LineDraft[]) => void
  fromBranchId: string
  drugs: DrugWithUnits[]
  showAllErrors?: boolean
  disabled?: boolean
}

/**
 * Chọn lô TAY (không ép FEFO): điều chuyển thường để đẩy lô cận hạn sang chi
 * nhánh bán chạy hơn. Nút "Gợi ý theo FEFO" chỉ là đường tắt cho hàng thường.
 */
export function TransferLineEditor({
  value,
  onChange,
  fromBranchId,
  drugs,
  showAllErrors,
  disabled,
}: Props) {
  const patch = (index: number, next: Partial<LineDraft>) =>
    onChange(value.map((l, i) => (i === index ? { ...l, ...next } : l)))

  // Hai dòng cùng lô không được cùng "thấy" đủ tồn.
  const usedByOthers = (index: number) => (lotId: string) =>
    value.reduce(
      (sum, l, i) => (i !== index && l.lotId === lotId ? sum + l.qtyInBase : sum),
      0
    )

  return (
    <div className='space-y-3'>
      {value.map((line, index) => (
        <TransferLineRow
          key={index}
          line={line}
          fromBranchId={fromBranchId}
          drugs={drugs}
          usedByOthers={usedByOthers(index)}
          onPatch={(next) => patch(index, next)}
          onRemove={() => onChange(value.filter((_, i) => i !== index))}
          canRemove={value.length > 1}
          showMissing={!!showAllErrors}
          missingIssue={lineIssue(line)}
          disabled={disabled}
        />
      ))}
      {!disabled && (
        <Button
          type='button'
          variant='outline'
          size='sm'
          onClick={() => onChange([...value, emptyLine()])}
        >
          <Plus className='size-4' /> Thêm dòng
        </Button>
      )}
    </div>
  )
}
