import { DrugSyncLauncher } from '@/features/drug-sync/components/drug-sync-launcher'

/**
 * Đồng bộ danh mục quốc gia (đơn vị trước, rồi danh mục thuốc): dùng chung form + modal tiến trình với màn Danh sách thuốc.
 */
export function DqgSyncMasterButton({ variant = 'outline', label }: { variant?: 'outline' | 'ghost'; label?: string }) {
  return (
    <DrugSyncLauncher
      target='DRUGS'
      variant={variant}
      size='sm'
      className='h-8'
      label={label ?? 'Đồng bộ danh mục'}
    />
  )
}
