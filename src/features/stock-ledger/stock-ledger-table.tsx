import { LedgerDocumentsList } from '@/components/stock-ledger/ledger-documents-list'
import { StockMovementsList } from '@/components/stock-ledger/stock-movements-list'
import type { LedgerProduct } from './ledger-product-picker'

export interface StockLedgerTableProps {
  /** undefined = tất cả chi nhánh. */
  branchId?: string
  /** Có hàng → thẻ kho từng bút toán; không có → gom theo phiếu. */
  product: LedgerProduct | null
  /** Enum loại hiển thị BE (IMPORT, STOCK_TAKE, INTERNAL_USE…). */
  type?: string
  refType?: string
  fromDate?: string
  toDate?: string
  /** Đang có bộ lọc nào đó (để chọn câu khi rỗng). */
  filtered: boolean
}

/**
 * Bảng của màn Sổ kho, tự chọn chế độ theo bộ lọc hàng: không lọc hàng → mỗi phiếu một dòng (có chi tiết + Liên thông);
 * lọc MỘT hàng → thẻ kho từng giao dịch (Tồn lô sau / Tồn thuốc sau). Dòng ghi chú đầu khung cho biết đang xem dạng nào.
 */
export function StockLedgerTable({
  branchId,
  product,
  type,
  refType,
  fromDate,
  toDate,
  filtered,
}: StockLedgerTableProps) {
  return (
    <div
      data-tour='stock-ledger-table'
      className='overflow-x-auto rounded-md border p-2'
    >
      <p
        data-testid='stock-ledger-mode'
        className='mb-2 px-2 text-xs text-muted-foreground'
      >
        {product
          ? `Đang xem thẻ kho của ${product.code} — từng giao dịch.`
          : 'Đang xem theo phiếu — mỗi phiếu một dòng.'}
      </p>
      {product ? (
        <StockMovementsList
          branchId={branchId}
          productId={product.id}
          type={type}
          refType={refType}
          fromDate={fromDate}
          toDate={toDate}
          hideProduct
          productBalance
          emptyText={
            filtered
              ? 'Không có giao dịch nào khớp bộ lọc'
              : 'Chưa có giao dịch kho'
          }
        />
      ) : (
        <LedgerDocumentsList
          // Đổi bộ lọc → dựng lại để đóng mọi phiếu đang mở.
          key={`${branchId ?? ''}|${type ?? ''}|${refType ?? ''}|${fromDate ?? ''}|${toDate ?? ''}`}
          filter={{ branchId, type, refType, fromDate, toDate }}
          emptyText={
            filtered
              ? 'Không có phiếu nào khớp bộ lọc'
              : 'Chưa có giao dịch kho'
          }
        />
      )}
    </div>
  )
}
