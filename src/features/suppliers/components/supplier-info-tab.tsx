import type { SupplierListItem } from '@/api/contract'
import { useCan } from '@/hooks/use-can'
import { Badge } from '@/components/ui/badge'
import { formatDocDateTime } from '@/components/stock-doc/format-doc-date-time'
import { InfoCard, Row, Stat } from '@/features/drugs/components/drug-detail-info-tab'
import { money } from './suppliers-columns'

/**
 * Tab "Thông tin" — cùng khuôn chi tiết Hàng hóa: tên + trạng thái, dải số liệu chính,
 * rồi các thẻ phụ (Liên hệ, Xuất hóa đơn). Thao tác nằm ở footer của SupplierRowDetail.
 */
export function SupplierInfoTab({ supplier: s }: { supplier: SupplierListItem }) {
  const canSeeDebt = useCan('supplier_debt:view')
  return (
    <div className='space-y-3'>
      <div className='flex flex-wrap items-center gap-2'>
        <h3 className='text-lg font-semibold'>{s.name}</h3>
        {s.isActive ? (
          <Badge variant='outline' className='border-emerald-600 text-emerald-600'>Đang hoạt động</Badge>
        ) : (
          <Badge variant='secondary' className='text-muted-foreground'>Ngừng hoạt động</Badge>
        )}
      </div>
      <dl className='bg-background grid grid-cols-2 gap-x-6 gap-y-2 rounded-lg border p-3 sm:grid-cols-4 xl:grid-cols-7'>
        <Stat label='Mã nhà cung cấp'><span className='font-mono'>{s.code}</span></Stat>
        <Stat label='Điện thoại'>{s.phone}</Stat>
        <Stat label='Email'>{s.email}</Stat>
        <Stat label='Nhóm nhà cung cấp'>{s.groupName}</Stat>
        {/* Nợ = 0 khi user không có quyền xem nợ (server không tính) → ẩn ô. */}
        {canSeeDebt && <Stat label='Nợ cần trả'>{money(s.currentDebt)}</Stat>}
        <Stat label='Tổng mua'>{money(s.totalPurchase)}</Stat>
        <Stat label='Người tạo'>{s.createdByName}</Stat>
      </dl>
      <div className='grid gap-3 md:grid-cols-2'>
        <InfoCard title='Liên hệ'>
          <dl>
            <Row label='Địa chỉ'>{s.address}</Row>
            <Row label='Người liên hệ'>{s.contactPerson}</Row>
            <Row label='Ngày tạo'>{formatDocDateTime(s.createdAt)}</Row>
            <Row label='Ghi chú'>{s.note}</Row>
          </dl>
        </InfoCard>
        <InfoCard title='Thông tin xuất hóa đơn'>
          <dl>
            <Row label='Tên công ty'>{s.companyName}</Row>
            <Row label='Mã số thuế'>{s.taxCode}</Row>
            <Row label='Số CCCD/CMND'>{s.idNumber}</Row>
          </dl>
        </InfoCard>
      </div>
    </div>
  )
}
