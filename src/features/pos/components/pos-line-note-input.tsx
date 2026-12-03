import { Pencil } from 'lucide-react'
import { useCartStore } from '@/stores/cart-store'

/** Ô ghi chú của một dòng giỏ, luôn hiện để gõ thẳng. */
export function PosLineNoteInput({ index, disabled }: { index: number; disabled?: boolean }) {
  const note = useCartStore((s) => s.lines[index]?.note)
  const updateLine = useCartStore((s) => s.updateLine)
  return (
    <label className='text-muted-foreground focus-within:border-primary flex w-full max-w-sm items-center gap-1.5 border-b border-transparent hover:border-input'>
      <Pencil className='size-3.5 shrink-0' aria-hidden />
      <input aria-label='Ghi chú dòng hàng' placeholder='Ghi chú...' value={note ?? ''} disabled={disabled}
        onChange={(e) => updateLine(index, { note: e.target.value || undefined })}
        className='placeholder:text-muted-foreground/70 h-7 min-w-0 flex-1 bg-transparent text-xs italic outline-none' />
    </label>
  )
}
