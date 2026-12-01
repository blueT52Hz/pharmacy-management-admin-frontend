import { SETTINGS_STORAGE_LABELS, type SettingsStorage } from './settings-storage-status'

/** Tag nhỏ cạnh tiêu đề cho màn không lưu vào DB. */
export function SettingsStorageTag({ storage }: { storage: SettingsStorage }) {
  if (storage === 'database') return null
  return (
    <span className='rounded-full border border-amber-300 bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-300'>
      {SETTINGS_STORAGE_LABELS[storage]}
    </span>
  )
}
