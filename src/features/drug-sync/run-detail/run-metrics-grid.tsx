import type { DrugSyncItemAction, DrugSyncRun } from '@/api/hooks/use-drug-sync'
import { cn } from '@/lib/utils'
import { formatSyncNum } from '../components/drug-sync-errors'

interface MetricCardProps {
  label: string
  value: number | string
  sub?: string
  active?: boolean
  onClick?: () => void
}

function MetricCard({ label, value, sub, active, onClick }: MetricCardProps) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={cn(
        'rounded-md border p-3 text-start transition-colors',
        onClick && 'hover:bg-accent/50 cursor-pointer',
        active && 'border-primary bg-primary/5 ring-primary/20 ring-1'
      )}
    >
      <div className='text-muted-foreground text-xs'>{label}</div>
      <div className='mt-0.5 text-lg font-semibold tabular-nums'>
        {typeof value === 'number' ? formatSyncNum(value) : value}
      </div>
      {sub && <div className='text-muted-foreground mt-0.5 text-[11px] leading-snug'>{sub}</div>}
    </Tag>
  )
}

interface RunMetricsGridProps {
  run: DrugSyncRun
  selectedAction?: DrugSyncItemAction
  onSelectAction: (action: DrugSyncItemAction | undefined) => void
}

/** Lưới ô số liệu của đợt (2 biến thể: thuốc / đơn vị tính). Bấm ô để chọn tab lọc tương ứng ở danh sách chi tiết. */
export function RunMetricsGrid({ run, selectedAction, onSelectAction }: RunMetricsGridProps) {
  const pick = (action?: DrugSyncItemAction) => onSelectAction(action)

  if (run.kind === 'UNITS') {
    return (
      <div className='grid grid-cols-2 gap-2.5 sm:grid-cols-4'>
        <MetricCard label='Tổng đơn vị từ nguồn' value={run.total} active={!selectedAction} onClick={() => pick(undefined)} />
        <MetricCard label='Thêm mới' value={run.inserted} active={selectedAction === 'INSERTED'} onClick={() => pick('INSERTED')} />
        <MetricCard label='Cập nhật' value={run.updated} active={selectedAction === 'UPDATED'} onClick={() => pick('UPDATED')} />
        <MetricCard label='Không đổi' value={run.unchanged} active={selectedAction === 'UNCHANGED'} onClick={() => pick('UNCHANGED')} />
        <MetricCard label='Ngừng hiệu lực' value={run.deactivated} active={selectedAction === 'DEACTIVATED'} onClick={() => pick('DEACTIVATED')} />
        <MetricCard label='Tự ghép theo tên' value={run.unitsLinked} />
        <MetricCard label='Tự tạo đơn vị nội bộ' value={run.unitsCreated} />
        <MetricCard label='Chưa ghép' value={run.unmappedUnits ?? 0} sub='Đang hiệu lực, chưa ghép nội bộ' />
      </div>
    )
  }

  const totalConflicts = run.conflictsNew + run.conflictsCarried + run.conflictsAutoClosed
  const conflictBreakdown = `${formatSyncNum(run.conflictsNew)} mới · ${formatSyncNum(run.conflictsCarried)} còn từ trước · ${formatSyncNum(run.conflictsAutoClosed)} tự hết`

  return (
    <div className='grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7'>
      <MetricCard label='Tổng từ nguồn' value={run.total} active={!selectedAction} onClick={() => pick(undefined)} />
      <MetricCard label='Thêm mới' value={run.inserted} active={selectedAction === 'INSERTED'} onClick={() => pick('INSERTED')} />
      <MetricCard label='Cập nhật' value={run.updated} active={selectedAction === 'UPDATED'} onClick={() => pick('UPDATED')} />
      <MetricCard
        label='Gắn vào thuốc tự thêm'
        value={run.promoted}
        active={selectedAction === 'PROMOTED'}
        onClick={() => pick('PROMOTED')}
      />
      <MetricCard
        label='Ngừng hiệu lực'
        value={run.deactivated}
        active={selectedAction === 'DEACTIVATED'}
        onClick={() => pick('DEACTIVATED')}
      />
      <MetricCard label='Không đổi' value={run.unchanged} active={selectedAction === 'UNCHANGED'} onClick={() => pick('UNCHANGED')} />
      <MetricCard
        label='Xung đột'
        value={totalConflicts || run.conflicts}
        sub={`${conflictBreakdown}${run.pendingConflicts > 0 ? ` · Chờ duyệt: ${formatSyncNum(run.pendingConflicts)}` : ''}`}
      />
    </div>
  )
}
