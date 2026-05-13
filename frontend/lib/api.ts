/** Central API origin for browser fetches — never inject secrets here. */
export function getApiUrl(): string {
  return process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";
}
