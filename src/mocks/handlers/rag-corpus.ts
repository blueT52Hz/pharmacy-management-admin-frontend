import { http, HttpResponse } from 'msw'
import type { PermissionCode, RagCorpusStatus } from '@/api/contract'
import { can } from '@/lib/authz'
import { apiError } from '@/mocks/lib/crud-handlers'
import { requireAuth } from './auth'

const indexRun = (version: string, mode: 'full' | 'incremental', added: number, updated: number) => ({
  version,
  status: 'succeeded' as const,
  mode,
  startedAt: '2026-12-04T19:00:00.000Z',
  finishedAt: '2026-12-04T19:12:00.000Z',
  added,
  updated,
  deleted: 0,
  warnings: [],
  error: null,
})

const exportRun = (version: string, documentCount: number) => ({
  at: '2026-12-04T19:00:00.000Z',
  event: 'RAG_CORPUS.EXPORTED',
  version,
  reasons: ['nightly'],
  documentCount,
  error: null,
})

const status: RagCorpusStatus = {
  export: {
    running: false,
    pending: false,
    startedAt: null,
    lastResult: null,
    recentRuns: [exportRun('20261205-020000', 361_200), exportRun('20261201-020000', 361_150)],
  },
  rag: {
    state: 'idle',
    running: null,
    pending: null,
    currentVersion: '20261205-020000',
    stats: { drugs: 54_540, chunks: 612_000 },
    recentRuns: [indexRun('20261205-020000', 'incremental', 50, 12), indexRun('20261201-020000', 'full', 361_150, 0)],
  },
}

function authorize(request: Request, permission: PermissionCode) {
  const auth = requireAuth(request)
  if (auth instanceof Response) return auth
  if (!can(auth.session, permission)) return apiError(403, 'FORBIDDEN', 'Bạn không có quyền với cấu hình hệ thống')
  return auth
}

export const ragCorpusHandlers = [
  http.get('/api/assistant/corpus/status', ({ request }) => {
    const auth = authorize(request, 'system-setting:read')
    if (auth instanceof Response) return auth
    return HttpResponse.json(status)
  }),

  http.post('/api/assistant/corpus/rebuild', ({ request }) => {
    const auth = authorize(request, 'system-setting:update')
    if (auth instanceof Response) return auth
    return HttpResponse.json({ accepted: true, state: status.export }, { status: 202 })
  }),
]
