import React, { useState } from 'react'
import type { User } from '@/api/contract'
import useDialogState from '@/hooks/use-dialog-state'

type UsersDialogType = 'create' | 'update' | 'delete' | 'status' | 'reset-password'

type UsersContextType = {
  open: UsersDialogType | null
  setOpen: (str: UsersDialogType | null) => void
  currentRow: User | null
  setCurrentRow: React.Dispatch<React.SetStateAction<User | null>>
}

const UsersContext = React.createContext<UsersContextType | null>(null)

export function UsersProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useDialogState<UsersDialogType>(null)
  const [currentRow, setCurrentRow] = useState<User | null>(null)

  return (
    <UsersContext value={{ open, setOpen, currentRow, setCurrentRow }}>
      {children}
    </UsersContext>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export const useUsersContext = () => {
  const ctx = React.useContext(UsersContext)
  if (!ctx) {
    throw new Error('useUsersContext phải được dùng bên trong <UsersProvider>')
  }
  return ctx
}
