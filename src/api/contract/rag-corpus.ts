import { z } from 'zod'

const exportRunSchema = z.object({
  at: z.string(),
  event: z.string(),
  version: z.string().nullable(),
  reasons: z.array(z.string()),
  documentCount: z.number().nullable(),
  error: z.string().nullable(),
})

const exportResultSchema = z.object({
  status: z.enum(['exported', 'unchanged', 'failed']),
  version: z.string().nullable(),
  error: z.string().nullable(),
  finishedAt: z.string(),
})

const indexRunSchema = z.object({
  version: z.string(),
  status: z.enum(['succeeded', 'failed']),
  mode: z.enum(['full', 'incremental']),
  startedAt: z.string().nullable(),
  finishedAt: z.string().nullable(),
  added: z.number(),
  updated: z.number(),
  deleted: z.number(),
  warnings: z.array(z.string()),
  error: z.string().nullable(),
})

/** `GET /assistant/corpus/status`: trạng thái export của backend, kèm trạng thái index của RAG (null khi RAG tắt). */
export const ragCorpusStatusSchema = z.object({
  export: z.object({
    running: z.boolean(),
    pending: z.boolean(),
    startedAt: z.string().nullable(),
    lastResult: exportResultSchema.nullable(),
    recentRuns: z.array(exportRunSchema),
  }),
  rag: z
    .object({
      state: z.enum(['idle', 'running']),
      running: z.object({ version: z.string(), phase: z.string(), processed: z.number(), total: z.number() }).nullable(),
      pending: z.object({ version: z.string(), full: z.boolean() }).nullable(),
      currentVersion: z.string().nullable(),
      stats: z.object({ drugs: z.number(), chunks: z.number() }).nullable(),
      recentRuns: z.array(indexRunSchema),
    })
    .nullable(),
})

export type RagCorpusStatus = z.infer<typeof ragCorpusStatusSchema>
