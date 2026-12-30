import { receiptReadingSchema } from '@fallas-fc/contracts'
import { spawn } from 'node:child_process'
import type { ReceiptAnalyzer } from './receipt-analyzer'

export function createLocalAnalyzer(python: string, script: string): ReceiptAnalyzer {
  return {
    model: 'local-ocr',
    analyze(image) {
      return new Promise((resolve, reject) => {
        const child = spawn(python, [script, '--stdin'], {
          stdio: ['pipe', 'pipe', 'ignore'],
          timeout: 90000,
          windowsHide: true,
        })
        let output = ''
        child.stdout.setEncoding('utf8')
        child.stdout.on('data', (part: string) => {
          output += part
          if (output.length > 32768) child.kill()
        })
        child.on('error', reject)
        child.stdin.on('error', reject)
        child.once('close', (code) => {
          if (code !== 0) {
            reject(new Error('Local OCR unavailable'))
            return
          }
          try {
            resolve(receiptReadingSchema.parse(JSON.parse(output)))
          } catch {
            reject(new Error('Invalid local OCR reading'))
          }
        })
        child.stdin.end(image)
      })
    },
  }
}
