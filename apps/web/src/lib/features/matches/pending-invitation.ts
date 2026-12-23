/** Kept while the invited person creates an account or signs in. */
const KEY = 'fallas-fc:invitation'

export const rememberInvitation = (token: string) => {
  localStorage.setItem(KEY, token)
}
export const pendingInvitation = () => localStorage.getItem(KEY)
export const forgetInvitation = () => {
  localStorage.removeItem(KEY)
}
