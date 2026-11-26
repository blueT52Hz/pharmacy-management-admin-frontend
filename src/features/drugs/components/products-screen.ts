import { createContext, useContext } from 'react'
import type { ProductListScreen } from '@/api/hooks/use-product-list'

/**
 * Màn hàng hoá đang hiển thị: `catalog` = Danh mục hàng hoá (/products), `branch` = Hàng hoá chi nhánh
 * (/branch-products). Bảng, cột, bộ lọc, toolbar dùng chung đọc giá trị này để bật/tắt phần phụ thuộc chi nhánh.
 */
export const ProductsScreenContext = createContext<ProductListScreen>('catalog')

export const useProductsScreen = () => useContext(ProductsScreenContext)
