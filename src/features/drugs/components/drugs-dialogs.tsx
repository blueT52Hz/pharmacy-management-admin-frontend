import { isLeafletImportEnabled } from '@/api/hooks/use-drug-leaflet-drafts'
import { LeafletUploadDialog } from '../leaflet/leaflet-upload-dialog'
import { DrugsDeactivateDialog } from './drugs-deactivate-dialog'
import { DrugsDeleteDialog } from './drugs-delete-dialog'
import { DrugsMutateDrawer } from './drugs-mutate-drawer'
import { useDrugsContext } from './drugs-provider'

export function DrugsDialogs() {
  const {
    open, setOpen, currentRow, setCurrentRow,
    createType, prefill, setPrefill, prefillNational, setPrefillNational,
    leafletDraftId, setLeafletDraftId,
  } = useDrugsContext()

  // Giữ currentRow thêm 500ms để animation đóng không bị nháy nội dung.
  const clearRowLater = () => setTimeout(() => setCurrentRow(null), 500)

  // Key đổi theo nguồn điền sẵn → form dựng lại với defaultValues mới. Bản nháp tờ HDSD là nguồn thứ ba.
  const createSource = leafletDraftId
    ? `leaflet-${leafletDraftId}`
    : prefill
      ? 'copy'
      : prefillNational
        ? `dqg-${prefillNational.nationalDrugId}`
        : 'new'

  return (
    <>
      <DrugsMutateDrawer
        key={`drug-create-${createType}-${createSource}`}
        open={open === 'create'}
        onOpenChange={() => {
          setOpen('create')
          setPrefill(null)
          setPrefillNational(null)
          // Đóng drawer thì bỏ bản nháp, để lần tạo thường sau không bị coi là bản nháp.
          setLeafletDraftId(null)
        }}
        createType={createType}
        prefill={prefill}
        prefillNational={prefillNational}
        leafletDraftId={leafletDraftId}
      />

      {isLeafletImportEnabled() && (
        <LeafletUploadDialog
          open={open === 'leaflet-upload'}
          onOpenChange={() => setOpen('leaflet-upload')}
        />
      )}

      {currentRow && (
        <>
          <DrugsMutateDrawer
            key={`drug-update-${currentRow.id}`}
            open={open === 'update'}
            onOpenChange={() => {
              setOpen('update')
              clearRowLater()
            }}
            currentRow={currentRow}
          />

          <DrugsDeactivateDialog
            key={`drug-deactivate-${currentRow.id}`}
            open={open === 'deactivate'}
            onOpenChange={() => {
              setOpen('deactivate')
              clearRowLater()
            }}
            currentRow={currentRow}
          />

          <DrugsDeleteDialog
            key={`drug-delete-${currentRow.id}`}
            open={open === 'delete'}
            onOpenChange={() => {
              setOpen('delete')
              clearRowLater()
            }}
            currentRow={currentRow}
          />

          <DrugsDeactivateDialog
            key={`drug-activate-${currentRow.id}`}
            mode='activate'
            open={open === 'activate'}
            onOpenChange={() => {
              setOpen('activate')
              clearRowLater()
            }}
            currentRow={currentRow}
          />
        </>
      )}
    </>
  )
}
