import React, { useState } from 'react'
import type { Supplier } from '@/api/contract'
import useDialogState from '@/hooks/use-dialog-state'

type SuppliersDialogType = 'create' | 'update' | 'deactivate'

type SuppliersContextType = {
  open: SuppliersDialogType | null
  setOpen: (str: SuppliersDialogType | null) => void
  currentRow: Supplier | null
  setCurrentRow: React.Dispatch<React.SetStateAction<Supplier | null>>
}

const SuppliersContext = React.createContext<SuppliersContextType | null>(null)

export function SuppliersProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useDialogState<SuppliersDialogType>(null)
  const [currentRow, setCurrentRow] = useState<Supplier | null>(null)

  return (
    <SuppliersContext value={{ open, setOpen, currentRow, setCurrentRow }}>
      {children}
    </SuppliersContext>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export const useSuppliersContext = () => {
  const ctx = React.useContext(SuppliersContext)
  if (!ctx) {
    throw new Error(
      'useSuppliersContext phải được dùng bên trong <SuppliersProvider>'
    )
  }
  return ctx
}
