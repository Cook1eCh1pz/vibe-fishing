import type { Sprite } from '../hooks/art-data.ts'
export type Pixel = [r: number, g: number, b: number, alpha: number, layer?: string]
export function rgb(hex: string): [number, number, number]
export function render(sprite: Sprite, t?: number, frame?: string, margin?: number): { w: number; h: number; px: (Pixel | undefined)[] }
