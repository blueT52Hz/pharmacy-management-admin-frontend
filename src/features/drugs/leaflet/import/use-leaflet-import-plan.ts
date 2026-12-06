import { useEffect, useMemo, useState } from 'react'
import {
  checkImportSelection, planFromFiles, planFromZipEntries, withTabHint, type ImportEntry, type ImportLimits,
  type ImportPlan, type ImportTab,
} from './plan-leaflet-import'
import { readZipEntries } from './read-zip-entries'

type ZipRead = { file: File; entries: ImportEntry[] | null }

/**
 * Xem trước lô nhập từ file đã chọn. ZIP được đọc bất đồng bộ (chỉ danh sách entry, không giải nén).
 * `error`: lựa chọn sai hoặc ZIP hỏng; `plan = null` khi chưa tính được (đang đọc, chưa có giới hạn).
 */
export function useLeafletImportPlan(files: File[], tab: ImportTab, limits: ImportLimits | undefined) {
  const check = useMemo(() => checkImportSelection(files.map((f) => f.name), tab), [files, tab])
  const zipFile = check.zip ? files[0] : null
  const [zipRead, setZipRead] = useState<ZipRead | null>(null)

  useEffect(() => {
    if (!zipFile) return
    let cancelled = false
    readZipEntries(zipFile)
      .then((entries) => !cancelled && setZipRead({ file: zipFile, entries }))
      // ZIP hỏng: fflate ném lỗi khi đọc danh mục. ZIP đặt mật khẩu thì bộ lọc trả false nên không ném, BE mới báo lỗi.
      .catch(() => !cancelled && setZipRead({ file: zipFile, entries: null }))
    return () => {
      cancelled = true
    }
  }, [zipFile])

  const read = zipFile && zipRead?.file === zipFile ? zipRead : null
  const reading = zipFile !== null && read === null
  const zipBroken = read !== null && read.entries === null

  const plan = useMemo<ImportPlan | null>(() => {
    if (!limits || check.error) return null
    if (zipFile) {
      if (!read?.entries) return null
      return withTabHint(planFromZipEntries(read.entries, zipFile.size, limits), tab)
    }
    return planFromFiles(files.map((f) => ({ name: f.name, size: f.size })), limits)
  }, [limits, check.error, zipFile, read, files, tab])

  const error = check.error ?? (zipBroken ? 'Không đọc được file ZIP (file hỏng)' : null)
  return { plan, reading, error }
}
