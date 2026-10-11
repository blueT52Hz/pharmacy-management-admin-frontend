import React, { useState } from 'react'
import type { Role } from '@/api/contract'
import useDialogState from '@/hooks/use-dialog-state'

type RolesDialogType = 'create' | 'update' | 'delete'

type RolesContextType = {
  open: RolesDialogType | null
  setOpen: (str: RolesDialogType | null) => void
  currentRow: Role | null
  setCurrentRow: React.Dispatch<React.SetStateAction<Role | null>>
}

const RolesContext = React.createContext<RolesContextType | null>(null)

export function RolesProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useDialogState<RolesDialogType>(null)
  const [currentRow, setCurrentRow] = useState<Role | null>(null)

  return (
    <RolesContext value={{ open, setOpen, currentRow, setCurrentRow }}>
      {children}
    </RolesContext>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export const useRolesContext = () => {
  const ctx = React.useContext(RolesContext)
  if (!ctx) {
    throw new Error('useRolesContext phải được dùng bên trong <RolesProvider>')
  }
  return ctx
}
