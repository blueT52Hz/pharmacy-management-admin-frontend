import { useState } from 'react'
import { toast } from 'sonner'
import type { StockCountDetail } from '@/api/contract'
import { useStockCount, useUpdateCountLines } from '@/api/hooks/use-stock-counts'
import { useTransferLineInfo } from '@/features/stock-transfers/components/use-transfer-line-info'
import { formatLotNumber } from '@/lib/default-lot'
import { getApiError } from '@/lib/get-api-error'
import { canCompleteCount } from '@/lib/stock-count-permissions'
import { containsVi } from '@/lib/text'
import { useSession } from '@/hooks/use-can'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  draftDiff,
  parseCounted,
  sameDraft,
  savedDraft,
  type EntryDraft,
} from './count-entry-draft'
import { CountEntryFooter } from './count-entry-footer'
import { CountEntryRow } from './count-entry-row'
import { summarizeCount } from './stock-count-stats'
import { useStockCountsContext } from './stock-counts-provider'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  count: StockCountDetail
}

/**
 * Nhập số đếm. Lưu được TỪNG PHẦN: thủ kho đếm dần cả buổi, mỗi lần "Lưu" chỉ
 * gửi các dòng đã đổi so với bản đã lưu trên server.
 */
export function CountEntrySheet({ open, onOpenChange, count }: Props) {
  const session = useSession()
  const { setOpen } = useStockCountsContext()
  // Dữ liệu sống: sau khi lưu, bản đã lưu cập nhật để tính "dòng chưa lưu" đúng.
  const { data: live } = useStockCount(count.id)
  const lines = (live ?? count).lines
  const update = useUpdateCountLines()
  const info = useTransferLineInfo()

  const [drafts, setDrafts] = useState<Record<string, EntryDraft>>({})
  const [q, setQ] = useState('')
  const [onlyUncounted, setOnlyUncounted] = useState(false)
  const [onlyDiff, setOnlyDiff] = useState(false)

  const draftOf = (id: string, saved: EntryDraft) => drafts[id] ?? saved

  const view = lines.map((l) => {
    const saved = savedDraft(l)
    const draft = draftOf(l.id, saved)
    return { line: l, saved, draft, diff: draftDiff(l, draft) }
  })

  const dirty = view.filter((v) => !sameDraft(v.draft, v.saved))
  const summary = summarizeCount(
    view.map((v) => {
      const n = parseCounted(v.draft.counted)
      return { systemQty: v.line.systemQty, countedQty: typeof n === 'number' ? n : null }
    })
  )
  const missingReason = view.filter(
    (v) => v.diff !== null && v.diff !== 0 && !v.draft.reason.trim()
  ).length

  const shown = view.filter((v) => {
    const meta = info(v.line)
    if (
      q.trim() &&
      !containsVi(meta.drugName, q) &&
      !containsVi(meta.lotNumber, q) &&
      !containsVi(formatLotNumber(meta.lotNumber), q)
    ) {
      return false
    }
    if (onlyUncounted && v.draft.counted.trim() !== '') return false
    if (onlyDiff && (v.diff === null || v.diff === 0)) return false
    return true
  })

  /** Trả true nếu lưu xong (hoặc không có gì để lưu). */
  const save = async (): Promise<boolean> => {
    if (dirty.length === 0) return true
    const bad = dirty.find((v) => parseCounted(v.draft.counted) === 'invalid')
    if (bad) {
      toast.error(`Lô ${formatLotNumber(info(bad.line).lotNumber)}: số đếm phải là số nguyên không âm`)
      return false
    }
    try {
      await update.mutateAsync({
        id: count.id,
        input: {
          lines: dirty.map((v) => {
            const n = parseCounted(v.draft.counted) as number | null
            const hasDiff = n !== null && n !== v.line.systemQty
            return {
              lineId: v.line.id,
              countedQty: n,
              // Lý do chỉ có nghĩa khi lệch.
              reason: hasDiff ? v.draft.reason.trim() || undefined : undefined,
            }
          }),
        },
      })
      toast.success(`Đã lưu ${dirty.length} dòng`)
      return true
    } catch (error) {
      toast.error(getApiError(error)?.message ?? 'Đã có lỗi xảy ra!')
      return false
    }
  }

  const handleComplete = async () => {
    // Hoàn tất tính trên số đã LƯU, nên phải lưu trước khi chuyển sang dialog hoàn tất.
    if (await save()) setOpen('complete')
  }

  const handleOpenChange = (v: boolean) => {
    if (!v && dirty.length > 0 && !window.confirm('Còn dòng chưa lưu. Đóng và bỏ các thay đổi?')) {
      return
    }
    onOpenChange(v)
  }

  const canComplete = !!session && canCompleteCount(session, count)

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent className='flex w-full flex-col sm:max-w-5xl'>
        <SheetHeader className='text-start'>
          <SheetTitle>Nhập số đếm — {count.code}</SheetTitle>
          <SheetDescription>
            Đếm thực tế rồi gõ vào ô &quot;Số đếm&quot;. Có thể lưu từng phần và quay lại đếm tiếp.
          </SheetDescription>
        </SheetHeader>

        <div className='flex flex-wrap items-center gap-4 px-4'>
          <Input
            placeholder='Tìm theo tên thuốc, số lô...'
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className='h-8 w-full sm:w-72'
          />
          <Label className='flex items-center gap-2 font-normal'>
            <Checkbox checked={onlyUncounted} onCheckedChange={(v) => setOnlyUncounted(v === true)} />
            Chỉ hiện dòng chưa đếm
          </Label>
          <Label className='flex items-center gap-2 font-normal'>
            <Checkbox checked={onlyDiff} onCheckedChange={(v) => setOnlyDiff(v === true)} />
            Chỉ hiện dòng lệch
          </Label>
        </div>

        <div className='flex-1 overflow-auto px-4'>
          <Table>
            <TableHeader className='bg-background sticky top-0 z-10'>
              <TableRow>
                <TableHead>Thuốc</TableHead>
                <TableHead>Số lô</TableHead>
                <TableHead>HSD</TableHead>
                <TableHead className='text-end'>Tồn hệ thống</TableHead>
                <TableHead className='text-end'>Số đếm</TableHead>
                <TableHead className='text-end'>Lệch</TableHead>
                <TableHead>Lý do</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {shown.map((v) => (
                <CountEntryRow
                  key={v.line.id}
                  line={v.line}
                  meta={info(v.line)}
                  draft={v.draft}
                  onChange={(next) => setDrafts((d) => ({ ...d, [v.line.id]: next }))}
                />
              ))}
            </TableBody>
          </Table>
          {shown.length === 0 && (
            <p className='text-muted-foreground py-8 text-center text-sm'>
              Không có dòng nào khớp bộ lọc
            </p>
          )}
        </div>

        <CountEntryFooter
          summary={summary}
          dirtyCount={dirty.length}
          missingReason={missingReason}
          saving={update.isPending}
          canComplete={canComplete}
          onSave={() => void save()}
          onComplete={handleComplete}
        />
      </SheetContent>
    </Sheet>
  )
}
