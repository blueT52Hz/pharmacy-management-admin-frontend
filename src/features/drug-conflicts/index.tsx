import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import {
  CONFLICT_FIELDS, CONFLICT_STATUS_LABELS, useDrugConflicts, useResolveDrugConflicts, type ConflictChoice,
  type ConflictStatus, type DrugConflict,
} from '@/api/hooks/use-drug-conflicts'
import { SPECIAL_CONTROL_TYPE_LABELS } from '@/api/contract/special-control-type'
import { useCan } from '@/hooks/use-can'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { formatDateTime } from '@/lib/format-display'
import { getApiError, isForbiddenError } from '@/lib/get-api-error'
import { ConfigDrawer } from '@/components/config-drawer'
import { ForbiddenNotice } from '@/components/forbidden-notice'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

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

/** Giá trị gọn: dài quá thì cắt, bấm "Xem đầy đủ" mở hộp thoại. */
function ValueCell({ title, value, onFull }: { title: string; value?: string | null; onFull: (f: Full) => void }) {
  if (value === null || value === undefined || value === '') return <span className='text-muted-foreground'>(trống)</span>
  const long = value.length > LONG
  return (
    <div className='max-w-60 text-sm'>
      <span className='line-clamp-2 break-words' title={long ? undefined : value}>{value}</span>
      {long && (
        <button type='button' className='text-primary text-xs underline' onClick={() => onFull({ title, value })}>
          Xem đầy đủ
        </button>
      )}
    </div>
  )
}

/**
 * Màn "Xung đột dữ liệu thuốc": giá trị nhập tay khác giá trị CSDL Dược khi đồng bộ. Duyệt từng dòng hoặc hàng loạt
 * (giữ bản hiện tại / lấy bản CSDL Dược). Xem cần `drug:conflict:read`, duyệt cần `drug:conflict:resolve`.
 */
export function DrugConflicts() {
  const canView = useCan('drug:conflict:read')
  const canResolve = useCan('drug:conflict:resolve')
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState<ConflictStatus | undefined>('PENDING')
  const [field, setField] = useState<string | undefined>()
  const [input, setInput] = useState('')
  const search = useDebouncedValue(input.trim(), 300)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [full, setFull] = useState<Full>(null)
  const resolve = useResolveDrugConflicts()

  const { data, isLoading, isFetching, error } = useDrugConflicts(
    { page, limit: PAGE_SIZE, status, field, search: search || undefined },
    canView
  )
  const rows = data?.hits ?? []
  const totalPages = Math.max(data?.totalPages ?? 1, 1)
  const pendingRows = rows.filter((r) => r.status === 'PENDING')

  // Đổi bộ lọc/trang thì bỏ chọn.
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
      ids.map((id) => ({ id, choice })),
      {
        onSuccess: (r) => {
          setSelected(new Set())
          toast.success(
            `Đã duyệt ${r.resolved} xung đột (${choice === 'KEEP_LOCAL' ? 'giữ bản hiện tại' : 'lấy bản CSDL Dược'})`
          )
        },
        onError: (e) => toast.error(getApiError(e)?.message ?? 'Không duyệt được xung đột, vui lòng thử lại'),
      }
    )
  const busy = resolve.isPending

  return (
    <>
      <Header fixed>
        <Search className='me-auto' />
        <ThemeSwitch />
        <ConfigDrawer />
        <ProfileDropdown />
      </Header>

      <Main className='flex flex-1 flex-col gap-4 sm:gap-6'>
        <div data-tour='drug-conflicts-header'>
          <h2 className='text-2xl font-bold tracking-tight'>Xung đột dữ liệu thuốc</h2>
          <p className='text-muted-foreground'>
            Thuốc đã được sửa tay nhưng CSDL Dược có giá trị khác. Hệ thống giữ bản hiện tại cho tới khi bạn duyệt.
          </p>
        </div>
        {!canView ? (
          <ForbiddenNotice what='xung đột dữ liệu thuốc' />
        ) : (
          <>
            <div data-tour='drug-conflicts-filters' className='flex flex-wrap items-center gap-2'>
              <Input
                aria-label='Tìm thuốc'
                placeholder='Tìm tên thuốc, mã, số đăng ký...'
                value={input}
                onChange={(e) => { setInput(e.target.value); resetPage() }}
                className='h-8 w-64'
              />
              <Select value={status ?? ALL} onValueChange={(v) => { setStatus(v === ALL ? undefined : (v as ConflictStatus)); resetPage() }}>
                <SelectTrigger size='sm' className='h-8 w-52' aria-label='Trạng thái'>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>Mọi trạng thái</SelectItem>
                  {(Object.keys(CONFLICT_STATUS_LABELS) as ConflictStatus[]).map((s) => (
                    <SelectItem key={s} value={s}>{CONFLICT_STATUS_LABELS[s]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={field ?? ALL} onValueChange={(v) => { setField(v === ALL ? undefined : v); resetPage() }}>
                <SelectTrigger size='sm' className='h-8 w-52' aria-label='Trường dữ liệu'>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>Mọi trường</SelectItem>
                  {CONFLICT_FIELDS.map((f) => (
                    <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {isFetching && !isLoading && <Loader2 className='text-muted-foreground size-4 animate-spin' />}
              {canResolve && selected.size > 0 && (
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
              isForbiddenError(error) ? (
                <ForbiddenNotice what='xung đột dữ liệu thuốc' />
              ) : (
                <Alert variant='destructive'>
                  <AlertTitle>Không tải được danh sách xung đột</AlertTitle>
                  <AlertDescription>{getApiError(error)?.message ?? 'Đã có lỗi xảy ra, vui lòng thử lại.'}</AlertDescription>
                </Alert>
              )
            ) : (
              <div data-tour='drug-conflicts-table' className='overflow-x-auto rounded-md border'>
                <Table className='min-w-4xl'>
                  <TableHeader>
                    <TableRow>
                      {canResolve && (
                        <TableHead className='w-10'>
                          <Checkbox
                            aria-label='Chọn tất cả xung đột chờ duyệt trong trang'
                            checked={allChecked}
                            disabled={pendingRows.length === 0}
                            onCheckedChange={(v) => setSelected(v === true ? new Set(pendingRows.map((r) => r.id)) : new Set())}
                          />
                        </TableHead>
                      )}
                      <TableHead>Thuốc</TableHead>
                      <TableHead>Số ĐK</TableHead>
                      <TableHead>Trường</TableHead>
                      <TableHead>Giá trị hiện tại</TableHead>
                      <TableHead>Giá trị CSDL Dược</TableHead>
                      <TableHead>Ngày phát hiện</TableHead>
                      <TableHead>Trạng thái</TableHead>
                      {canResolve && <TableHead className='text-end'>Duyệt</TableHead>}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {isLoading ? (
                      Array.from({ length: 5 }).map((_, i) => (
                        <TableRow key={i}>
                          <TableCell colSpan={canResolve ? 9 : 7}><Skeleton className='h-8 w-full' /></TableCell>
                        </TableRow>
                      ))
                    ) : rows.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={canResolve ? 9 : 7} className='h-24 text-center'>Không có xung đột nào khớp bộ lọc</TableCell>
                      </TableRow>
                    ) : (
                      rows.map((r: DrugConflict) => {
                        const pending = r.status === 'PENDING'
                        const label = r.fieldLabel ?? r.field
                        return (
                          <TableRow key={r.id} data-state={selected.has(r.id) ? 'selected' : undefined}>
                            {canResolve && (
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
                              <div className='max-w-52 font-medium'>{r.drug.name}</div>
                              {r.drug.code && <div className='text-muted-foreground font-mono text-xs'>{r.drug.code}</div>}
                            </TableCell>
                            <TableCell className='whitespace-nowrap'>{r.drug.registrationNumber ?? '—'}</TableCell>
                            <TableCell>{label}</TableCell>
                            <TableCell><ValueCell title={`${label} — giá trị hiện tại`} value={formatConflictValue(r.field, r.localValue)} onFull={setFull} /></TableCell>
                            <TableCell><ValueCell title={`${label} — giá trị CSDL Dược`} value={formatConflictValue(r.field, r.sourceValue)} onFull={setFull} /></TableCell>
                            <TableCell className='whitespace-nowrap tabular-nums'>{formatDateTime(r.detectedAt)}</TableCell>
                            <TableCell>
                              <Badge variant='outline' className={STATUS_CLASS[r.status]}>
                                {CONFLICT_STATUS_LABELS[r.status as ConflictStatus] ?? r.status}
                              </Badge>
                            </TableCell>
                            {canResolve && (
                              <TableCell className='text-end whitespace-nowrap'>
                                {pending && (
                                  <div className='flex justify-end gap-1'>
                                    <Button size='sm' variant='outline' disabled={busy} onClick={() => submit([r.id], 'KEEP_LOCAL')}>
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
              <div data-tour='drug-conflicts-pagination' className='flex items-center justify-between text-sm'>
                <span className='text-muted-foreground'>{data.total} xung đột</span>
                <div className='flex items-center gap-2'>
                  <Button variant='outline' size='sm' disabled={page <= 1} onClick={() => goPage(page - 1)}>Trước</Button>
                  <span className='tabular-nums'>Trang {page} / {totalPages}</span>
                  <Button variant='outline' size='sm' disabled={page >= totalPages} onClick={() => goPage(page + 1)}>Sau</Button>
                </div>
              </div>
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
          </>
        )}
      </Main>
    </>
  )
}
