import type { RagCorpusStatus } from '@/api/contract'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

const MAX_ROWS = 5

type ExportRun = RagCorpusStatus['export']['recentRuns'][number]
type IndexRun = NonNullable<RagCorpusStatus['rag']>['recentRuns'][number]

/** Gộp lịch sử export (backend) và lịch sử index (RAG) theo phiên bản corpus. */
function mergeRuns(status: RagCorpusStatus) {
  const rows = new Map<string, { exported?: ExportRun; indexed?: IndexRun }>()
  // Danh sách đã xếp mới nhất trước: giữ dòng đầu tiên của mỗi phiên bản.
  for (const run of status.export.recentRuns) {
    if (run.version && !rows.get(run.version)?.exported) rows.set(run.version, { ...rows.get(run.version), exported: run })
  }
  for (const run of status.rag?.recentRuns ?? []) rows.set(run.version, { ...rows.get(run.version), indexed: run })
  return [...rows.entries()].sort(([a], [b]) => b.localeCompare(a)).slice(0, MAX_ROWS)
}

function exportText(run?: ExportRun) {
  if (!run) return '-'
  if (run.event === 'RAG_CORPUS.EXPORT_FAILED') return 'Lỗi'
  return run.documentCount === null ? 'Đã xuất' : `${run.documentCount.toLocaleString('vi-VN')} tài liệu`
}

function indexText(run?: IndexRun) {
  if (!run) return '-'
  if (run.mode === 'full') return 'Build toàn bộ'
  return `Thêm ${run.added} / Sửa ${run.updated} / Xoá ${run.deleted}`
}

function stateText(exported?: ExportRun, indexed?: IndexRun) {
  if (indexed) return indexed.status === 'succeeded' ? 'Thành công' : 'Lỗi cập nhật chỉ mục'
  return exported?.event === 'RAG_CORPUS.EXPORT_FAILED' ? 'Lỗi xuất dữ liệu' : 'Chưa cập nhật chỉ mục'
}

export function RagCorpusRunList({ status }: { status: RagCorpusStatus }) {
  const rows = mergeRuns(status)
  if (!rows.length) return <p className='col-span-full text-xs text-muted-foreground'>Chưa có lần cập nhật nào.</p>

  return (
    <div className='col-span-full overflow-x-auto'>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Phiên bản</TableHead>
            <TableHead>Xuất dữ liệu</TableHead>
            <TableHead>Chỉ mục</TableHead>
            <TableHead>Trạng thái</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map(([version, { exported, indexed }]) => (
            <TableRow key={version}>
              <TableCell className='font-mono text-xs'>{version}</TableCell>
              <TableCell>{exportText(exported)}</TableCell>
              <TableCell>{indexText(indexed)}</TableCell>
              <TableCell>{stateText(exported, indexed)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
