import type { PatientContext } from '@/api/contract'
import { useCartStore } from '@/stores/cart-store'
import { usePatientContextStore } from '@/stores/patient-context-store'

/**
 * Bối cảnh bệnh nhân của các tab đang KHÔNG mở. Chỉ nằm trong RAM (cùng quy tắc
 * patient-context-store): đóng tab / bán xong / tải lại trang là mất.
 */
const patientByTab = new Map<number, PatientContext>()

function loadPatient(tabId: number) {
  const store = usePatientContextStore.getState()
  store.reset()
  const saved = patientByTab.get(tabId)
  patientByTab.delete(tabId)
  if (saved) store.setPatient(saved)
}

function savePatient(tabId: number) {
  const { patient } = usePatientContextStore.getState()
  if (Object.keys(patient).length > 0) patientByTab.set(tabId, patient)
}

/** Tab "Hóa đơn N" kiểu KiotViet: đổi tab mang theo cả bối cảnh bệnh nhân của tab đó. */
export function useInvoiceTabs() {
  const tabs = useCartStore((s) => s.tabs)
  const activeTabId = useCartStore((s) => s.activeTabId)

  const newTab = () => {
    const { activeTabId: from, newTab: open } = useCartStore.getState()
    savePatient(from)
    loadPatient(open())
  }

  const switchTab = (id: number) => {
    const { activeTabId: from, switchTab: go } = useCartStore.getState()
    if (id === from) return
    savePatient(from)
    go(id)
    loadPatient(id)
  }

  const closeTab = (id: number) => {
    const { activeTabId: from, closeTab: close } = useCartStore.getState()
    patientByTab.delete(id)
    close(id)
    const now = useCartStore.getState().activeTabId
    // Đóng đúng tab đang mở → bệnh nhân của nó bỏ đi, nạp của tab mới mở.
    if (id === from) loadPatient(now)
  }

  return { tabs, activeTabId, newTab, switchTab, closeTab }
}
