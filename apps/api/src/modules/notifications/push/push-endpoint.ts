/**
 * The API sends requests to the address the browser gives, so only the push services of the known
 * browsers are accepted: otherwise anyone could make the server call an arbitrary host.
 */
const HOSTS = ['fcm.googleapis.com', 'web.push.apple.com']
const SUFFIXES = ['.push.services.mozilla.com', '.notify.windows.com', '.push.apple.com']

export function isPushServiceUrl(endpoint: string): boolean {
  const url = URL.parse(endpoint)
  if (url?.protocol !== 'https:' || url.port !== '' || url.username !== '') return false
  return HOSTS.includes(url.hostname) || SUFFIXES.some((suffix) => url.hostname.endsWith(suffix))
}
