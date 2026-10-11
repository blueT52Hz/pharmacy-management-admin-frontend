import React, { useState } from 'react'
import type { StockCountDetail } from '@/api/contract'
import useDialogState from '@/hooks/use-dialog-state'

export type StockCountsDialogType =
  | 'create'
  | 'start'
  | 'entry'
  | 'complete'
  | 'view'
  | 'cancel'

type StockCountsContextType = {
  open: StockCountsDialogType | null
  setOpen: (str: StockCountsDialogType | null) => void
  currentRow: StockCountDetail | null
  setCurrentRow: React.Dispatch<React.SetStateAction<StockCountDetail | null>>
}

const StockCountsContext = React.createContext<StockCountsContextType | null>(null)

export function StockCountsProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useDialogState<StockCountsDialogType>(null)
  const [currentRow, setCurrentRow] = useState<StockCountDetail | null>(null)

  return (
    <StockCountsContext value={{ open, setOpen, currentRow, setCurrentRow }}>
      {children}
    </StockCountsContext>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export const useStockCountsContext = () => {
  const ctx = React.useContext(StockCountsContext)
  if (!ctx) {
    throw new Error('useStockCountsContext phải được dùng bên trong <StockCountsProvider>')
  }
  return ctx
}
