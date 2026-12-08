import { Fragment, useState, type ReactNode } from 'react'
import { ChevronDown, ChevronRight, PackageSearch, Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { diffClass, formatDiff } from '../components/stock-count-stats'
import type { DrugGroup, LotDraft } from './count-editor-groups'
import { CountLotRows, fmtNum, LotQtyCell, LotReasonRow } from './count-lot-row'

type Props = {
  groups: DrugGroup[]
  readOnly: boolean
  /** Thuốc vừa được chọn lại từ ô tìm — nháy sáng. */
  highlightId: string | null
  onLotChange: (lotId: string, patch: Partial<LotDraft>) => void
  /** Enter trên ô Thực tế: chốt lô (dòng mới rời Chưa kiểm). */
  onLotConfirm: (lotId: string) => void
  onRemove: (drugId: string) => void
  /** Nội dung khi phiếu chưa có hàng (khối nhập Excel kiểu KiotViet). */
  emptyContent?: ReactNode
}

const HEAD = 'text-muted-foreground h-10 text-xs font-semibold'

/** Bảng kiểm kho: mỗi thuốc một dòng tổng, các lô là dòng con để nhập "Thực tế". */
export function CountEditorTable({ groups, readOnly, highlightId, onLotChange, onLotConfirm, onRemove, emptyContent }: Props) {
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())
  const toggle = (id: string) =>
    setCollapsed((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })

  return (
    <div data-tour='stock-count-editor-table' className='min-h-0 flex-1 overflow-hidden rounded-md border'>
      <Table className='min-w-3xl' containerClassName='h-full overflow-auto'>
        <TableHeader className='sticky top-0 z-10 [&_th]:bg-[color-mix(in_oklab,var(--color-muted)_50%,var(--color-background))] [&_tr]:border-0 [&_tr>*]:shadow-[inset_0_-1px_0_var(--color-border)]'>
          <TableRow className='hover:bg-transparent'>
            <TableHead className={cn(HEAD, 'w-10')} />
            <TableHead className={cn(HEAD, 'w-12')}>STT</TableHead>
            <TableHead className={cn(HEAD, 'w-28')}>Mã hàng</TableHead>
            <TableHead className={HEAD}>Tên hàng</TableHead>
            <TableHead className={cn(HEAD, 'w-20')}>ĐVT</TableHead>
            <TableHead className={cn(HEAD, 'w-24 text-end')}>Tồn kho</TableHead>
            <TableHead className={cn(HEAD, 'w-36 text-end')}>Thực tế</TableHead>
            <TableHead className={cn(HEAD, 'w-24 text-end')}>SL lệch</TableHead>
            <TableHead className={cn(HEAD, 'w-32 text-end')}>Giá trị lệch</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {groups.length === 0 && (
            <TableRow className='hover:bg-transparent'>
              <TableCell colSpan={9} className='text-center whitespace-normal'>
                {!readOnly && emptyContent ? (
                  emptyContent
                ) : (
                  <div className='py-16'>
                    <PackageSearch className='text-muted-foreground/60 mx-auto mb-3 size-10' />
                    <p className='font-medium'>Chưa có hàng nào trong phiếu</p>
                  </div>
                )}
              </TableCell>
            </TableRow>
          )}
          {groups.map((g, i) => {
            const open = !collapsed.has(g.drugId)
            return (
              <Fragment key={g.drugId}>
                <TableRow
                  id={`count-drug-${g.drugId}`}
                  className={cn('bg-muted/20 transition-colors', highlightId === g.drugId && 'bg-primary/10')}
                >
                  <TableCell className='py-1.5'>
                    {!readOnly && (
                      <Button
                        variant='ghost'
                        size='icon'
                        className='text-muted-foreground hover:text-destructive size-7'
                        aria-label={`Xoá ${g.drugName} khỏi phiếu`}
                        onClick={() => onRemove(g.drugId)}
                      >
                        <Trash2 className='size-4' />
                      </Button>
                    )}
                  </TableCell>
                  <TableCell className='text-muted-foreground'>{i + 1}</TableCell>
                  <TableCell className='font-medium text-sky-700 dark:text-sky-400'>{g.drugCode}</TableCell>
                  <TableCell className='whitespace-normal'>
                    {g.noLot ? (
                      // Hàng không theo lô: một dòng như KiotViet — không mở rộng, không dòng lô.
                      <span className='font-medium'>{g.drugName}</span>
                    ) : (
                      <button type='button' className='flex items-center gap-1 text-start font-medium' onClick={() => toggle(g.drugId)}>
                        {open ? <ChevronDown className='size-4 shrink-0' /> : <ChevronRight className='size-4 shrink-0' />}
                        {g.drugName}
                        <span className='text-muted-foreground ms-1 text-xs font-normal'>({g.lots.length} lô)</span>
                      </button>
                    )}
                  </TableCell>
                  <TableCell>{g.unitName}</TableCell>
                  <TableCell className='text-end font-medium tabular-nums'>{fmtNum(g.systemQty)}</TableCell>
                  <TableCell className={cn('text-end font-medium tabular-nums', g.noLot && 'py-1')}>
                    {g.noLot ? (
                      <LotQtyCell
                        lot={g.lots[0]}
                        readOnly={readOnly}
                        onChange={(patch) => onLotChange(g.lots[0].line.lotId, patch)}
                        onConfirm={() => onLotConfirm(g.lots[0].line.lotId)}
                      />
                    ) : g.counted === null ? (
                      // Chưa đếm lô nào: gạch mờ, không giả làm một giá trị.
                      <span className='text-muted-foreground/50 font-normal'>-</span>
                    ) : (
                      fmtNum(g.counted)
                    )}
                  </TableCell>
                  <TableCell className={cn('text-end tabular-nums', diffClass(g.diff))}>{formatDiff(g.diff)}</TableCell>
                  <TableCell className={cn('text-end tabular-nums', diffClass(g.diffValue))}>{fmtNum(g.diffValue)}</TableCell>
                </TableRow>
                {/* Lý do chỉ thuộc nhóm đã chốt xong và đang Lệch; nhóm còn Chưa kiểm thì chưa hỏi lý do. */}
                {g.noLot && g.state === 'diff' && (
                  <LotReasonRow
                    lot={g.lots[0]}
                    readOnly={readOnly}
                    onChange={(patch) => onLotChange(g.lots[0].line.lotId, patch)}
                    onConfirm={() => onLotConfirm(g.lots[0].line.lotId)}
                  />
                )}
                {open && !g.noLot &&
                  g.lots.map((lot) => (
                    <CountLotRows
                      key={lot.line.lotId}
                      lot={lot}
                      readOnly={readOnly}
                      showReason={g.state === 'diff'}
                      onChange={(patch) => onLotChange(lot.line.lotId, patch)}
                      onConfirm={() => onLotConfirm(lot.line.lotId)}
                    />
                  ))}
              </Fragment>
            )
          })}
        </TableBody>
      </Table>
    </div>
  )
}
