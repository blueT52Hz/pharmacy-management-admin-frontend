import { CalendarDays, Cross, Info } from 'lucide-react'
import type { PublicGuidanceView } from '@/api/contract'
import { formatVnDate } from '@/lib/vn-time'
import { GuidanceDrugCard } from './guidance-drug-card'

/**
 * Nội dung hướng dẫn dùng thuốc cho khách. Dùng chung cho trang công khai và trang xem trước của nhân viên.
 */
export function GuidanceView({ view }: { view: PublicGuidanceView }) {
  const hasWarnings = view.items.some(
    (item) =>
      item.pairInteractions.length ||
      item.diseaseWarnings.length ||
      item.foodWarnings.length
  )

  return (
    <main className='to-96 min-h-dvh bg-[#f4f6f8] bg-linear-to-b from-[#e6f1ff] to-[#f4f6f8] font-manrope text-base wrap-anywhere text-slate-900'>
      <div className='mx-auto max-w-3xl px-3 pt-6 pb-24 sm:px-6 sm:pt-10'>
        <header className='px-1 sm:px-0'>
          <div className='flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-sm'>
            <p className='flex items-center gap-2 font-bold text-[#002957]'>
              <span className='grid size-8 shrink-0 place-items-center rounded-xl bg-[#006fff]'>
                <Cross aria-hidden className='size-4 fill-white text-white' />
              </span>
              {view.branchName}
            </p>
            {view.soldAt && (
              <p className='flex items-center gap-1.5 font-medium text-slate-600 tabular-nums'>
                <CalendarDays aria-hidden className='size-4' />
                {formatVnDate(view.soldAt)}
              </p>
            )}
          </div>
          <h1 className='mt-4 text-[clamp(1.4rem,6.6vw,2rem)] leading-tight font-extrabold tracking-tight text-balance text-[#002957]'>
            Hướng dẫn dùng thuốc
          </h1>
        </header>

        {view.sellerNote && (
          <section className='mt-6 border-s-2 border-[#0059cc] ps-4'>
            <h2 className='font-bold text-[#002957]'>Nhà thuốc dặn bạn</h2>
            <p className='mt-1 text-lg leading-relaxed whitespace-pre-line'>
              {view.sellerNote}
            </p>
          </section>
        )}

        {view.items.length === 0 && (
          <p className='mt-6'>Đơn này chưa có nội dung hướng dẫn.</p>
        )}
        <div className='mt-5 space-y-6 sm:mt-7'>
          {view.items.map((item, i) => (
            <GuidanceDrugCard key={i} item={item} />
          ))}
        </div>

        <footer className='mt-6 flex items-start gap-2 px-1 text-sm leading-relaxed text-slate-600'>
          <Info aria-hidden className='mt-1 size-4 shrink-0' />
          <div className='space-y-2'>
            <p>{view.disclaimer}</p>
            {hasWarnings && (
              <p>Nguồn tham khảo (tiếng Anh), nội dung giữ nguyên văn.</p>
            )}
          </div>
        </footer>
      </div>
    </main>
  )
}
