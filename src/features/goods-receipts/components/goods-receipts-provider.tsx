import React, { useState } from 'react'
import type { GoodsReceiptWithLines } from '@/api/contract'
import useDialogState from '@/hooks/use-dialog-state'

type GoodsReceiptsDialogType = 'create' | 'update' | 'view' | 'confirm' | 'cancel'

type GoodsReceiptsContextType = {
  open: GoodsReceiptsDialogType | null
  setOpen: (str: GoodsReceiptsDialogType | null) => void
  currentRow: GoodsReceiptWithLines | null
  setCurrentRow: React.Dispatch<React.SetStateAction<GoodsReceiptWithLines | null>>
  /** Hàng điền sẵn dòng đầu khi tạo phiếu từ nút "Nhập hàng". */
  newForDrugId: string | null
  setNewForDrugId: (id: string | null) => void
}

const GoodsReceiptsContext = React.createContext<GoodsReceiptsContextType | null>(null)

export function GoodsReceiptsProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useDialogState<GoodsReceiptsDialogType>(null)
  const [currentRow, setCurrentRow] = useState<GoodsReceiptWithLines | null>(null)

  const [newForDrugId, setNewForDrugId] = useState<string | null>(null)

  return (
    <GoodsReceiptsContext value={{ open, setOpen, currentRow, setCurrentRow, newForDrugId, setNewForDrugId }}>
      {children}
    </GoodsReceiptsContext>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export const useGoodsReceiptsContext = () => {
  const ctx = React.useContext(GoodsReceiptsContext)
  if (!ctx) {
    throw new Error(
      'useGoodsReceiptsContext phải được dùng bên trong <GoodsReceiptsProvider>'
    )
  }
  return ctx
}
