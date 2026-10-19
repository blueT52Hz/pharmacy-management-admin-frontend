import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { DrugBulkAction, DrugBulkResult, DrugListItem } from '@/api/contract'
import { isProductFromBe } from '@/api/contract/be-missing-fields'
import { useDrugCategories } from '@/api/hooks/use-drug-categories'
import { useBulkDrugAction } from '@/api/hooks/use-drugs'
import { getApiError } from '@/lib/get-api-error'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { reportBeBulk, runBeBulk } from './drugs-bulk-be-runner'

export type BulkKind = DrugBulkAction['action']

const COPY: Record<BulkKind, { title: string; desc: string; confirm: string; done: string; destructive?: boolean }> = {
  activate: {
    title: 'Cho phép kinh doanh', confirm: 'Cho phép kinh doanh', done: 'Đã cho phép kinh doanh',
    desc: 'Các hàng đã chọn sẽ được kinh doanh trở lại và xuất hiện khi bán hàng.',
  },
  deactivate: {
    title: 'Ngừng kinh doanh', confirm: 'Ngừng kinh doanh', done: 'Đã ngừng kinh doanh', destructive: true,
    desc: 'Các hàng đã chọn sẽ không còn xuất hiện khi bán hàng. Tồn kho và lịch sử vẫn được giữ.',
  },
  delete: {
    title: 'Xóa', confirm: 'Xóa', done: 'Đã xóa', destructive: true,
    desc: 'Các hàng đã chọn sẽ bị xóa vĩnh viễn. Hàng đã có phát sinh giao dịch sẽ được bỏ qua — hãy dùng Ngừng kinh doanh cho các hàng đó.',
  },
  change_category: {
    title: 'Đổi nhóm cho', confirm: 'Đổi nhóm', done: 'Đã đổi nhóm',
    desc: 'Chuyển các hàng đã chọn sang nhóm:',
  },
}

/** BE xoá mềm; hàng còn tồn hoặc còn chứng từ dở bị BE từ chối từng dòng. */
const BE_DELETE_DESC =
  'Các hàng đã chọn sẽ bị xóa khỏi danh mục (xóa mềm). Hàng còn tồn hoặc còn chứng từ dở sẽ bị từ chối — hãy dùng Ngừng kinh doanh cho các hàng đó.'

/** Báo kết quả: số làm được + tối đa 3 hàng bị từ chối kèm lý do. */
function reportResult(kind: BulkKind, r: DrugBulkResult) {
  if (r.succeeded) toast.success(`${COPY[kind].done} ${r.succeeded} hàng hóa`)
  if (r.failed.length) {
    const head = r.failed.slice(0, 3).map((f) => f.code).join(', ')
    const more = r.failed.length > 3 ? ` và ${r.failed.length - 3} hàng khác` : ''
    toast.error(`Không thực hiện được với ${head}${more}: ${r.failed[0].message}`)
  }
}

/** Xác nhận một thao tác hàng loạt; đổi nhóm thì chọn nhóm ngay trong hộp thoại. */
export function DrugsBulkConfirmDialog({ kind, ids, items, onClose, onDone }: {
  kind: BulkKind | null
  ids: string[]
  /** Hàng đã chọn — chế độ BE cần mã hàng để báo lỗi từng dòng. */
  items: DrugListItem[]
  onClose: () => void
  /** Gọi khi server đã xử lý (kể cả có hàng bị từ chối) — để bỏ chọn. */
  onDone: () => void
}) {
  const bulk = useBulkDrugAction()
  const qc = useQueryClient()
  const { data: categories = [] } = useDrugCategories()
  const [categoryId, setCategoryId] = useState('')
  // Chế độ BE: chạy tuần tự từng id qua /product (đổi nhóm bị khoá ở menu nên không tới đây).
  const [beRunning, setBeRunning] = useState(false)
  if (!kind) return null
  const copy = COPY[kind]

  const confirm = async () => {
    if (isProductFromBe() && kind !== 'change_category') {
      setBeRunning(true)
      try {
        reportBeBulk(await runBeBulk(kind, items.map((d) => ({ id: d.id, code: d.code })), qc))
        onDone()
        onClose()
      } finally {
        setBeRunning(false)
      }
      return
    }
    try {
      const input: DrugBulkAction = kind === 'change_category'
        ? { action: kind, ids, categoryId }
        : { action: kind, ids }
      reportResult(kind, await bulk.mutateAsync(input))
      onDone()
      onClose()
    } catch (error) {
      toast.error(getApiError(error)?.message ?? 'Đã có lỗi xảy ra!')
    }
  }

  return (
    <ConfirmDialog
      open
      onOpenChange={(o) => !o && onClose()}
      destructive={copy.destructive}
      title={`${copy.title} ${ids.length} hàng hóa?`}
      desc={isProductFromBe() && kind === 'delete' ? BE_DELETE_DESC : copy.desc}
      confirmText={copy.confirm}
      isLoading={bulk.isPending || beRunning}
      disabled={kind === 'change_category' && !categoryId}
      handleConfirm={confirm}
      className='max-w-md'
    >
      {kind === 'change_category' && (
        <Select value={categoryId} onValueChange={setCategoryId}>
          <SelectTrigger className='w-full' aria-label='Nhóm hàng mới'><SelectValue placeholder='Chọn nhóm hàng' /></SelectTrigger>
          <SelectContent>
            {categories.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
          </SelectContent>
        </Select>
      )}
    </ConfirmDialog>
  )
}
