import type { ReceiptReading } from '@fallas-fc/contracts'

/** Reads a receipt image. Another provider only has to implement this. */
export interface ReceiptAnalyzer {
  /** Model that answers, kept with every analysis. */
  model: string
  /** Throws when the service fails or its answer is not usable. */
  analyze(image: Uint8Array, mimeType: string): Promise<ReceiptReading>
}
