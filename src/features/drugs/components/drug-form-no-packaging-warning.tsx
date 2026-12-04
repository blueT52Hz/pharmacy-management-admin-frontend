import { AlertTriangle } from 'lucide-react'
import { hasNoPackaging, useCatalogDrugDetail } from '@/api/hooks/use-catalog-drugs-be'

/** Câu cảnh báo khi thuốc đã chọn chưa có quy cách đóng gói trên CSDL Dược. */
export const NO_PACKAGING_WARNING =
  'CSDL Dược chưa có quy cách đóng gói cho thuốc này: hàng vẫn lưu và bán bình thường, nhưng dòng của thuốc này sẽ không được gửi lên CSDL Dược cho tới khi CSDL bổ sung.'

/** Không chặn lưu: lấy chi tiết thuốc đã chọn (cả lúc vừa chọn lẫn lúc sửa hàng đã liên kết) và cảnh báo khi không có quy cách. */
export function DrugFormNoPackagingWarning({ drugId }: { drugId: string | undefined }) {
  const { data } = useCatalogDrugDetail(drugId ?? null)
  if (!hasNoPackaging(data)) return null
  return (
    <p role='status' className='flex items-start gap-1.5 text-xs text-amber-600'>
      <AlertTriangle className='mt-0.5 size-3.5 shrink-0' />
      {NO_PACKAGING_WARNING}
    </p>
  )
}
