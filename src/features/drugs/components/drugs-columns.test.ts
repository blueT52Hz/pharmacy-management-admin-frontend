import { describe, expect, it } from 'vitest'
import {
  BRANCH_DEFAULT_VISIBILITY, BRANCH_ONLY_COLUMNS, CATALOG_DEFAULT_VISIBILITY, branchColumns, catalogColumns, columnKey,
} from './drugs-columns'

const ids = (cols: typeof catalogColumns) => cols.map(columnKey)
const labelOf = (cols: typeof catalogColumns, id: string) => cols.find((c) => columnKey(c) === id)?.meta?.label

describe('cột theo màn', () => {
  it('Danh mục: không có cột kho (Tồn kho, Giá vốn, Giá nhập cuối, Dự kiến hết)', () => {
    for (const id of BRANCH_ONLY_COLUMNS) expect(ids(catalogColumns)).not.toContain(id)
    expect(ids(catalogColumns)).toEqual(expect.arrayContaining(['select', 'favourite', 'code', 'name', 'price', 'status']))
    expect(labelOf(catalogColumns, 'stockLimits')).toBe('Định mức tồn chung')
  })

  it('Hàng hoá chi nhánh: đủ cột kho + định mức chi nhánh (hiện sẵn)', () => {
    expect(ids(branchColumns)).toEqual(expect.arrayContaining([...BRANCH_ONLY_COLUMNS, 'stockLimits', 'code', 'name']))
    expect(labelOf(branchColumns, 'stockLimits')).toBe('Định mức tồn chi nhánh')
    expect(BRANCH_DEFAULT_VISIBILITY.stockLimits).toBe(true)
  })

  it('mặc định "Hiển thị" của Danh mục không chứa cột kho', () => {
    for (const id of BRANCH_ONLY_COLUMNS) expect(CATALOG_DEFAULT_VISIBILITY).not.toHaveProperty(id)
    expect(CATALOG_DEFAULT_VISIBILITY.stockLimits).toBe(false)
  })
})
