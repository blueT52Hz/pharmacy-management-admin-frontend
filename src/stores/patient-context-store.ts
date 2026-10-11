import { create } from 'zustand'
import type { PatientContext } from '@/api/contract'

/**
 * Bối cảnh bệnh nhân tại quầy. KHÔNG persist, KHÔNG localStorage.
 * Đây là dữ liệu sức khoẻ: chỉ sống trong RAM của phiên bán, xoá khi
 * reset giỏ. Không ghi log, không đưa vào audit, không gửi lên báo cáo.
 *
 * Cố ý KHÔNG dùng middleware `persist`/`devtools` hay bất kỳ thứ gì ghi ra
 * ngoài RAM. POS gọi `reset()` cùng lúc với `cart-store.clear()` — hai store
 * độc lập, không phụ thuộc nhau.
 */
interface PatientContextState {
  patient: PatientContext
  setPatient: (patch: Partial<PatientContext>) => void
  reset: () => void
}

export const usePatientContextStore = create<PatientContextState>()((set) => ({
  patient: {},
  setPatient: (patch) => set((s) => ({ patient: { ...s.patient, ...patch } })),
  reset: () => set({ patient: {} }),
}))
