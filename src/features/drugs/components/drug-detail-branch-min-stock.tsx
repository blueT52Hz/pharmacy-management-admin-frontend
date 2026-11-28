import { useState } from 'react'
import { toast } from 'sonner'
import { upsertBranchProductSchema, type Branch } from '@/api/contract'
import {
  useBranchProducts, useDeleteBranchProduct, useUpsertBranchProduct,
} from '@/api/hooks/use-branch-products'
import { useBranches } from '@/api/hooks/use-branches'
import { useCan } from '@/hooks/use-can'
import { getApiError } from '@/lib/get-api-error'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'

type RowProps = {
  drugId: string
  branch: Branch
  /** Ngưỡng chung của thuốc (định mức tối thiểu). */
  commonMin: number
  /** Ngưỡng riêng đang lưu; undefined = chưa đặt (dùng ngưỡng chung). */
  ownMin: number | undefined
  canEdit: boolean
}

/** Một chi nhánh: ngưỡng chung, ô ngưỡng riêng + Lưu, nút bỏ ngưỡng riêng. */
function BranchMinStockRow({ drugId, branch, commonMin, ownMin, canEdit }: RowProps) {
  const [text, setText] = useState(ownMin === undefined ? '' : String(ownMin))
  const upsert = useUpsertBranchProduct(drugId)
  const remove = useDeleteBranchProduct(drugId)
  const busy = upsert.isPending || remove.isPending

  const save = () => {
    const parsed = upsertBranchProductSchema.safeParse({
      branchId: branch.id, productId: drugId, minStockLevel: text.trim() === '' ? NaN : Number(text),
    })
    if (!parsed.success) {
      toast.error(text.trim() === '' ? 'Nhập ngưỡng riêng' : parsed.error.issues[0].message)
      return
    }
    upsert.mutate(parsed.data, {
      onSuccess: () => toast.success(`Đã lưu ngưỡng riêng tại ${branch.name}`),
      onError: (e) => toast.error(getApiError(e)?.message ?? 'Không lưu được ngưỡng'),
    })
  }

  const useCommon = () =>
    remove.mutate(branch.id, {
      onSuccess: () => {
        setText('')
        toast.success(`${branch.name} dùng lại ngưỡng chung`)
      },
      onError: (e) => toast.error(getApiError(e)?.message ?? 'Không bỏ được ngưỡng riêng'),
    })

  return (
    <TableRow>
      <TableCell>{branch.name}</TableCell>
      <TableCell className='text-end tabular-nums'>{commonMin.toLocaleString('vi-VN')}</TableCell>
      <TableCell className='w-40'>
        <Input
          type='number' min={0} step={1} inputMode='numeric' className='h-8 text-end'
          placeholder='Dùng ngưỡng chung' value={text} disabled={!canEdit || busy}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && canEdit && save()}
        />
      </TableCell>
      <TableCell className='text-end'>
        {canEdit && (
          <span className='inline-flex gap-1'>
            <Button size='sm' disabled={busy || text === (ownMin === undefined ? '' : String(ownMin))} onClick={save}>
              Lưu
            </Button>
            {ownMin !== undefined && (
              <Button size='sm' variant='ghost' disabled={busy} onClick={useCommon}>
                Dùng ngưỡng chung
              </Button>
            )}
          </span>
        )}
      </TableCell>
    </TableRow>
  )
}

/**
 * Khối nhỏ dưới bảng tồn: ngưỡng tồn tối thiểu theo chi nhánh (BE `/branch-product`).
 * Chỉ để đặt/bỏ ngưỡng — chưa nối vào cảnh báo "dưới định mức" của mock (đợt 5/8).
 */
export function DrugBranchMinStock({ drugId, minStock }: { drugId: string; minStock: number }) {
  const canRead = useCan('branch-product:read')
  const canEdit = useCan('branch-product:update')
  const branches = useBranches()
  const own = useBranchProducts(drugId, canRead)
  if (!canRead) return null

  const active = (branches.data ?? []).filter((b) => b.status === 'ACTIVE')
  return (
    <div className='mt-4 space-y-2'>
      <p className='text-sm font-medium'>Ngưỡng tồn tối thiểu theo chi nhánh</p>
      {branches.isLoading || own.isLoading ? (
        <Skeleton className='h-16 w-full' />
      ) : active.length === 0 ? (
        <p className='text-muted-foreground text-sm'>Không có chi nhánh nào trong phạm vi của bạn</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Chi nhánh</TableHead>
              <TableHead className='text-end'>Ngưỡng chung</TableHead>
              <TableHead className='text-end'>Ngưỡng riêng</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {active.map((b) => {
              const ownMin = own.data?.find((x) => x.branchId === b.id)?.minStockLevel
              return (
                // key theo giá trị đã lưu: lưu/bỏ xong ô nhập đồng bộ lại với server.
                <BranchMinStockRow
                  key={`${b.id}:${ownMin ?? 'none'}`} drugId={drugId} branch={b} commonMin={minStock}
                  ownMin={ownMin} canEdit={canEdit}
                />
              )
            })}
          </TableBody>
        </Table>
      )}
      <p className='text-muted-foreground text-xs'>
        Chi nhánh không đặt ngưỡng riêng dùng ngưỡng chung của thuốc. Đơn vị cơ bản.
      </p>
    </div>
  )
}
