import { Pill, Trash2, UserRound } from 'lucide-react'
import type { DrugWithUnits } from '@/api/contract'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardAction,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { Textarea } from '@/components/ui/textarea'
import { DrugCombobox } from '@/features/goods-receipts/components/goods-receipt-drug-combobox'

const PATIENT_TEXT_MAX = 500

type Props = {
  drugs: DrugWithUnits[]
  selected: DrugWithUnits[]
  onAdd: (drugId: string) => void
  onRemove: (drugId: string) => void
  onClearDrugs: () => void
  patientText: string
  onPatientTextChange: (text: string) => void
  onSubmit: () => void
  isPending: boolean
}

/** Cột trái: gom toàn bộ đầu vào (thuốc + mô tả bệnh nhân + nút chạy) vào một khối. */
export function InteractionDrugPicker({
  drugs,
  selected,
  onAdd,
  onRemove,
  onClearDrugs,
  patientText,
  onPatientTextChange,
  onSubmit,
  isPending,
}: Props) {
  return (
    <Card className='gap-4 lg:sticky lg:top-20'>
      <CardHeader className='items-center'>
        <CardTitle className='flex items-center gap-2 text-lg'>
          <Pill className='text-muted-foreground size-5' />
          Thuốc cần phân tích
          {selected.length > 0 && (
            <Badge variant='secondary'>{selected.length}</Badge>
          )}
        </CardTitle>
        {selected.length > 1 && (
          <CardAction>
            <Button
              type='button'
              variant='ghost'
              size='sm'
              className='text-muted-foreground h-7 px-2'
              onClick={onClearDrugs}
            >
              Bỏ hết
            </Button>
          </CardAction>
        )}
      </CardHeader>

      <CardContent data-tour='drug-interactions-drugs' className='space-y-3'>
        <DrugCombobox
          drugs={drugs.filter((d) => !selected.some((s) => s.id === d.id))}
          value=''
          onChange={onAdd}
        />

        {selected.length === 0 ? (
          <p className='text-muted-foreground rounded-md border border-dashed px-3 py-6 text-center text-sm'>
            Chưa chọn thuốc nào
          </p>
        ) : (
          <ul className='divide-y rounded-md border'>
            {selected.map((d) => (
              <li
                key={d.id}
                className='flex items-center gap-3 px-4 py-3'
              >
                <div className='min-w-0 flex-1'>
                  <p className='truncate font-medium'>{d.name}</p>
                  <p className='text-muted-foreground truncate text-sm'>
                    {d.code} · {d.genericName} {d.strength}
                  </p>
                </div>
                <Button
                  type='button'
                  variant='ghost'
                  size='icon'
                  className='text-muted-foreground hover:text-destructive size-7 shrink-0'
                  aria-label={`Bỏ ${d.name}`}
                  onClick={() => onRemove(d.id)}
                >
                  <Trash2 className='size-4' />
                </Button>
              </li>
            ))}
          </ul>
        )}

        <Separator />

        <div data-tour='drug-interactions-patient' className='space-y-2'>
          <Label
            htmlFor='patient-text'
            className='flex items-center gap-2 text-sm font-medium'
          >
            <UserRound className='text-muted-foreground size-4' />
            Mô tả bệnh nhân
            <span className='text-muted-foreground font-normal'>
              (không bắt buộc)
            </span>
          </Label>
          <Textarea
            id='patient-text'
            rows={4}
            // Textarea của shadcn dùng field-sizing-content (cao theo nội dung) nên
            // `rows` không có tác dụng, phải đặt chiều cao tối thiểu.
            maxLength={PATIENT_TEXT_MAX}
            value={patientText}
            onChange={(e) => onPatientTextChange(e.target.value)}
            placeholder='Ví dụ: nữ, 45 tuổi, đang có thai, dị ứng tôm và penicillin, cao huyết áp'
            className='min-h-28 resize-none'
          />
          <p className='text-muted-foreground text-xs'>
            Ngăn các ý bằng dấu phẩy. Chỉ dùng cho lần phân tích này, không lưu
            lại.
          </p>
        </div>
      </CardContent>

      <CardFooter>
        <Button
          data-tour='drug-interactions-submit'
          className='w-full'
          disabled={selected.length === 0 || isPending}
          onClick={onSubmit}
        >
          {isPending ? 'Đang phân tích...' : 'Phân tích'}
        </Button>
      </CardFooter>
    </Card>
  )
}
