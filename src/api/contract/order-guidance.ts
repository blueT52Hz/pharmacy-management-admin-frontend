import { z } from 'zod'

/**
 * PHA-101: hướng dẫn dùng thuốc in kèm QR trên hoá đơn. Khớp BE `feature-sales/order/guidance`.
 * Nháp (`GET /order/:id/guidance`) và bản đã duyệt cùng một hình dạng; trang khách (`/public/guidance/:token`) nhận
 * bản đã lọc (không còn mục ẩn, không `orderItemId`).
 */

export const guidanceSeveritySchema = z.enum(['major', 'moderate', 'minor', 'unknown'])
export type GuidanceSeverity = z.infer<typeof guidanceSeveritySchema>

const guidanceTextShape = { text: z.string(), edited: z.boolean(), hidden: z.boolean() }

const guidanceTextSchema = z.object(guidanceTextShape)
const guidancePairSchema = z.object({
  ...guidanceTextShape,
  otherProductName: z.string(),
  level: guidanceSeveritySchema,
  management: z.string(),
})
const guidanceDiseaseSchema = z.object({
  ...guidanceTextShape,
  diseaseName: z.string(),
  severity: guidanceSeveritySchema,
})
const guidanceFoodSchema = z.object({
  ...guidanceTextShape,
  foodName: z.string(),
  severity: guidanceSeveritySchema,
  management: z.string(),
})

export const guidanceItemSchema = z.object({
  orderItemId: z.string(),
  productName: z.string(),
  hidden: z.boolean(),
  hasData: z.boolean(),
  dosage: guidanceTextSchema.nullable(),
  pairInteractions: z.array(guidancePairSchema),
  diseaseWarnings: z.array(guidanceDiseaseSchema),
  foodWarnings: z.array(guidanceFoodSchema),
})

export const guidanceContentSchema = z.object({
  version: z.literal(1),
  generatedAt: z.string(),
  items: z.array(guidanceItemSchema),
  sellerNote: z.object({ text: z.string() }).nullable(),
  disclaimer: z.string(),
})

export const orderGuidanceStateSchema = z.object({
  content: guidanceContentSchema,
  qrEnabled: z.boolean(),
  publicToken: z.string().nullable(),
  /** true = bản nhân viên đã duyệt; false = nháp dựng mới (chưa lưu). */
  reviewed: z.boolean(),
})

export const saveOrderGuidanceResultSchema = z.object({
  publicToken: z.string().nullable(),
  qrEnabled: z.boolean(),
})

/** Mục trên trang khách: bỏ cờ `hidden`, giữ `edited`. */
const publicShape = { text: z.string(), edited: z.boolean() }

export const publicGuidanceViewSchema = z.object({
  branchName: z.string(),
  soldAt: z.string().nullable(),
  items: z.array(
    z.object({
      productName: z.string(),
      hasData: z.boolean(),
      dosage: z.object(publicShape).nullable(),
      pairInteractions: z.array(
        z.object({
          ...publicShape,
          otherProductName: z.string(),
          level: guidanceSeveritySchema,
          management: z.string(),
        })
      ),
      diseaseWarnings: z.array(
        z.object({ ...publicShape, diseaseName: z.string(), severity: guidanceSeveritySchema })
      ),
      foodWarnings: z.array(
        z.object({
          ...publicShape,
          foodName: z.string(),
          severity: guidanceSeveritySchema,
          management: z.string(),
        })
      ),
    })
  ),
  sellerNote: z.string().nullable(),
  disclaimer: z.string(),
})

export type GuidanceItem = z.infer<typeof guidanceItemSchema>
export type GuidanceContent = z.infer<typeof guidanceContentSchema>
export type OrderGuidanceState = z.infer<typeof orderGuidanceStateSchema>
export type PublicGuidanceView = z.infer<typeof publicGuidanceViewSchema>
