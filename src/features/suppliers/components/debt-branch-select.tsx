import { useEffect } from 'react'
import { useBranches } from '@/api/hooks/use-branches'
import { useBranchStore, useChainViewActive } from '@/stores/branch-store'
import { visibleBranchIds } from '@/lib/authz'
import { useSession } from '@/hooks/use-can'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

/**
 * Chi nhánh ghi phiếu chi / điều chỉnh nợ NCC. BE 19/11 (M2): chi nhánh NGỪNG HOẠT ĐỘNG vẫn trả / điều chỉnh nợ được
 * (đóng cửa phải tất toán nợ trước) → liệt kê cả INACTIVE, gắn nhãn. Các màn bán, nhập, chuyển vẫn chỉ chi nhánh
 * đang hoạt động. Mặc định = chi nhánh đang làm việc. Ở Toàn chuỗi KHÔNG tự chọn (chi nhánh làm việc bị ẩn sau nhãn
 * Toàn chuỗi → ghi phiếu chi vào chi nhánh người dùng không thấy) — bắt chọn tay, trừ khi chỉ có một chi nhánh.
 */
export function useDebtBranchOptions() {
  const session = useSession()
  const { data: branches = [] } = useBranches()
  const allowed = session
    ? new Set(
        visibleBranchIds(
          session,
          branches.map((b) => b.id)
        )
      )
    : new Set<string>()
  return branches.filter((b) => allowed.has(b.id))
}

export function DebtBranchSelect({
  value,
  onChange,
  id,
}: {
  value: string | null
  onChange: (id: string) => void
  id?: string
}) {
  const options = useDebtBranchOptions()
  const working = useBranchStore((s) => s.selectedBranchId)
  const chain = useChainViewActive()
  // Chưa chọn (hoặc giá trị không còn trong danh sách): lấy chi nhánh đang làm việc, không có thì chi nhánh đầu.
  useEffect(() => {
    if (options.length === 0 || (value && options.some((b) => b.id === value)))
      return
    if (chain && options.length > 1) return
    onChange(options.find((b) => b.id === working)?.id ?? options[0].id)
  }, [options, value, working, chain, onChange])

  return (
    <Select
      value={value ?? undefined}
      onValueChange={onChange}
      disabled={options.length <= 1}
    >
      <SelectTrigger id={id} aria-label='Chi nhánh' className='w-full'>
        <SelectValue placeholder='Chọn chi nhánh' />
      </SelectTrigger>
      <SelectContent>
        {options.map((b) => (
          <SelectItem key={b.id} value={b.id}>
            {b.name}
            {b.status === 'INACTIVE' && (
              <span className='ms-1 text-xs text-muted-foreground'>
                (Ngừng hoạt động)
              </span>
            )}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
