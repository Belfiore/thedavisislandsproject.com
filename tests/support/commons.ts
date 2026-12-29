/** A Wikimedia original as a page shows it: the same file, folder and name to the letter, at `width`. Any other address must be the verified one itself. */
export const shownAs = (verified: string, width: number) => {
  const [, folder, name] = /^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/([0-9a-f]\/[0-9a-f]{2})\/([^/?]+)(?:\?.*)?$/.exec(verified) ?? []
  return name ? `https://thumb.wikimedia.org/wikipedia/commons/thumb/${folder}/${name}/${width}px-${name}` : verified
}
