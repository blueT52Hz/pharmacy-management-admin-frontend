import React, { useState } from 'react'
import type { DrugWithUnits } from '@/api/contract'
import useDialogState from '@/hooks/use-dialog-state'

type DrugsDialogType = 'create' | 'update' | 'deactivate'

type DrugsContextType = {
  open: DrugsDialogType | null
  setOpen: (str: DrugsDialogType | null) => void
  currentRow: DrugWithUnits | null
  setCurrentRow: React.Dispatch<React.SetStateAction<DrugWithUnits | null>>
}

const DrugsContext = React.createContext<DrugsContextType | null>(null)

export function DrugsProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useDialogState<DrugsDialogType>(null)
  const [currentRow, setCurrentRow] = useState<DrugWithUnits | null>(null)

  return (
    <DrugsContext value={{ open, setOpen, currentRow, setCurrentRow }}>
      {children}
    </DrugsContext>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export const useDrugsContext = () => {
  const ctx = React.useContext(DrugsContext)
  if (!ctx) {
    throw new Error('useDrugsContext phải được dùng bên trong <DrugsProvider>')
  }
  return ctx
}
