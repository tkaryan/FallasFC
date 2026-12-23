/** Money is added up in cents so that no decimals are lost. */
export const toCents = (amount: string) => Math.round(Number(amount) * 100)

export const fromCents = (cents: number) => (cents / 100).toFixed(2)

export const sumCents = (amounts: string[]) =>
  amounts.reduce((total, amount) => total + toCents(amount), 0)
