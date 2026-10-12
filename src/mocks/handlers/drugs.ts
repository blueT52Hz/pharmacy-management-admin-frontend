import { drugMutationHandlers } from './drugs-mutation-handlers'
import { drugQueryHandlers } from './drugs-query-handlers'

/** Gộp để handlers/index.ts giữ nguyên import `drugHandlers`. */
export const drugHandlers = [...drugQueryHandlers, ...drugMutationHandlers]
