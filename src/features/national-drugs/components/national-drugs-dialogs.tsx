import { useEffect, useRef } from 'react'
import { isLeafletImportEnabled } from '@/api/hooks/use-drug-leaflet-drafts'
import { LeafletImportDialog } from '@/features/drugs/leaflet/import/leaflet-import-dialog'
import { LeafletTextDialog } from '@/features/drugs/leaflet/leaflet-text-dialog'
import { LeafletTextImportDialog } from '@/features/drugs/leaflet/text-import/leaflet-text-import-dialog'
import { LeafletUploadDialog } from '@/features/drugs/leaflet/leaflet-upload-dialog'
import { LeafletVersionDialog } from '@/features/drugs/leaflet/versions/leaflet-version-dialog'
import { CatalogDrugDrawer } from './catalog-drug-drawer'
import { NationalDrugDeleteDialog } from './national-drug-delete-dialog'
import { useNationalDrugsContext } from './national-drugs-provider'

/** Mọi dialog của màn Danh sách thuốc: thêm (có thể từ ảnh), sửa, xoá thuốc tự thêm, tải ảnh tờ HDSD. */
export function NationalDrugsDialogs() {
  const {
    open, setOpen, currentRow, setCurrentRow, leafletDraftId, setLeafletDraftId, openLeafletDraft,
    uploadOpen, setUploadOpen, textOpen, setTextOpen, uploadTargetId, setUploadTargetId,
    importOpen, setImportOpen, textImportOpen, setTextImportOpen, setDraftsOpen,
  } = useNationalDrugsContext()
  // Giữ currentRow thêm 500ms để animation đóng không bị nháy nội dung. Trong 500ms đó người dùng mở lại Sửa / Xoá
  // (dialog đang mở) thì không xoá dòng của lần mở mới - đọc `open` mới nhất qua ref, không phải giá trị lúc đóng.
  const openRef = useRef(open)
  useEffect(() => {
    openRef.current = open
  })
  const clearRowLater = () =>
    setTimeout(() => {
      if (openRef.current === null || openRef.current === 'create') setCurrentRow(null)
    }, 500)
  const drugId = currentRow?.drugId

  return (
    <>
      <CatalogDrugDrawer
        // Đổi bản nháp -> form dựng lại với giá trị mới.
        key={`catalog-create-${leafletDraftId ?? 'new'}`}
        open={open === 'create'}
        onOpenChange={() => {
          setOpen('create')
          // Đóng drawer thì bỏ bản nháp, để lần thêm thường sau không bị coi là bản nháp.
          setLeafletDraftId(null)
        }}
        mode={{ type: 'create' }}
        leafletDraftId={leafletDraftId}
        onImportFromImage={() => {
          setUploadTargetId(null)
          setUploadOpen(true)
        }}
        onImportFromText={() => {
          setUploadTargetId(null)
          setTextOpen(true)
        }}
      />

      {isLeafletImportEnabled() && (
        <>
          <LeafletUploadDialog
            open={uploadOpen}
            onOpenChange={setUploadOpen}
            onOpenDraft={openLeafletDraft}
            targetDrugId={uploadTargetId ?? undefined}
          />
          <LeafletImportDialog
            open={importOpen}
            onOpenChange={setImportOpen}
            onViewDrafts={() => setDraftsOpen(true)}
          />
          <LeafletTextImportDialog open={textImportOpen} onOpenChange={setTextImportOpen} />
          <LeafletTextDialog
            open={textOpen}
            onOpenChange={setTextOpen}
            onOpenDraft={openLeafletDraft}
            targetDrugId={uploadTargetId ?? undefined}
          />
        </>
      )}

      {currentRow && drugId && (
        <LeafletVersionDialog
          key={`leaflet-versions-${drugId}`}
          open={open === 'leaflet'}
          onOpenChange={() => {
            setOpen('leaflet')
            clearRowLater()
          }}
          drugId={drugId}
          drugName={currentRow.name}
        />
      )}

      {currentRow?.source === 'MANUAL' && drugId && (
        <>
          <CatalogDrugDrawer
            key={`catalog-edit-${drugId}`}
            open={open === 'edit'}
            onOpenChange={() => {
              setOpen('edit')
              clearRowLater()
            }}
            mode={{ type: 'edit', drugId }}
          />
          <NationalDrugDeleteDialog
            key={`catalog-delete-${drugId}`}
            open={open === 'delete'}
            onOpenChange={() => {
              setOpen('delete')
              clearRowLater()
            }}
            row={currentRow}
            drugId={drugId}
          />
        </>
      )}
    </>
  )
}
