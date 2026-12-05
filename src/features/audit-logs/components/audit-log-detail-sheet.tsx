import { useState } from 'react'
import { Copy } from 'lucide-react'
import { toast } from 'sonner'
import { AUDIT_ACTION_LABELS, type AuditLog } from '@/api/contract'
import { beChangedFields, beOnBehalfOf, beEnumValueLabel, beFieldLabel, beStatusLabel } from '@/api/adapters/be-audit-describe'
import {
  AUDIT_SEVERITY_BADGE_CLASS, AUDIT_SEVERITY_LABELS, auditEventLabel,
} from '@/api/adapters/be-audit-events'
import { useAuditEntityHistory } from '@/api/hooks/use-audit-logs'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { formatDateTime, formatMoney } from '@/lib/format-display'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { entityTypeLabel } from '../data/audit-labels'

type Rec = Record<string, unknown>
const asRec = (v: unknown): Rec => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Rec) : {})

const MONEY_FIELDS = new Set(['totalAmount', 'paidAmount', 'amount', 'lossValue', 'refundAmount'])
const MAX_JSON_LEN = 80

/** Giá trị một ô Trước/Sau: trạng thái → nhãn VN, tiền → định dạng, object/array → JSON rút gọn. */
function formatCell(key: string, v: unknown, entityType: string): string {
  if (v === undefined || v === null) return '-'
  if (key === 'status') return beStatusLabel(v, entityType)
  const enumLabel = beEnumValueLabel(key, v)
  if (enumLabel) return enumLabel
  if (MONEY_FIELDS.has(key) && Number.isFinite(Number(v))) return formatMoney(Number(v))
  if (typeof v === 'object') {
    const s = JSON.stringify(v)
    return s.length > MAX_JSON_LEN ? `${s.slice(0, MAX_JSON_LEN)}…` : s
  }
  return String(v)
}

const sameValue = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className='grid grid-cols-[7rem_1fr] gap-2 text-sm'>
      <span className='text-muted-foreground'>{label}</span>
      <span className='break-words'>{children}</span>
    </div>
  )
}

const copyText = async (text: string, what: string) => {
  try {
    await navigator.clipboard.writeText(text)
    toast.success(`Đã sao chép ${what}`)
  } catch {
    toast.error('Không sao chép được, hãy chọn và copy thủ công')
  }
}

function CopyableCode({ value, what }: { value: string; what: string }) {
  return (
    <span className='inline-flex items-center gap-1'>
      <code className='bg-muted rounded px-1.5 py-0.5 text-xs break-all'>{value}</code>
      <Button type='button' variant='ghost' size='icon' className='size-6 shrink-0' aria-label={`Sao chép ${what}`}
        onClick={() => void copyText(value, what)}>
        <Copy className='size-3.5' />
      </Button>
    </span>
  )
}

/** Chi nhánh của dòng: `branch` null khi dòng thuộc nhiều chi nhánh hoặc toàn chuỗi (audit v2.1). */
function branchText(log: AuditLog): string {
  if (log.be?.branchName) return log.be.branchName
  const n = log.be?.branchIds.length ?? 0
  return n > 1 ? `Nhiều chi nhánh (${n})` : 'Toàn hệ thống'
}

/**
 * Lịch sử đầy đủ của đối tượng (`GET /audit-log/entity/:type/:id`, audit v2.1) — chỉ tải khi bấm để không gọi BE
 * mỗi lần mở chi tiết.
 */
function EntityHistory({ log }: { log: AuditLog }) {
  const [shown, setShown] = useState(false)
  const { data, isLoading, error, hasNextPage, isFetchingNextPage, fetchNextPage } = useAuditEntityHistory(
    shown ? { entityType: log.entityType, entityId: log.entityId } : null
  )
  const items = data?.pages.flatMap((p) => p.items) ?? []
  if (!shown) {
    return (
      <Button variant='outline' size='sm' onClick={() => setShown(true)}>
        Xem toàn bộ lịch sử của đối tượng này
      </Button>
    )
  }
  if (isLoading) return <p className='text-muted-foreground text-sm'>Đang tải lịch sử…</p>
  if (error) return <p className='text-destructive text-sm'>Không tải được lịch sử đối tượng.</p>
  return (
    <div className='space-y-2'>
      <ol className='space-y-1.5 border-s ps-3 text-sm'>
        {items.map((it) => (
          <li key={it.id} className={cn(it.id === log.id && 'font-medium')}>
            <span className='text-muted-foreground tabular-nums'>{formatDateTime(it.at)}</span> · {it.actorName}
            <div>{it.summary}</div>
            {it.be?.reason && <div className='text-muted-foreground text-xs'>Lý do: {it.be.reason}</div>}
          </li>
        ))}
      </ol>
      {hasNextPage && (
        <Button variant='ghost' size='sm' disabled={isFetchingNextPage} onClick={() => void fetchNextPage()}>
          {isFetchingNextPage ? 'Đang tải…' : 'Tải thêm'}
        </Button>
      )}
    </div>
  )
}

/** Sheet chi tiết một dòng nhật ký BE (R12): thông tin chung + bảng Trường | Trước | Sau. */
export function AuditLogDetailSheet({ log, onClose }: { log: AuditLog | null; onClose: () => void }) {
  const before = asRec(log?.be?.before)
  const after = asRec(log?.be?.after)
  // Hợp khoá before/after, giữ thứ tự xuất hiện; dòng không đổi vẫn hiện để thấy đủ ngữ cảnh.
  const keys = log ? [...new Set([...Object.keys(before), ...Object.keys(after)])] : []

  return (
    <Sheet open={!!log} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className='w-full overflow-y-auto sm:max-w-xl'>
        {log && (
          <>
            <SheetHeader>
              <SheetTitle>Chi tiết thao tác</SheetTitle>
              <SheetDescription>{log.summary}</SheetDescription>
            </SheetHeader>
            <div className='space-y-2 px-4 pb-4'>
              <Field label='Thời điểm'>{formatDateTime(log.at)}</Field>
              <Field label='Người thực hiện'>{log.actorName}</Field>
              <Field label='Hành động'>{AUDIT_ACTION_LABELS[log.action]}</Field>
              {log.be?.event && <Field label='Sự kiện'>{auditEventLabel(log.be.event)}</Field>}
              {log.be?.severity != null && (
                <Field label='Mức độ'>
                  <Badge variant='outline' className={AUDIT_SEVERITY_BADGE_CLASS[log.be.severity]}>
                    {AUDIT_SEVERITY_LABELS[log.be.severity]}
                  </Badge>
                </Field>
              )}
              {log.be?.actorRoleCode && <Field label='Vai trò lúc làm'>{log.be.actorRoleCode}</Field>}
              <Field label='Đối tượng'>
                {log.entityLabel || entityTypeLabel(log.entityType)}
              </Field>
              <Field label='Mã đối tượng'>
                <CopyableCode value={log.entityId} what='mã đối tượng' />
              </Field>
              <Field label='Chi nhánh'>{branchText(log)}</Field>
              {log.be?.amount != null && Number.isFinite(Number(log.be.amount)) && (
                <Field label='Số tiền'>{formatMoney(Number(log.be.amount))}</Field>
              )}
              <Field label='Địa chỉ IP'>{log.be?.ipAddress ?? '-'}</Field>
              {log.be?.reason && <Field label='Lý do'>{log.be.reason}</Field>}
              {log.be && beChangedFields(log.be.metadata).length > 0 && (
                <Field label='Trường đã đổi'>
                  {beChangedFields(log.be.metadata).join(', ')}
                  <span className='text-muted-foreground block text-xs'>Hệ thống chỉ ghi tên trường, không lưu giá trị.</span>
                </Field>
              )}
              {log.be && beOnBehalfOf(log.be.metadata) && (
                <Field label='Làm hộ cho'>{beOnBehalfOf(log.be.metadata)!.fullName} (người lập đơn)</Field>
              )}
              {log.be?.requestId && (
                <Field label='Mã truy vết'>
                  <CopyableCode value={log.be.requestId} what='mã truy vết' />
                </Field>
              )}

              <h4 className='pt-3 text-sm font-medium'>Dữ liệu trước / sau</h4>
              {keys.length === 0 ? (
                <p className='text-muted-foreground text-sm'>Bản ghi không lưu dữ liệu trước/sau.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Trường</TableHead>
                      <TableHead>Trước</TableHead>
                      <TableHead>Sau</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {keys.map((k) => (
                      <TableRow key={k} className={sameValue(before[k], after[k]) ? undefined : 'bg-amber-500/5'}>
                        <TableCell className='align-top font-medium'>{beFieldLabel(k)}</TableCell>
                        <TableCell className='align-top break-all whitespace-normal'>{formatCell(k, before[k], log.entityType)}</TableCell>
                        <TableCell className='align-top break-all whitespace-normal'>{formatCell(k, after[k], log.entityType)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}

              {log.be && (
                <>
                  <h4 className='pt-3 text-sm font-medium'>Lịch sử đối tượng</h4>
                  {/* key: đổi dòng đang xem thì thu gọn lại lịch sử. */}
                  <EntityHistory key={log.id} log={log} />
                </>
              )}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
