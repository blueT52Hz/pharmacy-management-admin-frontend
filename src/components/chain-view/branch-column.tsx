import type { ColumnDef } from '@tanstack/react-table'
import { useBranches } from '@/api/hooks/use-branches'

/** Id cột Chi nhánh của chế độ Toàn chuỗi — khác id cột `branchName` sẵn có để không dính ẩn/hiện đã nhớ. */
export const CHAIN_BRANCH_COLUMN_ID = 'chainBranch'

/**
 * Mã + tên chi nhánh theo id (tra từ danh sách chi nhánh đã cache `['branches']`, không thêm request theo dòng).
 * Chưa tra được → tên kèm theo dòng (`fallbackName`), cuối cùng là 8 ký tự đầu id.
 */
export function BranchCodeName({ branchId, fallbackName }: { branchId: string; fallbackName?: string }) {
  const { data } = useBranches()
  const b = data?.find((x) => x.id === branchId)
  return (
    <div className='min-w-28 leading-tight' data-testid='chain-branch-cell'>
      <div className='font-mono text-xs text-muted-foreground'>{b?.code ?? ''}</div>
      <div className='truncate font-medium'>{b?.name ?? fallbackName ?? branchId.slice(0, 8)}</div>
    </div>
  )
}

/** Cột "Chi nhánh" (mã + tên) — luôn hiện, không ẩn được khi đang Toàn chuỗi. */
export function chainBranchColumn<T extends { branchId: string; branchName?: string }>(): ColumnDef<T> {
  return {
    id: CHAIN_BRANCH_COLUMN_ID,
    enableHiding: false,
    meta: { label: 'Chi nhánh' },
    header: 'Chi nhánh',
    cell: ({ row }) => <BranchCodeName branchId={row.original.branchId} fallbackName={row.original.branchName} />,
  }
}

/**
 * Toàn chuỗi: chèn cột Chi nhánh làm cột ĐẦU (sau ô chọn dòng nếu có). Không ở Toàn chuỗi → trả nguyên danh sách.
 */
export function withChainBranchColumn<T extends { branchId: string; branchName?: string }>(
  cols: ColumnDef<T>[],
  chain: boolean
): ColumnDef<T>[] {
  if (!chain) return cols
  const at = cols[0]?.id === 'select' ? 1 : 0
  return [...cols.slice(0, at), chainBranchColumn<T>(), ...cols.slice(at)]
}
