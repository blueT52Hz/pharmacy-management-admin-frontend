import { describe, expect, it } from 'vitest'
import { render } from 'vitest-browser-react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './dialog'
import {
  SCROLL_BODY,
  SCROLL_DIALOG_CONTENT,
  SCROLL_SHEET_CONTENT,
} from './scroll-layout'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from './sheet'

/**
 * Mẫu "đầu/cuối cố định, thân cuộn": phần tử absolute trong thân mà thân không `relative` bám vào khung ngoài,
 * làm khung cuộn theo thân. Các dialog/sheet thật dùng chung hằng trong scroll-layout.ts; test này render
 * DialogContent/SheetContent thật với đúng hằng đó để xoá overflow-hidden/relative là test đỏ.
 */
const cls = (el: Element | null) => (el?.className ?? '').split(/\s+/)

describe('scroll-layout (class sau khi merge)', () => {
  it('DialogContent: overflow-hidden, không còn overflow-y-auto', async () => {
    await render(
      <Dialog open>
        <DialogContent
          className={`${SCROLL_DIALOG_CONTENT} rounded-xl sm:max-w-3xl`}
        >
          <DialogTitle>t</DialogTitle>
          <DialogDescription>d</DialogDescription>
        </DialogContent>
      </Dialog>
    )
    const c = cls(document.querySelector('[data-slot=dialog-content]'))
    expect(c).toContain('overflow-hidden')
    expect(c).not.toContain('overflow-y-auto')
  })
  it('SheetContent: overflow-hidden, không còn overflow-y-auto', async () => {
    await render(
      <Sheet open>
        <SheetContent className={`${SCROLL_SHEET_CONTENT} w-full`}>
          <SheetTitle>t</SheetTitle>
          <SheetDescription>d</SheetDescription>
        </SheetContent>
      </Sheet>
    )
    const c = cls(document.querySelector('[data-slot=sheet-content]'))
    expect(c).toContain('overflow-hidden')
    expect(c).not.toContain('overflow-y-auto')
  })
  it('thân cuộn: relative + overflow-y-auto', () => {
    const c = SCROLL_BODY.split(' ')
    expect(c).toEqual(
      expect.arrayContaining([
        'relative',
        'min-h-0',
        'flex-1',
        'overflow-y-auto',
      ])
    )
  })
})

/** Hành vi CSS (style inline vì Tailwind không áp trong test): thiếu relative thì khung ngoài cuộn theo. */
async function setup(fixed: boolean) {
  await render(
    <Dialog open>
      <DialogContent
        data-testid='content'
        style={{
          position: 'fixed',
          top: 20,
          left: 20,
          width: 400,
          height: 300,
          display: 'flex',
          flexDirection: 'column',
          padding: 0,
          gap: 0,
          overflowY: fixed ? 'hidden' : 'auto',
        }}
      >
        <DialogTitle>Thêm thuốc</DialogTitle>
        <DialogDescription>mô tả</DialogDescription>
        <form
          data-testid='body'
          style={{
            flex: 1,
            minHeight: 0,
            overflowY: 'auto',
            position: fixed ? 'relative' : 'static',
          }}
        >
          <div style={{ height: 1000 }}>nội dung dài</div>
          <span
            style={{ position: 'absolute', bottom: -400, width: 1, height: 1 }}
          />
        </form>
      </DialogContent>
    </Dialog>
  )
  const content = document.querySelector<HTMLElement>('[data-testid=content]')!
  const body = document.querySelector<HTMLElement>('[data-testid=body]')!
  body.scrollTop = body.scrollHeight
  content.scrollTop = content.scrollHeight
  return content
}

describe('modal hai lớp cuộn (hành vi)', () => {
  it('lỗi cũ: phần tử absolute làm DialogContent cuộn được', async () => {
    const c = await setup(false)
    expect(c.scrollHeight).toBeGreaterThan(c.clientHeight)
  })
  it('đã sửa: DialogContent không cuộn, tiêu đề đứng yên', async () => {
    const c = await setup(true)
    expect(c.scrollTop).toBe(0)
    expect(c.scrollHeight).toBeLessThanOrEqual(c.clientHeight)
  })
})
