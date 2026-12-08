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

  if (isPending) return <p className='p-6 text-center text-slate-600'>Đang tải hướng dẫn...</p>
  if (isError || !data) {
    return (
      <div className='mx-auto max-w-[480px] p-6 text-center'>
        <h1 className='text-lg font-semibold'>Không tìm thấy hướng dẫn</h1>
        <p className='mt-2 text-sm text-slate-600'>
          Liên kết không đúng hoặc nhà thuốc đã tắt hướng dẫn này. Vui lòng hỏi dược sĩ.
        </p>
      </div>
    )
  }
  return <GuidanceView view={data} />
}
