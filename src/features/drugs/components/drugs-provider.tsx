import React, { useState } from 'react'
import type {
  DqgNationalDrug, DrugListItem, DrugType, UpdateDrugInput,
} from '@/api/contract'
import useDialogState from '@/hooks/use-dialog-state'

type DrugsDialogType = 'create' | 'update' | 'deactivate' | 'activate' | 'delete'
  | 'leaflet-upload'

type DrugsContextType = {
  open: DrugsDialogType | null
  setOpen: (str: DrugsDialogType | null) => void
  currentRow: DrugListItem | null
  setCurrentRow: React.Dispatch<React.SetStateAction<DrugListItem | null>>
  /** Loại hàng của form Tạo mới (menu "Tạo mới ▾"). */
  createType: DrugType
  setCreateType: React.Dispatch<React.SetStateAction<DrugType>>
  /** Giá trị điền sẵn khi "Sao chép" một hàng (Task 8). */
  prefill: UpdateDrugInput | null
  setPrefill: React.Dispatch<React.SetStateAction<UpdateDrugInput | null>>
  /** Thuốc DQG điền sẵn khi "Thêm vào hàng hóa" từ màn tra cứu (Task 10). */
  prefillNational: DqgNationalDrug | null
  setPrefillNational: React.Dispatch<React.SetStateAction<DqgNationalDrug | null>>
  /** Bản nháp từ ảnh HDSD đang mở trong drawer tạo (Task 10 điền sẵn form từ bản nháp này). */
  leafletDraftId: string | null
  setLeafletDraftId: React.Dispatch<React.SetStateAction<string | null>>
}

const DrugsContext = React.createContext<DrugsContextType | null>(null)

export function DrugsProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useDialogState<DrugsDialogType>(null)
  const [currentRow, setCurrentRow] = useState<DrugListItem | null>(null)
  const [createType, setCreateType] = useState<DrugType>('drug')
  const [prefill, setPrefill] = useState<UpdateDrugInput | null>(null)
  const [prefillNational, setPrefillNational] = useState<DqgNationalDrug | null>(null)
  const [leafletDraftId, setLeafletDraftId] = useState<string | null>(null)

  return (
    <DrugsContext
      value={{
        open, setOpen, currentRow, setCurrentRow,
        createType, setCreateType, prefill, setPrefill,
        prefillNational, setPrefillNational,
        leafletDraftId, setLeafletDraftId,
      }}
    >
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
