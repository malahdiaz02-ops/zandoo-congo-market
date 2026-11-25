/** Kinshasa communes and well-known neighbourhoods sellers can choose. */
export const COMMUNES = [
  "Gombe", "Kintambo", "Matonge", "Bandal", "Barumbu", "Bumbu", "Kalamu", "Kasa-Vubu", "Kimbanseke",
  "Kinshasa", "Kisenso", "Lemba", "Limete", "Lingwala", "Makala", "Maluku", "Masina", "Matete",
  "Mont-Ngafula", "Ndjili", "Ngaba", "Ngaliema", "Ngiri-Ngiri", "Nsele", "Selembao",
  "Lubumbashi", "Goma", "Bukavu", "Kisangani", "Matadi", "Mbuji-Mayi", "Kananga", "Autre ville",
] as const;

export function isCommune(value: string | null | undefined): boolean {
  return !!value && (COMMUNES as readonly string[]).includes(value);
}
