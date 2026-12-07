import React, { useEffect, useState } from 'react'
import { getRouteApi, useNavigate } from '@tanstack/react-router'
import type { NationalDrugRow } from '@/api/contract'
import useDialogState from '@/hooks/use-dialog-state'

export type NationalDrugsDialogType = 'create' | 'edit' | 'delete' | 'leaflet'

type NationalDrugsContextType = {
  open: NationalDrugsDialogType | null
  /** Toggle như mọi màn khác (`useDialogState`): gọi lại cùng giá trị là đóng. */
  setOpen: (value: NationalDrugsDialogType | null) => void
  /** Dòng thuốc tự thêm đang Sửa / Xoá. */
  currentRow: NationalDrugRow | null
  setCurrentRow: React.Dispatch<React.SetStateAction<NationalDrugRow | null>>
  /** Bản nháp tờ HDSD đang điền drawer thuốc; null = thêm thuốc trống. */
  leafletDraftId: string | null
  setLeafletDraftId: React.Dispatch<React.SetStateAction<string | null>>
  /** Dialog tải tờ HDSD - tách khỏi `open` vì nó mở CHỒNG lên drawer thêm thuốc. */
  uploadOpen: boolean
  setUploadOpen: React.Dispatch<React.SetStateAction<boolean>>
  /** Dialog dán text tờ HDSD - cũng mở chồng lên drawer thêm thuốc, dùng chung `uploadTargetId`. */
  textOpen: boolean
  setTextOpen: React.Dispatch<React.SetStateAction<boolean>>
  /** Dialog nhập danh sách HDSD. */
  importOpen: boolean
  setImportOpen: React.Dispatch<React.SetStateAction<boolean>>
  /** Dialog nhập text HDSD hàng loạt (CSV/ZIP .txt), gắn thẳng vào thuốc theo số đăng ký. */
  textImportOpen: boolean
  setTextImportOpen: React.Dispatch<React.SetStateAction<boolean>>
  /** Dialog danh sách bản nháp HDSD (nâng lên đây để dialog nhập mở được sau khi nhập xong). */
  draftsOpen: boolean
  setDraftsOpen: React.Dispatch<React.SetStateAction<boolean>>
  /** Thuốc sẽ nhận tờ HDSD đang tải lên hoặc dán; null = để thêm thuốc mới. */
  uploadTargetId: string | null
  setUploadTargetId: React.Dispatch<React.SetStateAction<string | null>>
  /** "Mở" một bản nháp: sang màn đối chiếu và duyệt. */
  openLeafletDraft: (draftId: string) => void
}

const NationalDrugsContext = React.createContext<NationalDrugsContextType | null>(null)

const route = getRouteApi('/_authenticated/drug-catalog/')

export function NationalDrugsProvider({ children }: { children: React.ReactNode }) {
  // Màn đối chiếu quay về kèm `?leafletForm=<bản nháp>`: mở sẵn drawer thuốc điền từ bản nháp đó. Đặt ngay trong giá
  // trị khởi tạo vì `setOpen` là toggle, chạy trong effect hai lần (StrictMode) sẽ đóng lại.
  const { leafletForm, leafletDrafts } = route.useSearch()
  const navigate = route.useNavigate()
  const globalNavigate = useNavigate()
  const [open, setOpen] = useDialogState<NationalDrugsDialogType>(leafletForm ? 'create' : null)
  const [currentRow, setCurrentRow] = useState<NationalDrugRow | null>(null)
  const [leafletDraftId, setLeafletDraftId] = useState<string | null>(leafletForm ?? null)
  const [uploadOpen, setUploadOpen] = useState(false)
  const [textOpen, setTextOpen] = useState(false)
  const [uploadTargetId, setUploadTargetId] = useState<string | null>(null)
  const [importOpen, setImportOpen] = useState(false)
  const [textImportOpen, setTextImportOpen] = useState(false)
  // `?leafletDrafts=true` (nút quay lại ở màn đối chiếu): mở sẵn dialog danh sách bản nháp.
  const [draftsOpen, setDraftsOpen] = useState(!!leafletDrafts)

  // Bỏ tham số khỏi URL, để tải lại trang không mở lại drawer.
  useEffect(() => {
    if (leafletForm) void navigate({ search: (prev) => ({ ...prev, leafletForm: undefined }), replace: true })
  }, [leafletForm, navigate])

  useEffect(() => {
    if (leafletDrafts) void navigate({ search: (prev) => ({ ...prev, leafletDrafts: undefined }), replace: true })
  }, [leafletDrafts, navigate])

  const openLeafletDraft = (draftId: string) => {
    setUploadOpen(false)
    setTextOpen(false)
    void globalNavigate({ to: '/drug-catalog/leaflet/$draftId', params: { draftId } })
  }

  return (
    <NationalDrugsContext
      value={{
        open, setOpen, currentRow, setCurrentRow, leafletDraftId, setLeafletDraftId, openLeafletDraft,
        uploadOpen, setUploadOpen, textOpen, setTextOpen, uploadTargetId, setUploadTargetId,
        importOpen, setImportOpen, textImportOpen, setTextImportOpen, draftsOpen, setDraftsOpen,
      }}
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
