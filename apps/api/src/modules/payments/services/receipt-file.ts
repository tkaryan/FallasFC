import { RECEIPT_MAX_BYTES, type ReceiptMimeType } from '@fallas-fc/contracts'
import { ApiException } from '../../../shared/api-exception'

const startsWith = (bytes: Uint8Array, signature: number[], offset = 0) =>
  signature.every((value, index) => bytes[offset + index] === value)

/** The type is read from the content: the name and type sent by the client prove nothing. */
export function detectImageType(bytes: Uint8Array): ReceiptMimeType | null {
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png'
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return 'image/jpeg'
  if (
    startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) &&
    startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8)
  ) {
    return 'image/webp'
  }
  return null
}

export const sha256Of = (bytes: Uint8Array) =>
  new Bun.CryptoHasher('sha256').update(bytes).digest('hex')

/** Type of an acceptable receipt. Throws when it is missing, too large or not an image. */
export function imageTypeOf(content: Uint8Array | null) {
  if (!content) throw new ApiException(409, 'RECEIPT_REQUIRED', 'Adjunta la captura del pago.')
  const mimeType = detectImageType(content)
  if (!mimeType || content.length > RECEIPT_MAX_BYTES) {
    throw new ApiException(409, 'INVALID_FILE', 'Sube una imagen PNG, JPG o WebP de hasta 5 MB.')
  }
  return mimeType
}
