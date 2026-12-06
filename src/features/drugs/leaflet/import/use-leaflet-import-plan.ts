import { useEffect, useMemo, useState } from 'react'
import {
  isZip, planImport, withTabHint, type ImportEntry, type ImportInput, type ImportLimits, type ImportPlan,
  type ImportTab,
} from './plan-leaflet-import'
import { readZipEntries } from './read-zip-entries'

/** Danh mục đã đọc của từng ZIP (khoá theo đối tượng File); `null` = ZIP hỏng. */
type ZipReads = Map<File, ImportEntry[] | null>

/**
 * Xem trước lô nhập từ danh sách file đã chọn. Mỗi ZIP được đọc bất đồng bộ 1 lần (chỉ danh mục, không giải nén).
 * `error`: có ZIP không đọc được (nêu tên); `plan = null` khi chưa tính được (đang đọc, chưa có giới hạn, danh sách rỗng).
 */
export function useLeafletImportPlan(files: File[], tab: ImportTab, limits: ImportLimits | undefined) {
  const [reads, setReads] = useState<ZipReads>(() => new Map())

  useEffect(() => {
    const pending = files.filter((f) => isZip(f.name) && !reads.has(f))
    if (pending.length === 0) return
    let cancelled = false
    for (const f of pending) {
      readZipEntries(f)
        .then((entries) => !cancelled && setReads((m) => new Map(m).set(f, entries)))
        // ZIP hỏng: fflate ném lỗi khi đọc danh mục. ZIP đặt mật khẩu thì bộ lọc trả false nên không ném, BE mới báo lỗi.
        .catch(() => !cancelled && setReads((m) => new Map(m).set(f, null)))
    }
    return () => {
      cancelled = true
    }
  }, [files, reads])

  const zips = files.filter((f) => isZip(f.name))
  const reading = zips.some((f) => !reads.has(f))
  const broken = zips.filter((f) => reads.get(f) === null).map((f) => f.name)

  const plan = useMemo<ImportPlan | null>(() => {
    if (!limits || files.length === 0 || reading || broken.length > 0) return null
    const inputs: ImportInput[] = files.map((f) => ({
      name: f.name, size: f.size, entries: isZip(f.name) ? (reads.get(f) ?? []) : undefined,
    }))
    return withTabHint(planImport(inputs, limits), tab)
    // `broken` suy ra từ `reads`, đã nằm trong deps.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [limits, files, reading, reads, tab])

  const error = broken.length > 0 ? `Không đọc được file ZIP (file hỏng): ${broken.join(', ')}` : null
  return { plan, reading, error }
}
