import { Copy } from 'lucide-react'
import { toast } from 'sonner'
import { AUDIT_ACTION_LABELS, type AuditLog } from '@/api/contract'
import { beEnumValueLabel, beFieldLabel, beStatusLabel } from '@/api/adapters/be-audit-describe'
import { formatDateTime, formatMoney } from '@/lib/format-display'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { entityTypeLabel } from '../data/audit-labels'

type Rec = Record<string, unknown>
const asRec = (v: unknown): Rec => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Rec) : {})

const MONEY_FIELDS = new Set(['totalAmount', 'paidAmount', 'amount', 'lossValue'])
const MAX_JSON_LEN = 80

/** Giá trị một ô Trước/Sau: trạng thái → nhãn VN, tiền → định dạng, object/array → JSON rút gọn. */
function formatCell(key: string, v: unknown, entityType: string): string {
  if (v === undefined || v === null) return '—'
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

const copyId = async (id: string) => {
  try {
    await navigator.clipboard.writeText(id)
    toast.success('Đã sao chép mã đối tượng')
  } catch {
    toast.error('Không sao chép được, hãy chọn và copy thủ công')
  }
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
              <Field label='Đối tượng'>
                {log.entityLabel || entityTypeLabel(log.entityType)}
              </Field>
              <Field label='Mã đối tượng'>
                <span className='inline-flex items-center gap-1'>
                  <code className='bg-muted rounded px-1.5 py-0.5 text-xs'>{log.entityId}</code>
                  <Button type='button' variant='ghost' size='icon' className='size-6' aria-label='Sao chép mã đối tượng'
                    onClick={() => void copyId(log.entityId)}>
                    <Copy className='size-3.5' />
                  </Button>
                </span>
              </Field>
              <Field label='Chi nhánh'>{log.be?.branchName ?? 'Toàn hệ thống'}</Field>
              <Field label='Địa chỉ IP'>{log.be?.ipAddress ?? '—'}</Field>
              {log.be?.reason && <Field label='Lý do'>{log.be.reason}</Field>}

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
                        <TableCell className='align-top break-all'>{formatCell(k, before[k], log.entityType)}</TableCell>
                        <TableCell className='align-top break-all'>{formatCell(k, after[k], log.entityType)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
