import { describe, expect, it } from 'vitest'
import { fromBeSafetyCheck } from './be-safety-adapter'

const raw = {
  warnings: [
    {
      id: 'ddi:DDInter27:DDInter7',
      kind: 'DRUG_DRUG',
      severity: 'major',
      products: [
        { productId: 'p1', name: 'Verzenio' },
        { productId: 'p2', name: 'Humira' },
      ],
      ingredients: ['Abemaciclib', 'Adalimumab'],
      description: '',
      management: 'Avoid combination.',
      summary: 'Nghiêm trọng: Verzenio + Humira (Abemaciclib – Adalimumab)',
      activeProductIds: ['p1', 'p2'],
      approvalKey: 'ddi:DDInter27:DDInter7|p1,p2',
    },
    {
      id: 'dup:DDInter14',
      kind: 'DUPLICATE_INGREDIENT',
      severity: 'moderate',
      products: [
        { productId: 'p3', name: 'Panadol' },
        { productId: 'p4', name: 'Panadol Extra' },
      ],
      ingredients: ['Acetaminophen'],
      description: '',
      management: '',
      summary: 'Trùng hoạt chất Acetaminophen: Panadol + Panadol Extra',
      activeProductIds: ['p3', 'p4'],
      approvalKey: 'dup:DDInter14|p3,p4',
    },
  ],
  hasMajor: true,
  majorWarningIds: ['ddi:DDInter27:DDInter7'],
  unchecked: [{ productId: 'p5', name: 'Thuốc X', reason: 'NOT_IN_INTERACTION_DATA' }],
  checkedAt: '2026-11-21T00:00:00.000Z',
}

describe('fromBeSafetyCheck', () => {
  it('đổi cảnh báo BE (theo hàng hoá) sang dạng màn POS dùng', () => {
    const result = fromBeSafetyCheck(raw)

    expect(result.blocking).toBe(true)
    expect(result.warnings[0]).toMatchObject({
      id: 'ddi:DDInter27:DDInter7',
      kind: 'drug_drug',
      severity: 'major',
      drugIds: ['p1', 'p2'],
      drugNames: ['Verzenio', 'Humira'],
      // Cơ chế rỗng → dùng câu tóm tắt để trường bắt buộc không trống
      description: 'Nghiêm trọng: Verzenio + Humira (Abemaciclib – Adalimumab)',
      recommendation: 'Avoid combination.',
      reference: 'DDInter 2.0',
      source: 'knowledge_base',
      activeDrugIds: ['p1', 'p2'],
      approvalKey: 'ddi:DDInter27:DDInter7|p1,p2',
    })
    expect(result.warnings[1]).toMatchObject({ kind: 'duplicate_ingredient', severity: 'moderate' })
    expect(result.unchecked).toEqual([{ drugId: 'p5', drugName: 'Thuốc X', reason: 'Chưa có trong CSDL tương tác' }])
  })

  it('mức "chưa rõ" giữ nguyên, không chặn bán', () => {
    const result = fromBeSafetyCheck({
      ...raw,
      hasMajor: false,
      warnings: [{ ...raw.warnings[0], severity: 'unknown' }],
    })
    expect(result.blocking).toBe(false)
    expect(result.warnings[0].severity).toBe('unknown')
  })
})
