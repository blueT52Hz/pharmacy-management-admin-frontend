import React, { useState } from 'react'
import type { NationalDrugRow } from '@/api/contract'
import useDialogState from '@/hooks/use-dialog-state'

type NationalDrugsDialogType = 'create' | 'edit' | 'delete' | 'leaflet-upload'

type NationalDrugsContextType = {
  open: NationalDrugsDialogType | null
  /** Toggle như mọi màn khác (`useDialogState`): gọi lại cùng giá trị là đóng. */
  setOpen: (value: NationalDrugsDialogType | null) => void
  /** Dòng thuốc tự thêm đang Sửa / Xoá. */
  currentRow: NationalDrugRow | null
  setCurrentRow: React.Dispatch<React.SetStateAction<NationalDrugRow | null>>
  /** Bản nháp tờ HDSD đang điền drawer thêm thuốc; null = thêm thuốc trống. */
  leafletDraftId: string | null
  setLeafletDraftId: React.Dispatch<React.SetStateAction<string | null>>
  /** "Mở" một bản nháp đã READY: mở drawer thêm thuốc điền từ bản nháp đó. */
  openLeafletDraft: (draftId: string) => void
}

const NationalDrugsContext = React.createContext<NationalDrugsContextType | null>(null)

export function NationalDrugsProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useDialogState<NationalDrugsDialogType>(null)
  const [currentRow, setCurrentRow] = useState<NationalDrugRow | null>(null)
  const [leafletDraftId, setLeafletDraftId] = useState<string | null>(null)

  const openLeafletDraft = (draftId: string) => {
    setLeafletDraftId(draftId)
    setCurrentRow(null)
    // setOpen là toggle: đang 'create' thì phải đóng rồi mở lại để drawer dựng lại theo bản nháp mới.
    if (open === 'create') {
      setOpen(null)
      setTimeout(() => setOpen('create'), 0)
    } else {
      setOpen('create')
    }
  }

  return (
    <NationalDrugsContext
      value={{ open, setOpen, currentRow, setCurrentRow, leafletDraftId, setLeafletDraftId, openLeafletDraft }}
    >
      {children}
    </NationalDrugsContext>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export const useNationalDrugsContext = () => {
  const ctx = React.useContext(NationalDrugsContext)
  if (!ctx) throw new Error('useNationalDrugsContext phải được dùng bên trong <NationalDrugsProvider>')
  return ctx
}
