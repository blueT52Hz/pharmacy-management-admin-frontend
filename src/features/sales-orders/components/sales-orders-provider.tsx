import React, { useState } from 'react'
import type { SalesOrderDetail } from '@/api/contract'
import useDialogState from '@/hooks/use-dialog-state'

type SalesOrdersDialogType = 'view' | 'void' | 'complete' | 'cancel-draft' | 'print'

type SalesOrdersContextType = {
  open: SalesOrdersDialogType | null
  setOpen: (str: SalesOrdersDialogType | null) => void
  currentRow: SalesOrderDetail | null
  setCurrentRow: React.Dispatch<React.SetStateAction<SalesOrderDetail | null>>
}

const SalesOrdersContext = React.createContext<SalesOrdersContextType | null>(null)

export function SalesOrdersProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useDialogState<SalesOrdersDialogType>(null)
  const [currentRow, setCurrentRow] = useState<SalesOrderDetail | null>(null)

  return (
    <SalesOrdersContext value={{ open, setOpen, currentRow, setCurrentRow }}>
      {children}
    </SalesOrdersContext>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export const useSalesOrdersContext = () => {
  const ctx = React.useContext(SalesOrdersContext)
  if (!ctx) {
    throw new Error(
      'useSalesOrdersContext phải được dùng bên trong <SalesOrdersProvider>'
    )
  }
  return ctx
}
