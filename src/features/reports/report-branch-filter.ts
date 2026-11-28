import { useState } from 'react'
import { useBranches } from '@/api/hooks/use-branches'

export interface ReportBranchFilterInput {
  /** Lựa chọn tay; `null` = chưa chọn → mặc định theo phạm vi. Rỗng = tất cả. */
  picked: string[] | null
  /** Mọi chi nhánh người dùng được xem (đã tải; có thể rỗng khi đang tải). */
  allIds: string[]
  /** Phạm vi đang xem (`useBranchViewScope`, đã sẵn sàng): `null` = Toàn chuỗi. */
  scopeBranchId: string | null
}

export interface ReportBranchFilter {
  /** Chi nhánh đang được chọn trên bộ lọc (để hiện trong `BranchMultiSelect`). */
  effective: string[]
  /** Tham số gửi BE: `undefined` = để server gộp mọi chi nhánh được xem. */
  branchIds: string[] | undefined
}

/**
 * Lọc chi nhánh của các màn báo cáo theo phạm vi đang xem (như tab Báo cáo): Toàn chuỗi → mặc định gộp cả chuỗi;
 * chế độ chi nhánh → mặc định chi nhánh đang xem, gửi ngay (không chờ tải danh sách → không ngầm gọi một lượt toàn
 * chuỗi). Chọn tay đủ mọi chi nhánh = không gửi `branchIds`. Giao lựa chọn với danh sách hiện có để không giữ id cũ.
 */
export function resolveReportBranchFilter({ picked, allIds, scopeBranchId }: ReportBranchFilterInput): ReportBranchFilter {
  const chain = scopeBranchId === null
  const defaultPicked = !chain && allIds.includes(scopeBranchId) ? [scopeBranchId] : []
  const valid = (picked ?? defaultPicked).filter((id) => allIds.includes(id))
  const effective = valid.length > 0 ? valid : allIds
  const branchIds =
    picked === null
      ? chain
        ? undefined
        : [scopeBranchId]
      : effective.length === allIds.length
        ? undefined
        : effective
  return { effective, branchIds }
}

/** Hook bọc `resolveReportBranchFilter` + danh sách chi nhánh. Màn gọi phải đặt `key` theo phạm vi để reset lựa chọn tay. */
export function useReportBranchFilter(scopeBranchId: string | null) {
  const { data: branches = [] } = useBranches()
  const [picked, setPicked] = useState<string[] | null>(null)
  const filter = resolveReportBranchFilter({ picked, allIds: branches.map((b) => b.id), scopeBranchId })
  return { branches, setPicked, ...filter }
}
