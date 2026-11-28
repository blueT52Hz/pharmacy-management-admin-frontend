import { useDrugsContext } from '../components/drugs-provider'

/** "Mở" bản nháp: đặt `leafletDraftId` rồi mở drawer tạo thuốc (drawer dùng id này từ Task 10). */
export function useOpenLeafletDraft() {
  const { open, setOpen, setCurrentRow, setCreateType, setLeafletDraftId, setPrefill, setPrefillNational } =
    useDrugsContext()
  return (draftId: string) => {
    setLeafletDraftId(draftId)
    // Bỏ nguồn điền sẵn khác (Sao chép, thuốc DQG từ màn tra cứu) để không trộn vào form bản nháp.
    setPrefill(null)
    setPrefillNational(null)
    setCurrentRow(null)
    setCreateType('drug')
    // setOpen của useDialogState là toggle: đang 'create' thì phải đóng rồi mở lại để drawer đổi sang bản nháp mới.
    if (open === 'create') {
      setOpen(null)
      setTimeout(() => setOpen('create'), 0)
    } else {
      setOpen('create')
    }
  }
}
