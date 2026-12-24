import talent from '../data/talent.json'

const worth = talent as Record<string, number>

/** Real market value of a youngster in the summer of 2026, in k€, if it is known. */
export const worthOf = (ea?: number): number | undefined => ea ? worth[ea] : undefined
