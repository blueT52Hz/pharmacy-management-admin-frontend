import {
  type ConnectDqgBranchInput,
  type DqgBranchConnection,
  type DqgChainAccount,
  type DqgConnectionStatus,
  type DqgConnectResult,
} from '@/api/contract'
import { store } from '@/mocks/store'
import { simulateDqgLogin, type DqgLoginResult } from './dqg-auth'
import { countUnmappedDrugs } from './dqg-mapping'
import { enqueueOpeningBalance, hasSentOpeningBalance } from './dqg-opening-balance'
import { refreshStatus } from './dqg-transaction'
import type { DqgConnectionRecord } from './dqg-types'

/** Kết nối tài khoản CSDL Dược theo chi nhánh. Spec 2026-10-12 §4.3. */

/** Che tên đăng nhập như BE: giữ 2 ký tự đầu + 2 cuối, giữa là `*`; từ 4 ký tự trở xuống che hết. */
function maskDqgUsername(username: string): string {
  if (username.length <= 4) return '*'.repeat(username.length)
  return `${username.slice(0, 2)}${'*'.repeat(username.length - 4)}${username.slice(-2)}`
}

export type ConnectionFailure = { ok: false; status: number; code: string; error: string }
export type ConnectResult =
  | { ok: true; isNew: boolean; result: DqgConnectResult }
  | ConnectionFailure

const findConnection = (branchId: string) =>
  store.dqgConnections.find((c) => c.branchId === branchId)

const fail = (r: Extract<DqgLoginResult, { ok: false }>): ConnectionFailure =>
  ({ ok: false, status: r.status, code: r.code, error: r.error })

const chainAccountMissing = (): ConnectionFailure => ({
  ok: false, status: 409, code: 'DQG_CHAIN_ACCOUNT_MISSING',
  error: 'Chưa có tài khoản CSDL Dược của chuỗi, nhập ở Cài đặt → Liên thông CSDL Dược trước',
})

function errorCountOf(branchId: string): number {
  return store.dqgTransactions.filter((t) => {
    if (t.branchId !== branchId) return false
    refreshStatus(t)
    return t.status === 'rejected' || t.status === 'error'
  }).length
}

function statusOf(
  rec: DqgConnectionRecord | undefined,
  errorCount: number,
  unmapped: number
): DqgConnectionStatus {
  if (!rec) return 'not_connected'
  if (errorCount > 0) return 'sync_error'
  if (unmapped > 0) return 'needs_mapping'
  return 'connected'
}

export function toConnectionDto(branchId: string, unmapped = countUnmappedDrugs()): DqgBranchConnection {
  const rec = findConnection(branchId)
  const errorCount = errorCountOf(branchId)
  const username = rec ? store.dqgChainAccount?.username : undefined
  return {
    branchId,
    branchName: store.branches.find((b) => b.id === branchId)?.name ?? branchId,
    status: statusOf(rec, errorCount, unmapped),
    connectionType: rec?.connectionType,
    usernameMasked: username ? maskDqgUsername(username) : undefined,
    storeId: rec?.storeId,
    practiceLicenseCode: rec?.practiceLicenseCode,
    connectedAt: rec?.connectedAt,
    errorCount,
  }
}

/** `withUsername` (SUPER_ADMIN) → kèm tên đăng nhập đầy đủ; người khác chỉ có bản che. */
export function chainAccountDto(withUsername = false): DqgChainAccount | undefined {
  const acc = store.dqgChainAccount
  if (!acc) return undefined
  return {
    ...(withUsername && { username: acc.username }),
    usernameMasked: maskDqgUsername(acc.username),
    connectedAt: acc.connectedAt,
    branchCount: store.dqgConnections.filter((c) => c.connectionType === 'chain').length,
  }
}

/**
 * Mã chi nhánh / số GCN của chuỗi phải duy nhất: gõ nhầm trùng mã chi nhánh khác
 * thì chứng từ bị gán vào cơ sở khác trên DQG và không rút lại được.
 */
function chainCodeTaken(input: ConnectDqgBranchInput, branchId: string): boolean {
  return store.dqgConnections.some(
    (c) =>
      c.branchId !== branchId &&
      c.connectionType === 'chain' &&
      (c.storeId === input.storeId || c.practiceLicenseCode === input.practiceLicenseCode)
  )
}

/**
 * Kết nối mới hoặc sửa thiết lập: chỉ nhận số GCN + mã chi nhánh, dùng tài khoản chuỗi
 * đã nhập ở Cài đặt (chưa có → lỗi DQG_CHAIN_ACCOUNT_MISSING). Kết nối MỚI thì: mọi `not_sent`
 * của chi nhánh → `skipped` (phát sinh trước mốc, không gửi bổ sung được), và tuỳ chọn đẩy
 * tồn đầu kỳ. Sửa thiết lập không đụng `connectedAt`, không skip, không đẩy tồn.
 */
export function connectBranch(
  branchId: string,
  input: ConnectDqgBranchInput,
  now = Date.now()
): ConnectResult {
  const existing = findConnection(branchId)
  const isNew = !existing

  if (!store.dqgChainAccount) return chainAccountMissing()
  if (chainCodeTaken(input, branchId)) {
    return {
      ok: false, status: 409, code: 'DQG_STORE_ID_IN_USE',
      error: 'Mã chi nhánh hoặc số GCN này đã dùng cho chi nhánh khác trong chuỗi',
    }
  }

  const nowIso = new Date(now).toISOString()
  const rec: DqgConnectionRecord = {
    branchId, connectionType: 'chain',
    storeId: input.storeId, practiceLicenseCode: input.practiceLicenseCode,
    connectedAt: existing?.connectedAt ?? nowIso,
  }
  store.dqgConnections = [...store.dqgConnections.filter((c) => c.branchId !== branchId), rec]

  let skippedCount = 0
  let openingBalance: DqgConnectResult['openingBalance']
  // Đọc TRƯỚC khi skip: phiếu tồn đầu kỳ đã gửi ở lần kết nối trước không bị đổi trạng thái.
  const openingBalanceAlreadySent = isNew && hasSentOpeningBalance(branchId)
  if (isNew) {
    for (const t of store.dqgTransactions) {
      if (t.branchId === branchId && t.status === 'not_sent') {
        t.status = 'skipped'
        skippedCount++
      }
    }
    if (input.pushOpeningBalance && !openingBalanceAlreadySent) {
      openingBalance = enqueueOpeningBalance(branchId, now)
    }
  }

  return {
    ok: true,
    isNew,
    result: {
      connection: toConnectionDto(branchId),
      skippedCount,
      openingBalance,
      openingBalanceAlreadySent,
      unmappedDrugCount: countUnmappedDrugs(),
    },
  }
}

/** Huỷ kết nối. Kết nối lại sau đó = kết nối mới (skip + tồn đầu kỳ lặp lại). */
export function disconnectBranch(branchId: string): boolean {
  if (!findConnection(branchId)) return false
  store.dqgConnections = store.dqgConnections.filter((c) => c.branchId !== branchId)
  return true
}

/**
 * Kiểm tra đăng nhập (không lưu). Chỉ cần tên đăng nhập + mật khẩu, không cần số GCN.
 */
export function testChainLogin(username: string, password: string, now = Date.now()): { ok: true } | ConnectionFailure {
  const login = simulateDqgLogin(username, password, now)
  return login.ok ? { ok: true } : fail(login)
}

/**
 * Nhập / đổi tài khoản chuỗi: đăng nhập thử rồi mới lưu. Chưa có → tạo mới (bỏ qua `mode`); cùng tên
 * → đổi mật khẩu; khác tên: `mode='password'` bị từ chối 1629, `switch` → đổi tài khoản (giữ liên kết chi nhánh).
 */
/** Xoá tài khoản chuỗi đã lưu (không đụng CSDL Dược). Còn chi nhánh chuỗi đang kết nối → chặn (như BE, 1630). */
export function deleteChainAccount(): { ok: true } | ConnectionFailure {
  if (!store.dqgChainAccount) return chainAccountMissing()
  const using = store.dqgConnections.filter((c) => c.connectionType === 'chain')
  if (using.length > 0) {
    const names = using.map((c) => store.branches.find((b) => b.id === c.branchId)?.name ?? c.branchId).join(', ')
    return {
      ok: false, status: 400, code: 'DQG_CHAIN_ACCOUNT_IN_USE',
      error: `Còn ${using.length} chi nhánh đang kết nối CSDL Dược bằng tài khoản này (${names}). Ngắt kết nối các chi nhánh trước khi xoá.`,
    }
  }
  store.dqgChainAccount = undefined
  return { ok: true }
}

export function updateChainAccount(
  username: string,
  password: string,
  mode: 'password' | 'switch',
  now = Date.now()
): { ok: true } | ConnectionFailure {
  const current = store.dqgChainAccount
  if (current && mode === 'password' && username !== current.username) {
    return {
      ok: false, status: 400, code: 'DQG_CHAIN_USERNAME_MISMATCH',
      error: 'Tên đăng nhập khác tài khoản hiện tại, chọn đổi sang tài khoản khác',
    }
  }
  const login = simulateDqgLogin(username, password, now)
  if (!login.ok) return fail(login)
  const acc = store.dqgChainAccount
  store.dqgChainAccount = {
    username: login.username, passwordB64: login.passwordB64, token: login.token,
    connectedAt: acc ? acc.connectedAt : new Date(now).toISOString(),
  }
  return { ok: true }
}
