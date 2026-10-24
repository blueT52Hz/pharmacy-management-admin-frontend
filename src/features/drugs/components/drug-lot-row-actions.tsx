import { useState } from 'react'
import { DotsHorizontalIcon } from '@radix-ui/react-icons'
import type { BatchStatus } from '@/api/contract'
import { useCan } from '@/hooks/use-can'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { BatchRecallDialog } from '@/components/stock-ledger/batch-recall-dialog'
import { BatchStatusDialog, type BatchActionTarget } from '@/components/stock-ledger/batch-status-dialog'

type DialogState = { kind: 'status'; status: BatchStatus } | { kind: 'recall' } | null

/**
 * Menu "…" cuối dòng lô (tab Lô – HSD, chế độ BE): Cách ly / Thu hồi / Mở khoá lô này, Thu hồi theo số lô.
 * Ẩn hẳn khi thiếu quyền `stock-batch:block`. Dialog nằm ngay trong component — mỗi dòng tự quản.
 */
export function DrugLotRowActions({ target }: { target: BatchActionTarget }) {
  const canBlock = useCan('stock-batch:block')
  const [dialog, setDialog] = useState<DialogState>(null)
  if (!canBlock) return null
  const { status } = target
  const close = (open: boolean) => !open && setDialog(null)

  return (
    <>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button variant='ghost' className='data-[state=open]:bg-muted size-8 p-0'>
            <DotsHorizontalIcon className='h-4 w-4' />
            <span className='sr-only'>Thao tác lô</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align='end' className='w-48'>
          {status !== 'QUARANTINE' && (
            <DropdownMenuItem onClick={() => setDialog({ kind: 'status', status: 'QUARANTINE' })}>Cách ly</DropdownMenuItem>
          )}
          {status !== 'RECALLED' && (
            <DropdownMenuItem
              className='text-destructive focus:text-destructive'
              onClick={() => setDialog({ kind: 'status', status: 'RECALLED' })}
            >
              Thu hồi
            </DropdownMenuItem>
          )}
          {status !== 'AVAILABLE' && (
            <DropdownMenuItem onClick={() => setDialog({ kind: 'status', status: 'AVAILABLE' })}>Mở khoá</DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => setDialog({ kind: 'recall' })}>Thu hồi theo số lô…</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {dialog?.kind === 'status' && (
        <BatchStatusDialog target={target} initialStatus={dialog.status} onOpenChange={close} />
      )}
      {dialog?.kind === 'recall' && <BatchRecallDialog target={target} onOpenChange={close} />}
    </>
  )
}
