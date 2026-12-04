import { useEffect, useRef, useState } from 'react'
import { renderAsync } from 'docx-preview'
import { Skeleton } from '@/components/ui/skeleton'

const SAFE_LINK_PROTOCOLS = new Set(['http:', 'https:', 'mailto:'])

/** DOCX do người tải lên: link `javascript:` / `data:` trong file mà bấm được sẽ chạy mã trong phiên của người duyệt. */
function disarmDocxContent(root: HTMLElement) {
  root.querySelectorAll('iframe, script, object, embed').forEach((node) => node.remove())
  root.querySelectorAll('a').forEach((link) => {
    if (!SAFE_LINK_PROTOCOLS.has(link.protocol)) return link.removeAttribute('href')
    link.target = '_blank'
    link.rel = 'noopener noreferrer'
  })
}

/** Vẽ DOCX ngay trong trang bằng `docx-preview`; vẽ lỗi thì báo, người dùng vẫn tải file về được. */
export function LeafletDocxViewer({ blob }: { blob: Blob }) {
  const container = useRef<HTMLDivElement>(null)
  const [state, setState] = useState<'loading' | 'done' | 'failed'>('loading')

  useEffect(() => {
    const target = container.current
    if (!target) return
    let cancelled = false
    // Vẽ vào phần tử rời rồi mới gắn vào, tránh hai lượt vẽ chồng nhau (StrictMode, đổi file).
    const page = document.createElement('div')
    setState('loading')
    // `renderAltChunks` dựng `iframe srcdoc` từ HTML nhúng trong file - chạy script cùng origin, phải tắt.
    renderAsync(blob, page, page, { inWrapper: true, ignoreWidth: true, renderAltChunks: false })
      .then(() => {
        if (cancelled) return
        disarmDocxContent(page)
        target.replaceChildren(page)
        setState('done')
      })
      .catch(() => {
        if (!cancelled) setState('failed')
      })
    return () => {
      cancelled = true
    }
  }, [blob])

  return (
    <>
      {state === 'loading' && <Skeleton className='h-96' />}
      {state === 'failed' && (
        <p role='alert' className='text-destructive text-sm'>Không hiển thị được file DOCX, hãy tải file về để đối chiếu.</p>
      )}
      <div ref={container} className={state === 'done' ? 'overflow-auto rounded-md border bg-white text-black' : 'hidden'} />
    </>
  )
}
