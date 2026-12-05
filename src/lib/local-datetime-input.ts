import { isoToVnLocalInput } from './vn-time'

/** ISO → giá trị ô datetime-local (giờ Việt Nam, không phụ thuộc múi giờ máy). */
export const toLocalInput = (iso: string) => isoToVnLocalInput(iso)
