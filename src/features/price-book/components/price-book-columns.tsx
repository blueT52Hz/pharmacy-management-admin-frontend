import type { ColumnDef } from '@tanstack/react-table'
import type { PriceBook, PriceRow } from '@/api/contract'
import { PriceCellInput } from './price-cell-input'

const money = (n: number) => new Intl.NumberFormat('vi-VN').format(n)
/** Giá vốn / giá nhập cuối `null` = chưa biết hoặc bị ẩn → "—". */
const moneyOrDash = (n: number | null) => (n === null ? '—' : money(n))
const num = 'text-end tabular-nums'
/** Nền rất nhạt cho cột giá sửa được — tách khỏi cột chỉ xem (Giá vốn, Giá nhập cuối). */
const editableTd = 'bg-muted/30'

export type PriceCommit = {
  general: (row: PriceRow, price: number) => Promise<void>
  book: (bookId: string, row: PriceRow, price: number | null) => Promise<void>
}

type CellOpts = { placeholder?: number; allowEmpty: boolean; editable: boolean; onCommit: (p: number | null) => Promise<void> }

/** Cột cố định + cột Bảng giá chung (nếu đang chọn) + 1 cột cho mỗi bảng riêng đang chọn. */
export function buildPriceColumns(
  books: PriceBook[],
  showGeneral: boolean,
  canEdit: boolean,
  /** Giá chung chỉ user toàn chuỗi sửa được khi chạy BE (D5); mock: bằng canEdit. */
  canEditGeneral: boolean,
  commit: PriceCommit,
  /** Không có quyền xem giá vốn (D5): BE trả null → bỏ hai cột Giá vốn, Giá nhập cuối. */
  seeCost = true
): ColumnDef<PriceRow>[] {
  const priceCell = (row: PriceRow, value: number | null, opts: CellOpts) => {
    // Giá vốn 0 (chưa nhập lần nào) thì không cảnh báo — chưa có mốc so sánh.
    // Giá vốn chưa biết (null) cũng không cảnh báo.
    const belowCost = value !== null && row.avgCost !== null && row.avgCost > 0 && value < row.avgCost
    if (!opts.editable) {
      return (
        <span
          title={belowCost ? 'Thấp hơn giá vốn' : undefined}
          className={belowCost ? 'text-destructive' : value === null ? 'text-muted-foreground/60' : undefined}
        >
          {value === null ? '—' : money(value)}
        </span>
      )
    }
    return (
      <PriceCellInput
        value={value}
        placeholder={opts.placeholder}
        allowEmpty={opts.allowEmpty}
        belowCost={belowCost}
        onCommit={opts.onCommit}
      />
    )
  }
  return [
    {
      accessorKey: 'code', header: 'Mã hàng', meta: { label: 'Mã hàng' },
      cell: ({ row }) => <span className='text-muted-foreground font-mono text-xs'>{row.original.code}</span>,
    },
    {
      accessorKey: 'name', header: 'Tên hàng', enableHiding: false,
      cell: ({ row }) => <span className='font-medium'>{row.original.name}</span>,
    },
    { accessorKey: 'unitName', header: 'ĐVT', meta: { label: 'ĐVT' } },
    ...(seeCost
      ? ([
          {
            accessorKey: 'avgCost', header: 'Giá vốn', meta: { label: 'Giá vốn', className: num },
            cell: ({ row }) => <span className='text-muted-foreground'>{moneyOrDash(row.original.avgCost)}</span>,
          },
          {
            accessorKey: 'lastPurchaseCost', header: 'Giá nhập cuối', meta: { label: 'Giá nhập cuối', className: num },
            cell: ({ row }) => <span className='text-muted-foreground'>{moneyOrDash(row.original.lastPurchaseCost)}</span>,
          },
        ] satisfies ColumnDef<PriceRow>[])
      : []),
    // Ẩn/hiện bằng bộ chọn bảng giá (không qua nút "Hiển thị") nên enableHiding: false.
    ...(showGeneral
      ? [
          {
            id: 'general', header: 'Bảng giá chung', enableHiding: false, meta: { className: num, tdClassName: editableTd },
            cell: ({ row }) =>
              priceCell(row.original, row.original.generalPrice, {
                allowEmpty: false,
                editable: canEdit && canEditGeneral,
                onCommit: (p) => commit.general(row.original, p as number),
              }),
          } satisfies ColumnDef<PriceRow>,
        ]
      : []),
    ...books.map(
      (b): ColumnDef<PriceRow> => ({
        id: `book:${b.id}`, header: b.name, enableHiding: false, meta: { className: num, tdClassName: editableTd },
        cell: ({ row }) =>
          priceCell(row.original, row.original.prices[b.id] ?? null, {
            placeholder: row.original.generalPrice,
            allowEmpty: true,
            // BE: bảng ngoài phạm vi người dùng (editable=false) chỉ xem.
            editable: canEdit && b.editable !== false,
            onCommit: (p) => commit.book(b.id, row.original, p),
          }),
      })
    ),
  ]
}
