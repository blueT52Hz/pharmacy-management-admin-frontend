import type { InteractionWarning } from '@/api/contract'
import type { DrugSafetyNotes } from '@/api/hooks/use-drug-safety-notes'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { requiredWarnings } from '../lib/interaction-approvals'
import { summarizeDrugLine, type DetailTab } from '../lib/line-interaction-summary'
import type { PosSale } from '../lib/use-pos-sale'
import { DrugSafetyNoteList } from './drug-safety-note-list'
import { InteractionPairCard } from './interaction-pair-card'

export type DetailTarget = { drugId: string; tab: DetailTab }

type Props = {
  /** null = đóng. */
  target: DetailTarget | null
  onClose: () => void
  sale: PosSale
  notes?: DrugSafetyNotes
  notesLoading: boolean
  notesFailed: boolean
  onApprove: (warning: InteractionWarning) => void
}

/** Ngăn bên trái (không che giỏ hàng): cảnh báo thuốc - thuốc, thuốc - bệnh, thuốc - thức ăn của một thuốc trong giỏ. */
export function InteractionDetailSheet({ target, onClose, sale, notes, notesLoading, notesFailed, onApprove }: Props) {
  return (
    <Sheet open={target !== null} onOpenChange={(open) => !open && onClose()}>
      {/* Luôn chừa chỗ cho thanh cuộn: đổi tab, thu gọn thẻ không làm bố cục co giãn. */}
      <SheetContent side='left' className='w-full gap-0 [scrollbar-gutter:stable] sm:max-w-lg'>
        {target && (
          <DetailBody key={`${target.drugId}-${target.tab}`} target={target} sale={sale} notes={notes}
            notesLoading={notesLoading} notesFailed={notesFailed} onApprove={onApprove} />
        )}
      </SheetContent>
    </Sheet>
  )
}

function DetailBody({ target, sale, notes, notesLoading, notesFailed, onApprove }:
  Omit<Props, 'target' | 'onClose'> & { target: DetailTarget }) {
  const { gate, lines, drugById, canSell } = sale
  const summary = summarizeDrugLine(target.drugId, gate.check, notes, gate.isApproved)
  const nameOf = (drugId: string) => drugById.get(drugId)?.name ?? '(thuốc đã xoá)'
  const buyersOf = (drugId: string) =>
    [...new Set(lines.filter((l) => l.drugId === drugId).map((l) => l.forWhom?.trim() || 'chưa gán'))].join(', ')
  const required = new Set(requiredWarnings(summary.real))
  const count = summary.real.length + summary.risk.length

  const card = (warning: InteractionWarning, risk: boolean) => (
    <InteractionPairCard key={warning.id} warning={warning} risk={risk}
      buyers={warning.drugIds.map((id) => `${nameOf(id)} (${buyersOf(id)})`).join('; ')}
      required={required.has(warning)}
      approved={gate.isApproved(warning)}
      approverName={gate.approvalOf(warning)?.approverName ?? gate.override?.approverName}
      onApprove={canSell ? () => onApprove(warning) : undefined} />
  )

  return (
    <>
      <SheetHeader className='pe-12'>
        <SheetTitle>{nameOf(target.drugId)}</SheetTitle>
        <SheetDescription>Mua cho: {buyersOf(target.drugId)}</SheetDescription>
      </SheetHeader>
      <Tabs defaultValue={target.tab} className='px-4 pb-4'>
        <TabsList className='w-full'>
          <TabsTrigger value='drug'>Thuốc ({count})</TabsTrigger>
          {gate.realMode && <TabsTrigger value='disease'>Bệnh ({summary.diseaseCount})</TabsTrigger>}
          {gate.realMode && <TabsTrigger value='food'>Thức ăn ({summary.foodCount})</TabsTrigger>}
        </TabsList>
        <TabsContent value='drug' className='space-y-2'>
          {summary.uncheckedReason && (
            <p className='text-muted-foreground rounded-md border border-dashed p-3 text-sm'>
              Chưa kiểm tra được đầy đủ: {summary.uncheckedReason}. Không có cảnh báo không có nghĩa là an toàn.
            </p>
          )}
          {count === 0 && <p className='text-muted-foreground text-sm'>Không phát hiện tương tác với thuốc khác trong giỏ.</p>}
          {summary.real.map((w) => card(w, false))}
          {summary.risk.map((w) => card(w, true))}
        </TabsContent>
        <TabsContent value='disease'>
          <DrugSafetyNoteList items={notes?.diseases ?? []} loading={notesLoading} failed={notesFailed}
            hasData={notes?.hasData ?? false} emptyText='Chưa ghi nhận lưu ý với bệnh lý.' />
        </TabsContent>
        <TabsContent value='food'>
          <DrugSafetyNoteList items={notes?.foods ?? []} loading={notesLoading} failed={notesFailed}
            hasData={notes?.hasData ?? false} emptyText='Chưa ghi nhận lưu ý với thức ăn, đồ uống.' />
        </TabsContent>
      </Tabs>
    </>
  )
}
