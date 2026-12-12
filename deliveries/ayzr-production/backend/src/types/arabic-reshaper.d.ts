declare module 'arabic-reshaper' {
  interface ArabicReshaperOptions {
    lamAlefMode?: string;
    supportLigatures?: boolean;
    [key: string]: unknown;
  }
  export function convertArabic(text: string, options?: ArabicReshaperOptions): string;
  export function config(): ArabicReshaperOptions;
  const reshaper: { convertArabic: typeof convertArabic };
  export default reshaper;
}
