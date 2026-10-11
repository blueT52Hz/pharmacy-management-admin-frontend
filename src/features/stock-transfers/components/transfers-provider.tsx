import React, { useState } from 'react'
import type { StockTransferDetail } from '@/api/contract'
import useDialogState from '@/hooks/use-dialog-state'

export type TransfersDialogType =
  | 'create'
  | 'update'
  | 'view'
  | 'submit'
  | 'approve'
  | 'reject'
  | 'receive'
  | 'cancel'

type TransfersContextType = {
  open: TransfersDialogType | null
  setOpen: (str: TransfersDialogType | null) => void
  currentRow: StockTransferDetail | null
  setCurrentRow: React.Dispatch<React.SetStateAction<StockTransferDetail | null>>
  /** Tên chi nhánh theo id — danh sách phiếu không kèm tên. */
  branchName: (id: string) => string
}

const TransfersContext = React.createContext<TransfersContextType | null>(null)

export function TransfersProvider({
  children,
  branchName,
}: {
  children: React.ReactNode
  branchName: (id: string) => string
}) {
  const [open, setOpen] = useDialogState<TransfersDialogType>(null)
  const [currentRow, setCurrentRow] = useState<StockTransferDetail | null>(null)

  return (
    <TransfersContext
      value={{ open, setOpen, currentRow, setCurrentRow, branchName }}
    >
      {children}
    </TransfersContext>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export const useTransfersContext = () => {
  const ctx = React.useContext(TransfersContext)
  if (!ctx) {
    throw new Error('useTransfersContext phải được dùng bên trong <TransfersProvider>')
  }
  return ctx
}
