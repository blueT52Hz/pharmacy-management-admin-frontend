import { useDisposalStaff } from '@/api/hooks/use-disposals'
import { DocSearchSelect } from '@/components/stock-doc/doc-search-select'

type Props = {
  branchId: string | null
  value: string
  onChange: (id: string) => void
  placeholder: string
  ariaLabel: string
  disabled?: boolean
}

/** Chọn nhân viên của chi nhánh (Người xuất hủy). Lấy từ /disposals/staff để chỉ cần quyền stock-adjustment:read. */
export function DisposalStaffSelect({ branchId, ...rest }: Props) {
  const { data: staff = [] } = useDisposalStaff(branchId)
  return (
    <DocSearchSelect
      {...rest}
      emptyText='Không tìm thấy nhân viên'
      options={staff.map((u) => ({ value: u.id, label: u.fullName }))}
    />
  )
}
