import { describe, expect, it } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './dialog'
import { Popover, PopoverContent, PopoverTrigger } from './popover'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from './sheet'

/**
 * Danh sách dài trong popover (combobox chọn hàng…) phải lăn chuột được, kể cả khi popover nằm trong Sheet/Dialog
 * (lớp này khoá cuộn cả trang; trước đây chặn luôn wheel trên danh sách portal ra <body>).
 * Style inline vì CSS Tailwind không áp trong môi trường test.
 */
function LongList() {
  return (
    <Popover>
      <PopoverTrigger>mở</PopoverTrigger>
      <PopoverContent>
        <div data-testid='list' style={{ maxHeight: 160, overflowY: 'auto' }}>
          {Array.from({ length: 50 }, (_, i) => (
            <div key={i} style={{ height: 32 }}>Hàng {i}</div>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  )
}

/** true = trình duyệt bị chặn cuộn (preventDefault). */
async function wheelBlocked() {
  await userEvent.click(document.querySelector('[data-slot=popover-trigger]')!)
  const item = document.querySelector('[data-testid=list]')!.firstElementChild!
  const ev = new WheelEvent('wheel', { deltaY: 100, bubbles: true, cancelable: true })
  item.dispatchEvent(ev)
  return ev.defaultPrevented
}

describe('Popover lăn chuột', () => {
  it('ngoài Sheet/Dialog', async () => {
    await render(<LongList />)
    expect(await wheelBlocked()).toBe(false)
  })

  it('trong Sheet', async () => {
    await render(
      <Sheet open>
        <SheetContent>
          <SheetTitle>t</SheetTitle>
          <SheetDescription>d</SheetDescription>
          <LongList />
        </SheetContent>
      </Sheet>
    )
    expect(await wheelBlocked()).toBe(false)
  })

  it('trong Dialog', async () => {
    await render(
      <Dialog open>
        <DialogContent>
          <DialogTitle>t</DialogTitle>
          <DialogDescription>d</DialogDescription>
          <LongList />
        </DialogContent>
      </Dialog>
    )
    expect(await wheelBlocked()).toBe(false)
  })
})
