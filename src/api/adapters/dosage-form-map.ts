import type { DosageForm } from '@/api/contract'

/** Enum `DosageForm` của BE (prisma/schema.prisma). */
export type BeDosageForm =
  | 'TABLET' | 'CAPSULE' | 'SYRUP' | 'CREAM' | 'OINTMENT' | 'DROPS'
  | 'INJECTION' | 'SUPPOSITORY' | 'POWDER' | 'EFFERVESCENT' | 'SPRAY' | 'OTHER'

/** FE → BE, 1–1 (BE thêm EFFERVESCENT, SPRAY ở migration 20261024020000). */
const TO_BE: Record<DosageForm, BeDosageForm> = {
  'vien-nen': 'TABLET',
  'vien-nang': 'CAPSULE',
  'vien-sui': 'EFFERVESCENT',
  siro: 'SYRUP',
  'thuoc-tiem': 'INJECTION',
  'kem-boi': 'CREAM',
  'thuoc-mo': 'OINTMENT',
  'thuoc-nho-mat': 'DROPS',
  'bot-pha': 'POWDER',
  'thuoc-dat': 'SUPPOSITORY',
  xit: 'SPRAY',
  khac: 'OTHER',
}

/** BE → FE: mỗi giá trị BE có đúng một giá trị FE. */
const TO_FE: Record<BeDosageForm, DosageForm> = {
  TABLET: 'vien-nen',
  CAPSULE: 'vien-nang',
  SYRUP: 'siro',
  CREAM: 'kem-boi',
  OINTMENT: 'thuoc-mo',
  DROPS: 'thuoc-nho-mat',
  INJECTION: 'thuoc-tiem',
  SUPPOSITORY: 'thuoc-dat',
  POWDER: 'bot-pha',
  EFFERVESCENT: 'vien-sui',
  SPRAY: 'xit',
  OTHER: 'khac',
}

export const toBeDosageForm = (fe?: DosageForm): BeDosageForm | undefined => (fe ? TO_BE[fe] : undefined)

export const toFeDosageForm = (be?: string | null): DosageForm | undefined =>
  be && be in TO_FE ? TO_FE[be as BeDosageForm] : undefined
