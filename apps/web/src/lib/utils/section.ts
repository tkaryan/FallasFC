export const SECTION_PARAM = 'ver'

/** Section chosen in the URL, or the first one when there is none or it does not exist. */
export function currentSection<Id extends string>(
  url: { searchParams: Pick<URLSearchParams, 'get'> },
  sections: Record<Id, string>,
): Id {
  const ids = Object.keys(sections) as Id[]
  const chosen = ids.find((id) => id === url.searchParams.get(SECTION_PARAM))
  const first = ids[0]
  if (!first) throw new Error('A menu needs at least one section')
  return chosen ?? first
}
