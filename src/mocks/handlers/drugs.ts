import { drugBulkHandlers } from './drugs-bulk-handlers'
import { drugDeleteHandler } from './drugs-delete-handler'
import { drugMutationHandlers } from './drugs-mutation-handlers'
import { drugQueryHandlers } from './drugs-query-handlers'

/**
 * Gộp để handlers/index.ts giữ nguyên import `drugHandlers`.
 * drugBulkHandlers đứng trước query: POST /drugs/bulk không bị hiểu nhầm thành /drugs/:id.
 */
export const drugHandlers = [...drugBulkHandlers, ...drugQueryHandlers, ...drugMutationHandlers, drugDeleteHandler]
