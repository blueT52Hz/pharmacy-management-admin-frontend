import type { RagCorpusStatus } from '@/api/contract'
import { useRagCorpusStatus } from '@/api/hooks/use-rag-corpus'
import { useCan } from '@/hooks/use-can'
import { formatDateTime } from '@/lib/format-display'
import { getApiError } from '@/lib/get-api-error'
import { SettingsRow, SettingsRows } from '../components/settings-row'
import { RagCorpusActions } from './rag-corpus-actions'
import { RagCorpusRunList } from './rag-corpus-run-list'

const DESCRIPTION =
  'Dữ liệu thuốc và tương tác chatbot dùng để trả lời. Tự cập nhật sau mỗi lần đồng bộ DQG, gắn tờ HDSD và lúc 02:00 hằng đêm.'

function activityLines({ export: exporting, rag }: RagCorpusStatus): string[] {
  const running = rag?.running
  return [
    exporting.running && 'Đang xuất dữ liệu',
    running && `Đang cập nhật chỉ mục: ${running.phase} ${running.processed}/${running.total}`,
    (exporting.pending || !!rag?.pending) && 'Đang chờ',
    !rag && 'Không kết nối được dịch vụ RAG',
  ].filter((line): line is string => !!line)
}

/** Cảnh báo của lần index gần nhất và lỗi gần nhất của cả hai phía. */
function problemLines({ export: exporting, rag }: RagCorpusStatus): string[] {
  const lastIndex = rag?.recentRuns[0]
  const lastExport = exporting.recentRuns[0]
  const exportError =
    exporting.lastResult?.status === 'failed'
      ? exporting.lastResult.error
      : lastExport?.event === 'RAG_CORPUS.EXPORT_FAILED'
        ? lastExport.error
        : null
  return [
    ...(lastIndex?.warnings ?? []),
    exportError && `Lỗi xuất dữ liệu: ${exportError}`,
    lastIndex?.status === 'failed' && `Lỗi cập nhật chỉ mục (${lastIndex.version}): ${lastIndex.error ?? 'không rõ'}`,
  ].filter((line): line is string => !!line)
}

function CorpusSummary({ status }: { status: RagCorpusStatus }) {
  const lastRunAt = status.rag?.recentRuns[0]?.finishedAt ?? status.export.recentRuns[0]?.at
  const stats = status.rag?.stats
  const items = [
    ['Phiên bản hiện tại', status.rag?.currentVersion ?? (status.rag ? 'Chưa xây dựng' : '-')],
    ['Số thuốc', stats ? stats.drugs.toLocaleString('vi-VN') : '-'],
    ['Số đoạn', stats ? stats.chunks.toLocaleString('vi-VN') : '-'],
    ['Lần chạy gần nhất', lastRunAt ? formatDateTime(lastRunAt) : '-'],
  ]
  return (
    <>
      {items.map(([label, value]) => (
        <div key={label}>
          <p className='text-xs text-muted-foreground'>{label}</p>
          <p className='text-sm'>{value}</p>
        </div>
      ))}
    </>
  )
}

export function RagCorpusRow() {
  const canUpdate = useCan('system-setting:update')
  const { data, error } = useRagCorpusStatus()

  return (
    <SettingsRows>
      <SettingsRow title='Kiến thức chatbot' desc={DESCRIPTION}>
        {data ? (
          <>
            <CorpusSummary status={data} />
            {activityLines(data).map((line) => (
              <p key={line} className='col-span-full text-sm text-muted-foreground'>
                {line}
              </p>
            ))}
            {problemLines(data).map((line) => (
              <p key={line} className='col-span-full text-sm break-words text-destructive'>
                {line}
              </p>
            ))}
            <RagCorpusRunList status={data} />
            {canUpdate && <RagCorpusActions />}
          </>
        ) : (
          <p className='col-span-full text-sm text-muted-foreground'>
            {error ? (getApiError(error)?.message ?? 'Không tải được trạng thái kiến thức chatbot') : 'Đang tải...'}
          </p>
        )}
      </SettingsRow>
    </SettingsRows>
  )
}
