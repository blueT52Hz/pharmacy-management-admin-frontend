import { useRef } from 'react'
import { ImagePlus, X } from 'lucide-react'
import { toast } from 'sonner'
import { MAX_DRUG_IMAGE_BYTES, MAX_DRUG_IMAGES } from '@/api/contract'
import { FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import type { DrugForm } from './drug-form-inputs'

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error ?? new Error('Không đọc được ảnh'))
    reader.readAsDataURL(file)
  })
}

/** Lưới ảnh (≤5, ≤2MB/ảnh). Chặn ảnh lớn TRƯỚC khi đọc để không nạp file nặng vào RAM. */
export function DrugFormImageField({ form }: { form: DrugForm }) {
  const inputRef = useRef<HTMLInputElement>(null)
  const images = form.watch('images')

  const setImages = (next: string[]) => {
    // Bỏ lỗi server cũ (TOO_MANY_IMAGES/IMAGE_TOO_LARGE) khi người dùng sửa lại ảnh.
    form.clearErrors('images')
    form.setValue('images', next, { shouldDirty: true, shouldValidate: form.formState.isSubmitted })
  }

  const onFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return
    const room = MAX_DRUG_IMAGES - form.getValues('images').length
    const picked = Array.from(files)
    if (picked.length > room) {
      toast.warning(`Tối đa ${MAX_DRUG_IMAGES} ảnh — bỏ qua ${picked.length - Math.max(room, 0)} ảnh`)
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
          <FormLabel>Hình ảnh ({images.length}/{MAX_DRUG_IMAGES}, mỗi ảnh ≤ 2MB)</FormLabel>
          <div className='flex flex-wrap gap-2'>
            {images.map((src, i) => (
              <div key={i} className='relative size-20 overflow-hidden rounded-md border'>
                <img src={src} alt={`Ảnh ${i + 1}`} className='size-full object-cover' />
                <button
                  type='button'
                  aria-label={`Xoá ảnh ${i + 1}`}
                  className='bg-background/80 absolute end-1 top-1 rounded-full p-0.5'
                  onClick={() => setImages(images.filter((_, k) => k !== i))}
                >
                  <X className='size-3' />
                </button>
              </div>
            ))}
            {images.length < MAX_DRUG_IMAGES && (
              <button
                type='button'
                className='text-muted-foreground hover:bg-muted flex size-20 flex-col items-center justify-center gap-1 rounded-md border border-dashed text-xs'
                onClick={() => inputRef.current?.click()}
              >
                <ImagePlus className='size-5' />
                Thêm ảnh
              </button>
            )}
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
