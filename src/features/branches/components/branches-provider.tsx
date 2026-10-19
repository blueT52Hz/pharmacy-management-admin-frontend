import React, { useState } from 'react'
import type { Branch } from '@/api/contract'
import useDialogState from '@/hooks/use-dialog-state'

type BranchesDialogType = 'create' | 'update' | 'delete' | 'status'

type BranchesContextType = {
  open: BranchesDialogType | null
  setOpen: (str: BranchesDialogType | null) => void
  currentRow: Branch | null
  setCurrentRow: React.Dispatch<React.SetStateAction<Branch | null>>
}

const BranchesContext = React.createContext<BranchesContextType | null>(null)

export function BranchesProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useDialogState<BranchesDialogType>(null)
  const [currentRow, setCurrentRow] = useState<Branch | null>(null)

  return (
    <BranchesContext value={{ open, setOpen, currentRow, setCurrentRow }}>
      {children}
    </BranchesContext>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export const useBranchesContext = () => {
  const ctx = React.useContext(BranchesContext)
  if (!ctx) {
    throw new Error('useBranchesContext phải được dùng bên trong <BranchesProvider>')
  }
  return ctx
}
