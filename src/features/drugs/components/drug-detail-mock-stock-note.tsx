import type { ReactNode } from 'react'
import { isProductFromBe } from '@/api/contract/be-missing-fields'

/**
 * Bọc nội dung tab kho (thẻ kho, tồn theo chi nhánh, lô): chế độ BE thêm một dòng ghi chú ở đầu vì
 * kho vẫn là dữ liệu mock sinh từ cầu nối — tránh nhầm với dữ liệu thật. Mock toàn phần: không đổi gì.
 */
export function DrugStockMockNote({ children }: { children: ReactNode }) {
  if (!isProductFromBe()) return <>{children}</>
  return (
    <div className='space-y-2'>
      <p className='text-muted-foreground text-xs'>Dữ liệu kho minh hoạ (mock) — BE chưa tích hợp kho</p>
      {children}
    </div>
  )
}
