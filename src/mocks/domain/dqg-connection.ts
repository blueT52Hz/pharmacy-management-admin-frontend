import type {
  ConnectDqgBranchInput,
  DqgBranchConnection,
  DqgChainAccount,
  DqgConnectionStatus,
  DqgConnectResult,
} from '@/api/contract'
import { store } from '@/mocks/store'
import { maskDqgUsername, simulateDqgLogin, type DqgLoginResult } from './dqg-auth'
import { countUnmappedDrugs } from './dqg-mapping'
import { enqueueOpeningBalance, hasSentOpeningBalance } from './dqg-opening-balance'
import { refreshStatus } from './dqg-transaction'
import type { DqgAccessToken, DqgConnectionRecord } from './dqg-types'

/** Kết nối tài khoản CSDL Dược theo chi nhánh. Spec 2026-10-12 §4.3. */

export type ConnectionFailure = { ok: false; status: number; code: string; error: string }
export type ConnectResult =
  | { ok: true; isNew: boolean; result: DqgConnectResult }
  | ConnectionFailure

type Credentials = { username: string; passwordB64: string; token: DqgAccessToken }

const findConnection = (branchId: string) =>
  store.dqgConnections.find((c) => c.branchId === branchId)

const fail = (r: Extract<DqgLoginResult, { ok: false }>): ConnectionFailure =>
  ({ ok: false, status: r.status, code: r.code, error: r.error })

const accountInUse = (): ConnectionFailure => ({
  ok: false, status: 409, code: 'DQG_ACCOUNT_IN_USE',
  error: 'Tài khoản CSDL Dược này đã được dùng cho chi nhánh khác',
})

/** Bỏ cờ `ok` của kết quả login, chỉ giữ phần credential để lưu. */
const credentialsOf = ({ username, passwordB64, token }: Credentials): Credentials =>
  ({ username, passwordB64, token })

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
  const username =
    rec?.connectionType === 'chain' ? store.dqgChainAccount?.username : rec?.username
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

export function chainAccountDto(): DqgChainAccount | undefined {
  const acc = store.dqgChainAccount
  if (!acc) return undefined
  return {
    usernameMasked: maskDqgUsername(acc.username),
    connectedAt: acc.connectedAt,
    branchCount: store.dqgConnections.filter((c) => c.connectionType === 'chain').length,
  }
}

/** Không còn chi nhánh chuỗi nào → bỏ tài khoản chính. */
function dropOrphanChainAccount() {
  if (!store.dqgConnections.some((c) => c.connectionType === 'chain')) {
    store.dqgChainAccount = undefined
  }
}

/** Một MST chỉ dùng cho một chi nhánh riêng lẻ (KiotViet: mỗi chi nhánh một tài khoản). */
function usernameTaken(username: string, branchId: string): boolean {
  return (
    store.dqgChainAccount?.username === username ||
    store.dqgConnections.some((c) => c.branchId !== branchId && c.username === username)
  )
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
 * Kết nối mới hoặc sửa thiết lập. Mô hình hai vòng: vòng 1 đăng nhập + kiểm,
 * CHƯA ghi; vòng 2 mới ghi store. Kết nối MỚI thì: mọi `not_sent` của chi nhánh
 * → `skipped` (phát sinh trước mốc, không gửi bổ sung được), và tuỳ chọn đẩy
 * tồn đầu kỳ. Sửa thiết lập không đụng `connectedAt`, không skip, không đẩy tồn.
 */
export function connectBranch(
  branchId: string,
  input: ConnectDqgBranchInput,
  now = Date.now()
): ConnectResult {
  const existing = findConnection(branchId)
  const isNew = !existing

  // ---- Vòng 1: kiểm, chưa ghi ----
  let creds: Credentials | undefined
  if (input.connectionType === 'chain') {
    if (chainCodeTaken(input, branchId)) {
      return {
        ok: false, status: 409, code: 'DQG_STORE_ID_IN_USE',
        error: 'Mã chi nhánh hoặc số GCN này đã dùng cho chi nhánh khác trong chuỗi',
      }
    }
    // Đã có tài khoản chính thì bỏ qua username/password gửi lên (UI hiện readonly).
    if (!store.dqgChainAccount) {
      const login = simulateDqgLogin(input.username, input.password, now)
      if (!login.ok) return fail(login)
      if (usernameTaken(login.username, branchId)) return accountInUse()
      creds = credentialsOf(login)
    }
  } else {
    const username = input.username?.trim() || existing?.username
    // Sửa chi nhánh riêng lẻ, không đổi MST, để trống mật khẩu → giữ credential cũ.
    const keepOld =
      !!existing && existing.connectionType !== 'chain' &&
      !input.password && username === existing.username
    if (!keepOld) {
      const login = simulateDqgLogin(username, input.password, now)
      if (!login.ok) return fail(login)
      if (usernameTaken(login.username, branchId)) return accountInUse()
      creds = credentialsOf(login)
    }
  }

  // ---- Vòng 2: ghi ----
  const nowIso = new Date(now).toISOString()
  if (input.connectionType === 'chain' && creds) {
    store.dqgChainAccount = { ...creds, connectedAt: nowIso }
  }
  const rec: DqgConnectionRecord =
    input.connectionType === 'chain'
      ? {
          branchId, connectionType: 'chain',
          storeId: input.storeId, practiceLicenseCode: input.practiceLicenseCode,
          connectedAt: existing?.connectedAt ?? nowIso,
        }
      : {
          branchId, connectionType: input.connectionType,
          username: creds?.username ?? existing?.username,
          passwordB64: creds?.passwordB64 ?? existing?.passwordB64,
          token: creds?.token ?? existing?.token,
          connectedAt: existing?.connectedAt ?? nowIso,
        }
  store.dqgConnections = [...store.dqgConnections.filter((c) => c.branchId !== branchId), rec]
  dropOrphanChainAccount()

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
  dropOrphanChainAccount()
  return true
}

/** Thay đổi tài khoản cơ sở chính (tên đăng nhập + mật khẩu): đăng nhập thử rồi mới lưu, giữ nguyên liên kết chi nhánh. */
export function updateChainAccount(
  username: string,
  password: string,
  now = Date.now()
): { ok: true } | ConnectionFailure {
  const acc = store.dqgChainAccount
  if (!acc) {
    return { ok: false, status: 409, code: 'NO_CHAIN_ACCOUNT', error: 'Chưa có tài khoản cơ sở chính' }
  }
  const login = simulateDqgLogin(username, password, now)
  if (!login.ok) return fail(login)
  store.dqgChainAccount = { ...acc, username, passwordB64: login.passwordB64, token: login.token }
  return { ok: true }
}
