import { useRef } from 'react'
import { ImageIcon, X } from 'lucide-react'
import { toast } from 'sonner'
import { MAX_DRUG_IMAGE_BYTES, MAX_DRUG_IMAGES } from '@/api/contract'
import { BeMissingNote } from '@/components/be-missing'
import { Button } from '@/components/ui/button'
import { FormField, FormItem, FormMessage } from '@/components/ui/form'
import { isBeMissingName } from './be-missing-field'
import type { DrugForm } from './drug-form-inputs'

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error ?? new Error('Không đọc được ảnh'))
    reader.readAsDataURL(file)
  })
}

/** Nút xoá nhỏ góc trên ảnh. */
function RemoveButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type='button'
      aria-label={label}
      className='bg-background/80 hover:bg-background absolute end-1 top-1 rounded-full p-0.5 shadow-sm'
      onClick={onClick}
    >
      <X className='size-3' />
    </button>
  )
}

/**
 * Khung ảnh như KiotViet: ô lớn (ảnh 1 hoặc nút "Thêm ảnh") + cột 4 ô nhỏ (ảnh 2–5).
 * ≤5 ảnh, ≤2MB/ảnh; chặn ảnh lớn TRƯỚC khi đọc để không nạp file nặng vào RAM.
 */
export function DrugFormImageField({ form }: { form: DrugForm }) {
  const inputRef = useRef<HTMLInputElement>(null)
  const images = form.watch('images')
  // Chế độ BE: BE chỉ nhận URL ảnh, chưa có API tải lên → chỉ xem ảnh có sẵn, khoá thêm/xoá.
  const locked = isBeMissingName('images')
  const full = images.length >= MAX_DRUG_IMAGES || locked

  const setImages = (next: string[]) => {
    // Bỏ lỗi server cũ (TOO_MANY_IMAGES/IMAGE_TOO_LARGE) khi người dùng sửa lại ảnh.
    form.clearErrors('images')
    form.setValue('images', next, { shouldDirty: true, shouldValidate: form.formState.isSubmitted })
  }
  const removeAt = (i: number) => setImages(images.filter((_, k) => k !== i))
  const pick = () => inputRef.current?.click()

  const onFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return
    const room = MAX_DRUG_IMAGES - form.getValues('images').length
    const picked = Array.from(files)
    if (picked.length > room) {
      toast.warning(`Tối đa ${MAX_DRUG_IMAGES} ảnh - bỏ qua ${picked.length - Math.max(room, 0)} ảnh`)
    }
    const accepted: string[] = []
    for (const file of picked.slice(0, Math.max(room, 0))) {
      if (!file.type.startsWith('image/')) {
        toast.error(`"${file.name}" không phải tệp ảnh`)
        continue
      }
      if (file.size > MAX_DRUG_IMAGE_BYTES) {
        toast.error(`"${file.name}" vượt quá 2MB`)
        continue
      }
      try {
        accepted.push(await readAsDataUrl(file))
      } catch {
        toast.error(`Không đọc được ảnh "${file.name}"`)
      }
    }
    if (accepted.length > 0) setImages([...form.getValues('images'), ...accepted])
    if (inputRef.current) inputRef.current.value = ''
  }

  return (
    <FormField
      control={form.control}
      name='images'
      render={() => (
        <FormItem>
          {/* Ô lớn 180px + ô nhỏ 42px, khoảng cách theo KiotViet. */}
          <div className='flex gap-1.5'>
            <div className='bg-muted/60 relative flex size-[180px] flex-col items-center justify-center gap-2 overflow-hidden rounded-[8px] border border-dashed'>
              {images[0] ? (
                <>
                  <img src={images[0]} alt='Ảnh 1' className='size-full object-cover' />
                  {!locked && <RemoveButton label='Xoá ảnh 1' onClick={() => removeAt(0)} />}
                </>
              ) : (
                <>
                  <Button type='button' variant='outline' size='sm' disabled={locked} onClick={pick}>Thêm ảnh</Button>
                  {locked
                    ? <BeMissingNote />
                    : <span className='text-muted-foreground text-xs'>Mỗi ảnh không quá 2 MB</span>}
                </>
              )}
            </div>
            <div className='flex flex-col gap-1'>
              {Array.from({ length: MAX_DRUG_IMAGES - 1 }, (_, k) => k + 1).map((i) =>
                images[i] ? (
                  <div key={i} className='relative size-[42px] overflow-hidden rounded-[6px] border'>
                    <img src={images[i]} alt={`Ảnh ${i + 1}`} className='size-full object-cover' />
                    {!locked && <RemoveButton label={`Xoá ảnh ${i + 1}`} onClick={() => removeAt(i)} />}
                  </div>
                ) : (
                  <button
                    key={i}
                    type='button'
                    aria-label='Thêm ảnh'
                    disabled={full || !images[0]}
                    onClick={pick}
                    className='bg-muted/60 text-muted-foreground hover:bg-muted flex size-[42px] items-center justify-center rounded-[6px] border disabled:pointer-events-none'
                  >
                    <ImageIcon className='size-4' />
                  </button>
                )
              )}
            </div>
          </div>
          <input
            ref={inputRef}
            type='file'
            accept='image/*'
            multiple
            hidden
            onChange={(e) => void onFiles(e.target.files)}
          />
          <FormMessage />
        </FormItem>
      )}
    />
  )
}
