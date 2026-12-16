import { useEffect } from 'react'
import { usePublicGuidance } from '@/api/hooks/use-order-guidance'
import { GuidanceView } from './components/guidance-view'

/** Trang công khai khách quét QR trên hoá đơn: không đăng nhập, không sidebar, không cho công cụ tìm kiếm lập chỉ mục. */
export function GuidancePage({ token }: { token: string }) {
  const { data, isPending, isError } = usePublicGuidance(token)

  useEffect(() => {
    const meta = document.createElement('meta')
    meta.name = 'robots'
    meta.content = 'noindex'
    document.head.appendChild(meta)
    return () => {
      document.head.removeChild(meta)
    }
  }, [])

  if (isPending) {
    // Khung xương đúng hình trang thật: tiêu đề, tên thuốc, liều dùng.
    return (
      <div role='status' className='min-h-dvh bg-white'>
        <span className='sr-only'>Đang tải hướng dẫn...</span>
        <div className='mx-auto max-w-[560px] animate-pulse px-5 pt-8'>
          <div className='h-7 w-64 rounded-md bg-slate-200' />
          <div className='mt-3 h-4 w-44 rounded-md bg-slate-100' />
          <div className='mt-10 h-6 w-40 rounded-md bg-slate-200' />
          <div className='mt-4 h-24 rounded-xl bg-slate-100' />
        </div>
      </div>
    )
  }
  if (isError || !data) {
    return (
      <div className='min-h-dvh bg-white px-5 pt-16 font-manrope text-slate-900'>
        <div className='mx-auto max-w-[420px] text-center'>
          <h1 className='text-lg font-bold'>Không tìm thấy hướng dẫn</h1>
          <p className='mt-2 leading-relaxed text-slate-600'>
            Liên kết không đúng hoặc nhà thuốc đã tắt hướng dẫn này. Vui lòng hỏi dược sĩ.
          </p>
        </div>
      </div>
    )
  }
  return <GuidanceView view={data} />
}
