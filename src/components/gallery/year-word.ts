// A photograph's date where there is room for its year and no more: the corner of a thumbnail in the opened
// gallery (photo-viewer.tsx), and the panel that stands in for a preview that did not load (collection.tsx).

/**
 * The year of a date as the record writes it: the first run of letters and figures that holds four figures
 * together. So a decade stays a decade: "1970s" and "circa mid-1960s" give "1970s" and "1960s", where the four
 * figures alone would show the year 1970 for a photograph the record does not date to a year. A full date
 * gives its year, and a date with no year in it gives nothing.
 *
 * What it gives is always a whole word of the date. The button it is shown on is named with the date, so the
 * word on show is in the name as it is shown, and can be said to voice control (WCAG 2.5.3).
 */
export const yearWord = (date: string) => date.match(/[\p{L}\p{N}]*\d{4}[\p{L}\p{N}]*/u)?.[0]
