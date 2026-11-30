import { isRealDomain } from '@/api/real-domains'
import { DrugSyncLauncher } from '@/features/drug-sync/components/drug-sync-launcher'

/**
 * "Đồng bộ CSDL Dược": mở form / modal tiến trình đồng bộ đầy đủ (đồng bộ đơn vị trước rồi đồng bộ thuốc).
 * Chỉ hiện khi màn đọc danh mục BE (`national-drug` thật) và người dùng có `drug:sync`.
 */
export function NationalDrugsSyncButton() {
  if (!isRealDomain('national-drug')) return null
  return <DrugSyncLauncher target='DRUGS' label='Đồng bộ CSDL Dược' data-tour='national-drugs-sync' />
}
