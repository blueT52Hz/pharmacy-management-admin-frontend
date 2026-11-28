import { useState } from 'react'
import type { DrugBrief, DuplicateResolution } from '@/api/contract'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import type { RegistrationDuplicateError } from './registration-duplicate-error'

/** Một dòng mô tả thuốc: tên · mã, hàm lượng, hãng. */
function DrugBriefText({ drug }: { drug: DrugBrief }) {
  const extra = [drug.strength, drug.manufacturerName].filter(Boolean).join(' - ')
  return (
    <div className='min-w-0'>
      <p className='text-sm font-medium'>
        {drug.name} <span className='text-muted-foreground font-mono text-xs'>{drug.code}</span>
      </p>
      {extra && <p className='text-muted-foreground text-xs'>{extra}</p>}
    </div>
  )
}

/** Thân modal; dựng lại theo lỗi (key ở ngoài) để lựa chọn cũ không sót sang lỗi mới. */
function DuplicateBody({ error, pending, onResolve, onCancel }: Props & { error: RegistrationDuplicateError }) {
  const [picked, setPicked] = useState<string | undefined>(
    error.code === 'DRUG_REGISTRATION_DUPLICATE_DQG' && error.drugs.length === 1 ? error.drugs[0].id : undefined
  )
  const isDqg = error.code === 'DRUG_REGISTRATION_DUPLICATE_DQG'
  const resolve = () => {
    if (error.code === 'DRUG_REGISTRATION_DUPLICATE_DQG') {
      if (picked) onResolve({ type: 'LINK_DQG', drugId: picked })
    } else onResolve({ type: 'OVERWRITE_MANUAL', drugId: error.drug.id })
  }
  return (
    <>
      <DialogHeader>
        <DialogTitle>Số đăng ký đã có trong danh mục thuốc</DialogTitle>
        <DialogDescription>
          {isDqg
            ? 'Chọn thuốc của CSDL Dược quốc gia để liên kết. Sản phẩm dùng thông tin của thuốc này; thông tin thuốc trên form không được lưu.'
            : 'Đã có thuốc nhập tay cùng số đăng ký. Ghi đè sẽ cập nhật thuốc này theo thông tin trên form và gắn sản phẩm vào nó.'}
        </DialogDescription>
      </DialogHeader>
      {error.code === 'DRUG_REGISTRATION_DUPLICATE_DQG' ? (
        <RadioGroup value={picked ?? ''} onValueChange={setPicked} className='max-h-72 gap-2 overflow-y-auto'>
          {error.drugs.map((drug) => (
            <label
              key={drug.id}
              className='has-[[data-state=checked]]:border-primary flex cursor-pointer items-start gap-3 rounded-md border p-3'
            >
              <RadioGroupItem value={drug.id} className='mt-0.5' aria-label={drug.name} />
              <DrugBriefText drug={drug} />
            </label>
          ))}
        </RadioGroup>
      ) : (
        <div className='space-y-1 rounded-md border p-3'>
          <DrugBriefText drug={error.drug} />
          <p className='text-xs text-amber-600'>Thuốc này đang dùng cho {error.drug.productCount} sản phẩm.</p>
        </div>
      )}
      <DialogFooter>
        <Button type='button' variant='outline' onClick={onCancel} disabled={pending}>Huỷ</Button>
        <Button type='button' onClick={resolve} disabled={pending || (isDqg && !picked)}>
          {isDqg ? 'Liên kết' : 'Ghi đè'}
        </Button>
      </DialogFooter>
    </>
  )
}

type Props = {
  /** Lỗi trùng số đăng ký đang chờ xử lý; null = đóng modal. */
  error: RegistrationDuplicateError | null
  /** Đang gửi lại kèm `resolution`: khoá nút, không đóng được. */
  pending?: boolean
  /** "Liên kết" (LINK_DQG, thuốc DQG đã chọn) hoặc "Ghi đè" (OVERWRITE_MANUAL); caller gửi lại kèm `resolution`. */
  onResolve: (resolution: DuplicateResolution) => void
  /** "Huỷ" hoặc đóng modal: quay về form. */
  onCancel: () => void
}

/** Modal trùng số đăng ký (1616 / 1617) khi lưu thuốc nhập tay: dùng cho tạo từ bản nháp và sửa thuốc nhập tay. */
export function RegistrationDuplicateDialog({ error, pending, onResolve, onCancel }: Props) {
  const key = error
    ? error.code === 'DRUG_REGISTRATION_DUPLICATE_DQG' ? error.drugs.map((d) => d.id).join() : error.drug.id
    : 'none'
  return (
    <Dialog open={error !== null} onOpenChange={(open) => { if (!open && !pending) onCancel() }}>
      <DialogContent className='sm:max-w-lg'>
        {error && (
          <DuplicateBody key={key} error={error} pending={pending} onResolve={onResolve} onCancel={onCancel} />
        )}
      </DialogContent>
    </Dialog>
  )
}
