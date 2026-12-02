/** Kinshasa communes and well-known neighbourhoods sellers can choose. */
export const COMMUNES = [
  "Gombe", "Kintambo", "Matonge", "Bandal", "Lingwala", "Kalamu", "Ngaliema", "Mont Ngafula",
  "Lemba", "Limete", "Kinshasa",
  "Barumbu", "Bumbu", "Kasa-Vubu", "Kimbanseke", "Kisenso", "Makala", "Maluku", "Masina", "Matete",
  "Mont-Ngafula", "Ndjili", "Ngaba", "Ngiri-Ngiri", "Nsele", "Selembao", "Lubumbashi", "Goma",
  "Bukavu", "Kisangani", "Matadi", "Mbuji-Mayi", "Kananga", "Autre ville",
] as const;

export function isCommune(value: string | null | undefined): boolean {
  return !!value && (COMMUNES as readonly string[]).includes(value);
}
