import React, { useState } from 'react'
import type { Unit } from '@/api/contract'
import useDialogState from '@/hooks/use-dialog-state'

type UnitsDialogType = 'create' | 'update' | 'delete'

type UnitsContextType = {
  open: UnitsDialogType | null
  setOpen: (str: UnitsDialogType | null) => void
  currentRow: Unit | null
  setCurrentRow: React.Dispatch<React.SetStateAction<Unit | null>>
}

const UnitsContext = React.createContext<UnitsContextType | null>(null)

export function UnitsProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useDialogState<UnitsDialogType>(null)
  const [currentRow, setCurrentRow] = useState<Unit | null>(null)

  return (
    <UnitsContext value={{ open, setOpen, currentRow, setCurrentRow }}>{children}</UnitsContext>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export const useUnitsContext = () => {
  const ctx = React.useContext(UnitsContext)
  if (!ctx) {
    throw new Error('useUnitsContext phải được dùng bên trong <UnitsProvider>')
  }
  return ctx
}
