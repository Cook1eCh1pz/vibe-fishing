type Colour = readonly number[]
export function fineCells(picture: { w: number; h: number; px: readonly (Colour | readonly [...number[], string?] | undefined)[] }): ({ ch: string; fg: any; bg: any } | null)[][]
