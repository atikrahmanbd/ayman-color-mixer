declare module "spectral.js" {
  export class Color {
    constructor(value: string | number[]);
    readonly OKLab: number[];
    readonly sRGB: number[];
    tintingStrength: number;
    toString(): string;
  }
  export function mix(...colors: [Color, number][]): Color;
}
