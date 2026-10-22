import type { ReactNode } from 'react'
import { isProductFromBe } from '@/api/contract/be-missing-fields'
import { isRealDomain } from '@/api/real-domains'

/**
 * Bọc nội dung tab kho (thẻ kho, tồn theo chi nhánh, lô): chế độ BE thêm một dòng ghi chú ở đầu vì
 * kho vẫn là dữ liệu mock — tránh nhầm với dữ liệu thật. Khi `goods-receipt` thật, tồn được nạp từ BE lúc
 * đăng nhập (cầu nối kho) rồi chịu thao tác mock trong phiên. Mock toàn phần: không đổi gì.
 */
export function DrugStockMockNote({ children }: { children: ReactNode }) {
  if (!isProductFromBe()) return <>{children}</>
  const note = isRealDomain('stock')
    ? 'Số liệu đọc trực tiếp từ BE'
    : isRealDomain('goods-receipt')
      ? 'Tồn kho nạp từ BE lúc đăng nhập + thao tác mock trong phiên'
      : 'Dữ liệu kho minh hoạ (mock) — BE chưa tích hợp kho'
  return (
    <div className='space-y-2'>
      <p className='text-muted-foreground text-xs'>{note}</p>
      {children}
    </div>
  )
}
