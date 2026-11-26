/** Kinshasa communes and well-known neighbourhoods sellers can choose. */
export const COMMUNES = [
  "Gombe", "Kintambo", "Matonge", "Bandal", "Lingwala", "Kalamu", "Ngaliema", "Mont Ngafula",
  "Lemba", "Limete", "Kinshasa",
] as const;

export function isCommune(value: string | null | undefined): boolean {
  return !!value && (COMMUNES as readonly string[]).includes(value);
}
