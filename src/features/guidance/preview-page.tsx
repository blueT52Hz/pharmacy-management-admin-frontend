import { useState } from 'react'
import { Eye } from 'lucide-react'
import { GuidanceView } from './components/guidance-view'
import { readGuidancePreview } from './lib/guidance-preview-storage'

/** Trang demo: dựng đúng giao diện khách quét QR, kèm dải báo đây là bản chưa lưu. */
export function GuidancePreviewPage() {
  const [view] = useState(readGuidancePreview)

  if (!view) {
    return (
      <p className='to-96 min-h-dvh bg-[#f4f6f8] bg-linear-to-b from-[#e6f1ff] to-[#f4f6f8] px-6 pt-16 text-center font-manrope text-slate-700'>
        Chưa có bản xem trước. Mở hộp thoại in hoá đơn rồi bấm "Khách sẽ thấy".
      </p>
    )
  }
  return (
    <>
      <p className='bg-[#0059cc] px-4 py-2.5 text-center font-manrope text-sm leading-relaxed text-white'>
        <Eye aria-hidden className='mr-2 inline size-4' />
        <strong>Bản xem trước, chưa lưu.</strong>{' '}
        <span className='block text-balance sm:inline'>
          Khách chỉ thấy nội dung sau khi bạn bấm{' '}
          <strong className='whitespace-nowrap'>In kèm QR</strong>.
        </span>
      </p>
      <GuidanceView view={view} />
    </>
  )
}
