import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Info, RotateCw } from 'lucide-react'
import {
  SECURITY_EVENT_TYPE_LABELS, SECURITY_EVENT_TYPES, SECURITY_OUTCOME_LABELS, securityFeedKey, securityRangeIssue,
  useSecurityEventFeed, type SecurityEvent, type SecurityEventFilter, type SecurityOutcome,
} from '@/api/hooks/use-security-events'
import { AUDIT_SEVERITY_BADGE_CLASS, AUDIT_SEVERITY_LABELS } from '@/api/adapters/be-audit-events'
import { useCan } from '@/hooks/use-can'
import { getApiError, isForbiddenError } from '@/lib/get-api-error'
import { cn } from '@/lib/utils'
import { ActorFilter } from '@/components/actor-filter'
import { ConfigDrawer } from '@/components/config-drawer'
import { DateInput } from '@/components/date-input'
import { ForbiddenNotice } from '@/components/forbidden-notice'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { MultiSelectFilter } from '@/features/drugs/components/products-filter-multi-select'

const ALL = '__all__'

const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString('vi-VN', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit',
  })

const OUTCOME_CLASS: Record<string, string> = {
  SUCCESS: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
  FAILED: 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400',
  DENIED: 'border-destructive/30 bg-destructive/10 text-destructive',
}

/** Metadata BE (vd số lần sai, tên đăng nhập đã thử) → chuỗi ngắn "khoá: giá trị". */
function metadataText(m: unknown): string {
  if (!m || typeof m !== 'object' || Array.isArray(m)) return ''
  return Object.entries(m as Record<string, unknown>)
    .filter(([, v]) => v != null && v !== '')
    .map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : String(v)}`)
    .join(' · ')
}

/**
 * Màn "Sự kiện bảo mật" (audit v2.1): đăng nhập đúng/sai, nghi dò mật khẩu, đổi mật khẩu, thu hồi phiên… Chỉ
 * ADMIN/SUPER_ADMIN (`security-event:read`). Lọc theo loại, kết quả, IP, khoảng ngày (≤ 90 ngày).
 */
export function SecurityEvents() {
  const canView = useCan('security-event:read')
  const [types, setTypes] = useState<string[]>([])
  const [outcome, setOutcome] = useState<SecurityOutcome | undefined>()
  const [actorId, setActorId] = useState<string | undefined>()
  const [ipDraft, setIpDraft] = useState('')
  const [ip, setIp] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const rangeIssue = securityRangeIssue(fromDate, toDate)

  const filter: SecurityEventFilter = {
    types,
    outcome,
    ip,
    actorId,
    fromDate: rangeIssue ? undefined : fromDate,
    toDate: rangeIssue ? undefined : toDate,
  }
  const { data, isLoading, isFetching, error, hasNextPage, isFetchingNextPage, fetchNextPage } = useSecurityEventFeed(
    filter,
    canView
  )
  const qc = useQueryClient()
  // Feed không tự tải lại khi quay lại tab → nút "Làm mới" tải lại trang đầu (bỏ các trang đã "Tải thêm").
  const refresh = () => void qc.resetQueries({ queryKey: securityFeedKey(filter), exact: true })
  const refreshing = isFetching && !isFetchingNextPage
  const rows: SecurityEvent[] = data?.pages.flatMap((p) => p.items) ?? []
  const filtered = types.length > 0 || !!outcome || !!actorId || !!ip || !!fromDate || !!toDate

  const reset = () => {
    setTypes([])
    setOutcome(undefined)
    setActorId(undefined)
    setIpDraft('')
    setIp('')
    setFromDate('')
    setToDate('')
  }

  return (
    <>
      <Header fixed>
        <Search className='me-auto' />
        <ThemeSwitch />
        <ConfigDrawer />
        <ProfileDropdown />
      </Header>

      <Main className='flex flex-1 flex-col gap-4 sm:gap-6'>
        <div data-tour='security-events-header'>
          <h2 className='text-2xl font-bold tracking-tight'>Sự kiện bảo mật</h2>
          <p className='text-muted-foreground'>Đăng nhập, đổi mật khẩu, thu hồi phiên và các dấu hiệu dò mật khẩu.</p>
        </div>
        {!canView ? (
          <ForbiddenNotice what='sự kiện bảo mật' />
        ) : (
          <>
            <div data-tour='security-events-scope-note' className='bg-muted/50 text-muted-foreground flex items-start gap-2 rounded-md border px-3 py-2 text-sm'>
              <Info className='mt-0.5 size-4 shrink-0' />
              <p>
                Chỉ ghi sự kiện của nhân viên (không có khách hàng). Quản trị viên không thấy sự kiện của tài khoản
                quản trị toàn hệ thống.
              </p>
            </div>

            <div className='flex flex-col items-start gap-2 sm:flex-row sm:flex-wrap sm:items-center'>
              <div data-tour='security-events-type-filter' className='w-64'>
                <MultiSelectFilter
                  placeholder='Mọi loại sự kiện'
                  options={SECURITY_EVENT_TYPES.map((t) => ({ value: t, label: SECURITY_EVENT_TYPE_LABELS[t] }))}
                  value={types}
                  onChange={(v) => setTypes(v ?? [])}
                />
              </div>
              <Select value={outcome ?? ALL} onValueChange={(v) => setOutcome(v === ALL ? undefined : (v as SecurityOutcome))}>
                <SelectTrigger data-tour='security-events-outcome-filter' size='sm' className='h-8 w-40' aria-label='Kết quả'>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>Mọi kết quả</SelectItem>
                  {(Object.keys(SECURITY_OUTCOME_LABELS) as SecurityOutcome[]).map((o) => (
                    <SelectItem key={o} value={o}>
                      {SECURITY_OUTCOME_LABELS[o]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {/* BE không lọc sự kiện theo chi nhánh: danh sách nhân viên nhóm theo chi nhánh để chọn nhanh. */}
              <ActorFilter value={actorId} onChange={setActorId} />
              <Input
                data-tour='security-events-ip-filter'
                value={ipDraft}
                onChange={(e) => setIpDraft(e.target.value)}
                onBlur={() => setIp(ipDraft.trim())}
                onKeyDown={(e) => e.key === 'Enter' && setIp(ipDraft.trim())}
                placeholder='Địa chỉ IP (khớp đúng)'
                maxLength={45}
                className='h-8 w-44'
              />
              <label data-tour='security-events-date-range' className='text-muted-foreground flex items-center gap-1 text-sm'>
                Từ
                <DateInput aria-label='Từ ngày' value={fromDate} onChange={setFromDate} size='sm' className='w-36' />
              </label>
              <label className='text-muted-foreground flex items-center gap-1 text-sm'>
                Đến
                <DateInput aria-label='Đến ngày' value={toDate} onChange={setToDate} size='sm' className='w-36' />
              </label>
              <Button data-tour='security-events-refresh' variant='outline' size='sm' className='h-8' onClick={refresh} disabled={refreshing}>
                <RotateCw className={cn('size-4', refreshing && 'animate-spin')} />
                Làm mới
              </Button>
              {filtered && (
                <Button variant='ghost' className='h-8 px-2' onClick={reset}>
                  Bỏ lọc
                </Button>
              )}
            </div>
            {rangeIssue && <p className='text-destructive text-sm'>{rangeIssue} — bộ lọc ngày đang được bỏ qua.</p>}

            {error ? (
              isForbiddenError(error) ? (
                <ForbiddenNotice what='sự kiện bảo mật' />
              ) : (
                <Alert variant='destructive'>
                  <AlertTitle>Không tải được sự kiện bảo mật</AlertTitle>
                  <AlertDescription>{getApiError(error)?.message ?? 'Đã có lỗi xảy ra, vui lòng thử lại.'}</AlertDescription>
                </Alert>
              )
            ) : (
              <div data-tour='security-events-table' className='overflow-hidden rounded-md border'>
                <Table className='min-w-xl'>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Thời điểm</TableHead>
                      <TableHead>Sự kiện</TableHead>
                      <TableHead>Kết quả</TableHead>
                      <TableHead>Nhân viên</TableHead>
                      <TableHead>IP</TableHead>
                      <TableHead>Chi tiết</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {isLoading ? (
                      Array.from({ length: 6 }).map((_, i) => (
                        <TableRow key={i}>
                          <TableCell colSpan={6}>
                            <Skeleton className='h-8 w-full' />
                          </TableCell>
                        </TableRow>
                      ))
                    ) : rows.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className='h-24 text-center'>
                          {filtered ? 'Không có sự kiện nào khớp điều kiện lọc' : 'Chưa có sự kiện bảo mật nào'}
                        </TableCell>
                      </TableRow>
                    ) : (
                      rows.map((e) => {
                        const sev = (e.severity === 1 || e.severity === 2 ? e.severity : 0) as 0 | 1 | 2
                        return (
                          <TableRow key={e.id}>
                            <TableCell className='whitespace-nowrap tabular-nums'>{formatDateTime(e.createdAt)}</TableCell>
                            <TableCell>
                              <div>{SECURITY_EVENT_TYPE_LABELS[e.type] ?? e.type}</div>
                              {sev > 0 && (
                                <Badge variant='outline' className={cn('mt-1 text-[11px]', AUDIT_SEVERITY_BADGE_CLASS[sev])}>
                                  {AUDIT_SEVERITY_LABELS[sev]}
                                </Badge>
                              )}
                            </TableCell>
                            <TableCell>
                              <Badge variant='outline' className={OUTCOME_CLASS[e.outcome]}>
                                {SECURITY_OUTCOME_LABELS[e.outcome as SecurityOutcome] ?? e.outcome}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              {e.actor?.fullName ?? <span className='text-muted-foreground'>—</span>}
                              {e.actorRoleCode && <div className='text-muted-foreground text-xs'>{e.actorRoleCode}</div>}
                            </TableCell>
                            <TableCell className='font-mono text-xs'>{e.ipAddress ?? '—'}</TableCell>
                            <TableCell className='text-muted-foreground max-w-xs text-xs break-words whitespace-normal'>
                              {metadataText(e.metadata) || '—'}
                            </TableCell>
                          </TableRow>
                        )
                      })
                    )}
                  </TableBody>
                </Table>
              </div>
            )}
            {!error && !isLoading && rows.length > 0 && (
              <div data-tour='security-events-load-more' className='flex items-center justify-center gap-3 text-sm'>
                <span className='text-muted-foreground'>Đã hiện {rows.length} sự kiện</span>
                {hasNextPage ? (
                  <Button variant='outline' size='sm' disabled={isFetchingNextPage} onClick={() => void fetchNextPage()}>
                    {isFetchingNextPage ? 'Đang tải…' : 'Tải thêm'}
                  </Button>
                ) : (
                  <span className='text-muted-foreground'>Đã hết</span>
                )}
              </div>
            )}
          </>
        )}
      </Main>
    </>
  )
}
