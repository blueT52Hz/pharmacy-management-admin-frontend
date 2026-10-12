import React, { useState } from 'react'
import type { DrugCategory } from '@/api/contract'
import useDialogState from '@/hooks/use-dialog-state'

type DrugCategoriesDialogType = 'create' | 'update' | 'delete'

type DrugCategoriesContextType = {
  open: DrugCategoriesDialogType | null
  setOpen: (str: DrugCategoriesDialogType | null) => void
  currentRow: DrugCategory | null
  setCurrentRow: React.Dispatch<React.SetStateAction<DrugCategory | null>>
  /** Nhóm cha điền sẵn khi bấm "Thêm nhóm con" trên một dòng của cây. */
  presetParentId: string | null
  setPresetParentId: (id: string | null) => void
}

const DrugCategoriesContext =
  React.createContext<DrugCategoriesContextType | null>(null)

export function DrugCategoriesProvider({
  children,
}: {
  children: React.ReactNode
}) {
  const [open, setOpen] = useDialogState<DrugCategoriesDialogType>(null)
  const [currentRow, setCurrentRow] = useState<DrugCategory | null>(null)
  const [presetParentId, setPresetParentId] = useState<string | null>(null)

  return (
    <DrugCategoriesContext
      value={{
        open,
        setOpen,
        currentRow,
        setCurrentRow,
        presetParentId,
        setPresetParentId,
      }}
    >
      {children}
    </DrugCategoriesContext>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export const useDrugCategoriesContext = () => {
  const ctx = React.useContext(DrugCategoriesContext)
  if (!ctx) {
    throw new Error(
      'useDrugCategoriesContext phải được dùng bên trong <DrugCategoriesProvider>'
    )
  }
  return ctx
}
