import React, { useState } from 'react'
import type { Manufacturer } from '@/api/contract'
import useDialogState from '@/hooks/use-dialog-state'

type ManufacturersDialogType = 'create' | 'update' | 'delete' | 'status'

type ManufacturersContextType = {
  open: ManufacturersDialogType | null
  setOpen: (str: ManufacturersDialogType | null) => void
  currentRow: Manufacturer | null
  setCurrentRow: React.Dispatch<React.SetStateAction<Manufacturer | null>>
}

const ManufacturersContext = React.createContext<ManufacturersContextType | null>(null)

export function ManufacturersProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useDialogState<ManufacturersDialogType>(null)
  const [currentRow, setCurrentRow] = useState<Manufacturer | null>(null)

  return (
    <ManufacturersContext value={{ open, setOpen, currentRow, setCurrentRow }}>
      {children}
    </ManufacturersContext>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export const useManufacturersContext = () => {
  const ctx = React.useContext(ManufacturersContext)
  if (!ctx) {
    throw new Error('useManufacturersContext phải được dùng bên trong <ManufacturersProvider>')
  }
  return ctx
}
