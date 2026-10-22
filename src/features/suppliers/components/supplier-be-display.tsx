import type { ReactNode } from 'react'
import { isSupplierFieldMissing } from '@/api/contract/be-missing-fields'
import { illustrativeInt, illustrativePick } from '@/lib/illustrative-values'
import { BeMissing } from '@/components/be-missing'
import { money } from '@/lib/format-money'

/**
 * Hiển thị trường NCC mà BE (`/supplier`) chưa có: giá trị minh hoạ tất định, bọc `BeMissing` (đỏ, gạch ngang).
 * Chỉ tác dụng khi `supplier` chạy thật; mock toàn phần dùng giá trị thật của mock như cũ.
 */

const GROUPS = ['Nhà thuốc', 'Phân phối dược', 'Thiết bị y tế', 'Thực phẩm chức năng'] as const
const CREATORS = ['Nguyễn Văn An', 'Trần Thị Bình', 'Lê Minh Châu'] as const

/** Tiêu đề giải thích dòng tổng của chế độ BE (R10). */
export const PAGE_TOTAL_TITLE = 'BE chưa có tổng toàn bộ — đang hiện tổng của trang này'

export const illustrativePurchase = (id: string) => illustrativeInt(`sup:${id}:purchase`, 5, 200) * 1_000_000
export const illustrativeDebt = (id: string) => illustrativeInt(`sup:${id}:debt`, 0, 40) * 500_000

export const illustrativeGroupName = (id: string) => illustrativePick(`sup:${id}:group`, GROUPS)

/** Nhóm NCC: BE chưa có → tên nhóm minh hoạ. */
export function SupplierGroupText({ id, name }: { id: string; name: string | null }) {
  if (!isSupplierFieldMissing('groupName')) return <>{name || <span className='text-muted-foreground'>—</span>}</>
  return <BeMissing>{illustrativeGroupName(id)}</BeMissing>
}

/** Tên người tạo: BE chỉ có id → tên minh hoạ. */
export function SupplierCreatorText({ id, name }: { id: string; name: string }) {
  if (!isSupplierFieldMissing('createdByName')) return <>{name || '—'}</>
  return <BeMissing>{illustrativePick(`sup:${id}:creator`, CREATORS)}</BeMissing>
}

/** Tổng mua / Nợ trong bảng: thiếu phiếu nhập BE → số minh hoạ đỏ; có phiếu BE → số thật. */
export function SupplierMoneyCell({ id, field, value }: { id: string; field: 'totalPurchase' | 'currentDebt'; value: number }) {
  if (!isSupplierFieldMissing(field)) return <span className='tabular-nums'>{money(value)}</span>
  const v = field === 'totalPurchase' ? illustrativePurchase(id) : illustrativeDebt(id)
  return <BeMissing className='tabular-nums'>{money(v)}</BeMissing>
}

/** Dòng tổng đầu bảng ở chế độ BE: tổng của trang (không phải toàn bộ) nên luôn bọc đỏ + giải thích. */
export function SupplierPageTotal({ children }: { children: ReactNode }) {
  return <span className='text-destructive line-through' title={PAGE_TOTAL_TITLE}>{children}</span>
}
