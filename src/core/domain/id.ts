/** Ids of categories and bills: lowercase letters, digits and dashes, as the Firestore rules check. */
const ID_PATTERN = /^[a-z0-9-]{1,40}$/
const MAX_ID_LENGTH = 40

export function isValidId(id: string): boolean {
  return ID_PATTERN.test(id)
}

/** Turns "Office days" into "office-days" for use as the id. */
export function slugify(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // remove accents
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, MAX_ID_LENGTH)
}

/** "Office days" -> "office-days", or "office-days-2", "-3"… when that id is taken. */
export function freeId(name: string, taken: Set<string>): string {
  const base = slugify(name)
  if (!base) throw new Error('Name must contain letters or digits')
  let id = base
  for (let n = 2; taken.has(id); n++) {
    const suffix = `-${n}`
    id = base.slice(0, MAX_ID_LENGTH - suffix.length) + suffix
  }
  return id
}
