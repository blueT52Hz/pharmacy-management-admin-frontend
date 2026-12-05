import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import {
  CONFLICT_FIELDS,
  CONFLICT_STATUS_LABELS,
  useDrugConflicts,
  useResolveDrugConflicts,
  type ConflictChoice,
  type ConflictStatus,
  type DrugConflict,
} from '@/api/hooks/use-drug-conflicts'
import { isDrugSyncRunning, type DrugSyncRun } from '@/api/hooks/use-drug-sync'
import { SPECIAL_CONTROL_TYPE_LABELS } from '@/api/contract/special-control-type'
import { useCan } from '@/hooks/use-can'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { formatDateTime } from '@/lib/format-display'
import { getApiError } from '@/lib/get-api-error'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatSyncNum, toastDrugSyncError } from '../components/drug-sync-errors'

const ALL = '__all__'
const PAGE_SIZE = 20
const LONG = 60

const STATUS_CLASS: Record<string, string> = {
  PENDING: 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400',
  KEPT_LOCAL: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
  TOOK_SOURCE: 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-400',
  SUPERSEDED: 'border-border bg-muted text-muted-foreground',
}

/** Giá trị hiển thị theo cột: kê đơn → nhãn, loại kiểm soát 0..6 → tên, còn lại giữ nguyên. */
function formatConflictValue(field: string, value?: string | null): string | null {
  if (value === null || value === undefined || value === '') return null
  if (field === 'isPrescription') {
    const t = value.trim().toLowerCase()
    if (t === 'true' || t === '1') return 'Kê đơn'
    if (t === 'false' || t === '0') return 'Không kê đơn'
  }
  if (field === 'specialControlType') return SPECIAL_CONTROL_TYPE_LABELS[Number(value.trim())] ?? value
  return value
}

type Full = { title: string; value: string } | null

function ValueCell({ title, value, onFull }: { title: string; value?: string | null; onFull: (f: Full) => void }) {
  if (value === null || value === undefined || value === '') return <span className='text-muted-foreground'>(trống)</span>
  const long = value.length > LONG
  return (
    <div className='max-w-56 min-w-32 text-sm whitespace-normal'>
      <span className='line-clamp-2 break-words' title={long ? undefined : value}>
        {value}
      </span>
      {long && (
        <button type='button' className='text-primary text-xs underline' onClick={() => onFull({ title, value })}>
          Xem đầy đủ
        </button>
      )}
    </div>
  )
}

interface RunConflictsSectionProps {
  run: DrugSyncRun
  latestDrugRunId?: string | null
  onOpenRun: (runId: string) => void
  onRefetchRun: () => void
}

/** Khối xung đột dữ liệu thuốc của một đợt đồng bộ (chuyển từ màn Xung đột cũ vào dialog chi tiết đợt). */
export function RunConflictsSection({ run, latestDrugRunId, onOpenRun, onRefetchRun }: RunConflictsSectionProps) {
  const canResolvePerm = useCan('drug:conflict:resolve')
  const editable = canResolvePerm && run.conflictsEditable === true
  const running = isDrugSyncRunning(run.status)

  const [page, setPage] = useState(1)
  const [status, setStatus] = useState<ConflictStatus | undefined>(undefined)
  const [field, setField] = useState<string | undefined>()
  const [input, setInput] = useState('')
  const search = useDebouncedValue(input.trim(), 300)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [full, setFull] = useState<Full>(null)
  const resolve = useResolveDrugConflicts()

  const { data, isLoading, isFetching, error } = useDrugConflicts(
    { runId: run.id, page, limit: PAGE_SIZE, status, field, search: search || undefined },
    !run.conflictsPurged,
    running
  )
  const rows = data?.hits ?? []
  const totalPages = Math.max(data?.totalPages ?? 1, 1)
  const pendingRows = rows.filter((r) => r.status === 'PENDING')

  const goPage = (p: number) => {
    setSelected(new Set())
    setPage(p)
  }
  const resetPage = () => goPage(1)
  const toggle = (id: string) =>
    setSelected((s) => {
      const next = new Set(s)
      if (!next.delete(id)) next.add(id)
      return next
    })
  const allChecked = pendingRows.length > 0 && pendingRows.every((r) => selected.has(r.id))

  const submit = (ids: string[], choice: ConflictChoice) =>
    resolve.mutate(
      { runId: run.id, items: ids.map((id) => ({ id, choice })) },
      {
        onSuccess: (r) => {
          setSelected(new Set())
          toast.success(
            `Đã duyệt ${r.resolved} xung đột (${choice === 'KEEP_LOCAL' ? 'giữ bản hiện tại' : 'lấy bản CSDL Dược'})`
          )
        },
        onError: (e) => {
          toastDrugSyncError(e, 'Không duyệt được xung đột, vui lòng thử lại')
          onRefetchRun()
        },
      }
    )
  const busy = resolve.isPending

  return (
    <section className='min-w-0 space-y-3'>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <h3 className='text-base font-semibold'>Xung đột dữ liệu thuốc</h3>
        {isFetching && !isLoading && <Loader2 className='text-muted-foreground size-4 animate-spin' />}
      </div>
      <p className='text-muted-foreground text-xs' data-testid='conflict-breakdown'>
        {formatSyncNum(run.conflictsNew)} mới · {formatSyncNum(run.conflictsCarried)} còn từ trước ·{' '}
        {formatSyncNum(run.conflictsAutoClosed)} tự hết
        {run.pendingConflicts > 0 && ` · Chờ duyệt: ${formatSyncNum(run.pendingConflicts)}`}
      </p>

      {running && (
        <Alert>
          <AlertDescription>
            Không thể xử lý xung đột khi đồng bộ đang diễn ra. Tạm dừng hoặc chờ đồng bộ xong. Danh sách xung đột được
            chốt đầy đủ khi đợt tạm dừng hoặc kết thúc.
          </AlertDescription>
        </Alert>
      )}

      {!running && run.conflictLockReason === 'NOT_LATEST' && (
        <Alert>
          <AlertDescription className='flex flex-wrap items-center justify-between gap-2'>
            <span>Đợt cũ chỉ xem. Xử lý xung đột ở đợt đồng bộ mới nhất.</span>
            {latestDrugRunId && latestDrugRunId !== run.id && (
              <Button size='sm' variant='outline' onClick={() => onOpenRun(latestDrugRunId)}>
                Mở đợt mới nhất
              </Button>
            )}
          </AlertDescription>
        </Alert>
      )}

      {run.conflictsPurged ? (
        <Alert>
          <AlertDescription>Danh sách xung đột của đợt đã được dọn. Các con số vẫn giữ.</AlertDescription>
        </Alert>
      ) : (
        <>
          <div className='flex flex-wrap items-center gap-2'>
            <Input
              aria-label='Tìm thuốc xung đột'
              placeholder='Tìm tên thuốc, mã, số đăng ký...'
              value={input}
              onChange={(e) => {
                setInput(e.target.value)
                resetPage()
              }}
              className='h-8 w-64'
            />
            <Select
              value={status ?? ALL}
              onValueChange={(v) => {
                setStatus(v === ALL ? undefined : (v as ConflictStatus))
                resetPage()
              }}
            >
              <SelectTrigger size='sm' className='h-8 w-48' aria-label='Trạng thái xung đột'>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Mọi trạng thái</SelectItem>
                {(Object.keys(CONFLICT_STATUS_LABELS) as ConflictStatus[]).map((s) => (
                  <SelectItem key={s} value={s}>
                    {CONFLICT_STATUS_LABELS[s]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={field ?? ALL}
              onValueChange={(v) => {
                setField(v === ALL ? undefined : v)
                resetPage()
              }}
            >
              <SelectTrigger size='sm' className='h-8 w-48' aria-label='Trường dữ liệu'>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Mọi trường</SelectItem>
                {CONFLICT_FIELDS.map((f) => (
                  <SelectItem key={f.value} value={f.value}>
                    {f.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {editable && selected.size > 0 && (
              <div className='ms-auto flex items-center gap-2'>
                <span className='text-muted-foreground text-sm'>Đã chọn {selected.size}</span>
                <Button size='sm' variant='outline' disabled={busy} onClick={() => submit([...selected], 'KEEP_LOCAL')}>
                  Giữ bản hiện tại
                </Button>
                <Button size='sm' disabled={busy} onClick={() => submit([...selected], 'TAKE_SOURCE')}>
                  Lấy bản CSDL Dược
                </Button>
              </div>
            )}
          </div>

          {error ? (
            <Alert variant='destructive'>
              <AlertDescription>{getApiError(error)?.message ?? 'Không tải được danh sách xung đột.'}</AlertDescription>
            </Alert>
          ) : (
            <div className='overflow-x-auto rounded-md border'>
              <Table className='min-w-4xl'>
                <TableHeader>
                  <TableRow>
                    {editable && (
                      <TableHead className='w-10'>
                        <Checkbox
                          aria-label='Chọn tất cả xung đột chờ duyệt trong trang'
                          checked={allChecked}
                          disabled={pendingRows.length === 0}
                          onCheckedChange={(v) =>
                            setSelected(v === true ? new Set(pendingRows.map((r) => r.id)) : new Set())
                          }
                        />
                      </TableHead>
                    )}
                    <TableHead>Thuốc</TableHead>
                    <TableHead>Số ĐK</TableHead>
                    <TableHead>Trường</TableHead>
                    <TableHead>Giá trị hiện tại</TableHead>
                    <TableHead>Giá trị CSDL Dược</TableHead>
                    <TableHead>Phát hiện</TableHead>
                    <TableHead>Trạng thái</TableHead>
                    {editable && <TableHead className='sticky right-0 z-10 bg-background shadow-[-8px_0_8px_-8px_rgba(0,0,0,0.15)] text-end'>Duyệt</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isLoading ? (
                    Array.from({ length: 3 }).map((_, i) => (
                      <TableRow key={i}>
                        <TableCell colSpan={editable ? 9 : 7}>
                          <Skeleton className='h-8 w-full' />
                        </TableCell>
                      </TableRow>
                    ))
                  ) : rows.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={editable ? 9 : 7} className='text-muted-foreground h-20 text-center'>
                        {status || field || search
                          ? 'Không có xung đột nào khớp bộ lọc.'
                          : 'Đợt này không có xung đột dữ liệu.'}
                      </TableCell>
                    </TableRow>
                  ) : (
                    rows.map((r: DrugConflict) => {
                      const pending = r.status === 'PENDING'
                      const label = r.fieldLabel ?? r.field
                      return (
                        <TableRow key={r.id} className='group/row' data-state={selected.has(r.id) ? 'selected' : undefined}>
                          {editable && (
                            <TableCell>
                              <Checkbox
                                aria-label={`Chọn ${r.drug.name} - ${label}`}
                                checked={selected.has(r.id)}
                                disabled={!pending}
                                onCheckedChange={() => toggle(r.id)}
                              />
                            </TableCell>
                          )}
                          <TableCell>
                            <div className='max-w-48 min-w-32 font-medium break-words whitespace-normal'>{r.drug.name}</div>
                            {r.drug.code && <div className='text-muted-foreground font-mono text-xs'>{r.drug.code}</div>}
                          </TableCell>
                          <TableCell className='whitespace-nowrap'>{r.drug.registrationNumber ?? '-'}</TableCell>
                          <TableCell>
                            <div>{label}</div>
                            {r.isNew !== null && r.isNew !== undefined && (
                              <Badge
                                variant='outline'
                                className={
                                  r.isNew
                                    ? 'mt-1 border-sky-500/30 bg-sky-500/10 text-[10px] text-sky-700 dark:text-sky-400'
                                    : 'border-border bg-muted text-muted-foreground mt-1 text-[10px]'
                                }
                              >
                                {r.isNew ? 'Mới phát hiện' : 'Chưa xử lý từ đợt trước'}
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell>
                            <ValueCell
                              title={`${label} - giá trị hiện tại`}
                              value={formatConflictValue(r.field, r.localValue)}
                              onFull={setFull}
                            />
                          </TableCell>
                          <TableCell>
                            <ValueCell
                              title={`${label} - giá trị CSDL Dược`}
                              value={formatConflictValue(r.field, r.sourceValue)}
                              onFull={setFull}
                            />
                          </TableCell>
                          <TableCell className='whitespace-nowrap tabular-nums'>{formatDateTime(r.detectedAt)}</TableCell>
                          <TableCell>
                            <Badge variant='outline' className={STATUS_CLASS[r.status]}>
                              {CONFLICT_STATUS_LABELS[r.status as ConflictStatus] ?? r.status}
                            </Badge>
                          </TableCell>
                          {editable && (
                            <TableCell className='sticky right-0 z-10 bg-background shadow-[-8px_0_8px_-8px_rgba(0,0,0,0.15)] text-end whitespace-nowrap group-hover/row:bg-muted group-data-[state=selected]/row:bg-muted'>
                              {pending && (
                                <div className='flex justify-end gap-1'>
                                  <Button
                                    size='sm'
                                    variant='outline'
                                    disabled={busy}
                                    onClick={() => submit([r.id], 'KEEP_LOCAL')}
                                  >
                                    Giữ bản hiện tại
                                  </Button>
                                  <Button size='sm' disabled={busy} onClick={() => submit([r.id], 'TAKE_SOURCE')}>
                                    Lấy bản CSDL Dược
                                  </Button>
                                </div>
                              )}
                            </TableCell>
                          )}
                        </TableRow>
                      )
                    })
                  )}
                </TableBody>
              </Table>
            </div>
          )}

          {!error && data && data.total > 0 && (
            <div className='flex items-center justify-between text-sm'>
              <span className='text-muted-foreground tabular-nums'>{formatSyncNum(data.total)} xung đột</span>
              <div className='flex items-center gap-2'>
                <Button variant='outline' size='sm' disabled={page <= 1} onClick={() => goPage(page - 1)}>
                  Trước
                </Button>
                <span className='whitespace-nowrap tabular-nums'>
                  Trang {page} / {totalPages}
                </span>
                <Button variant='outline' size='sm' disabled={page >= totalPages} onClick={() => goPage(page + 1)}>
                  Sau
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      <Dialog open={!!full} onOpenChange={(o) => !o && setFull(null)}>
        <DialogContent className='max-h-[85vh] overflow-y-auto sm:max-w-2xl'>
          <DialogHeader className='text-start'>
            <DialogTitle>{full?.title}</DialogTitle>
            <DialogDescription className='sr-only'>Giá trị đầy đủ</DialogDescription>
          </DialogHeader>
          <p className='text-sm break-words whitespace-pre-wrap'>{full?.value}</p>
        </DialogContent>
      </Dialog>
    </section>
  )
}
