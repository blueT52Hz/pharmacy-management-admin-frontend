import type { SalePrescription } from '@/api/contract'
import { useCartStore } from '@/stores/cart-store'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

const EMPTY: SalePrescription = { doctorName: '' }

/** Ô tích "Bán thuốc theo đơn" của KiotViet nhà thuốc + thông tin đơn ghi vào hoá đơn. */
export function PosPrescriptionFields({ disabled }: { disabled?: boolean }) {
  const prescription = useCartStore((s) => s.prescription)
  const setPrescription = useCartStore((s) => s.setPrescription)
  const patch = (p: Partial<SalePrescription>) =>
    setPrescription({ ...(prescription ?? EMPTY), ...p })
  // Ô trống gửi undefined, không gửi chuỗi rỗng lên server.
  const text = (v: string) => (v.trim() ? v : undefined)

  return (
    <div className='space-y-2'>
      <div className='flex items-center gap-2'>
        <Checkbox
          id='pos-rx-sale'
          checked={!!prescription}
          disabled={disabled}
          onCheckedChange={(v) => setPrescription(v ? EMPTY : undefined)}
        />
        <Label htmlFor='pos-rx-sale' className='font-normal'>Bán thuốc theo đơn</Label>
      </div>
      {prescription && (
        <div className='grid grid-cols-2 gap-2 rounded-md border p-2'>
          <Input
            className='h-8'
            placeholder='Mã đơn thuốc'
            value={prescription.code ?? ''}
            disabled={disabled}
            onChange={(e) => patch({ code: text(e.target.value) })}
          />
          <Input
            className='h-8'
            type='date'
            aria-label='Ngày kê đơn'
            value={prescription.prescribedAt ?? ''}
            disabled={disabled}
            onChange={(e) => patch({ prescribedAt: text(e.target.value) })}
          />
          <Input
            className='h-8'
            placeholder='Bác sĩ kê đơn *'
            value={prescription.doctorName}
            disabled={disabled}
            onChange={(e) => patch({ doctorName: e.target.value })}
          />
          <Input
            className='h-8'
            placeholder='Cơ sở khám bệnh'
            value={prescription.facility ?? ''}
            disabled={disabled}
            onChange={(e) => patch({ facility: text(e.target.value) })}
          />
          <Input
            className='col-span-2 h-8'
            placeholder='Chẩn đoán'
            value={prescription.diagnosis ?? ''}
            disabled={disabled}
            onChange={(e) => patch({ diagnosis: text(e.target.value) })}
          />
        </div>
      )}
    </div>
  )
}
