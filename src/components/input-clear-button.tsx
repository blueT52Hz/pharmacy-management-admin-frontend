import { useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'

/**
 * Bọc ô nhập, thêm nút X bên phải khi ô có chữ. `render` nhận ref để gắn vào <input>;
 * bấm X → `onClear()` rồi focus lại ô. Nút không vào thứ tự Tab (tabIndex -1), nhãn "Xoá".
 */
export function InputClearButton({ show, onClear, render }: {
  show: boolean
  onClear: () => void
  render: (ref: React.RefObject<HTMLInputElement | null>) => ReactNode
}) {
  const ref = useRef<HTMLInputElement>(null)
  return (
    <div className='relative w-full'>
      {render(ref)}
      {show && (
        <button
          type='button'
          tabIndex={-1}
          aria-label='Xoá'
          className='text-muted-foreground hover:text-foreground absolute inset-y-0 end-2 my-auto flex size-5 items-center justify-center rounded-sm'
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            onClear()
            ref.current?.focus()
          }}
        >
          <X className='size-3.5' aria-hidden />
        </button>
      )}
    </div>
  )
}
