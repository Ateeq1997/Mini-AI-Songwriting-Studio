/** Browser helper: POSTs JSON and always resolves to data or a readable error. */
export async function post<T>(
  url: string,
  body: unknown = {},
): Promise<{ data: T; error?: undefined } | { data?: undefined; error: string; status: number }> {
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await response.json().catch(() => ({}));
    if (response.ok) return { data };
    return { error: data.error ?? "Something went wrong. Please try again.", status: response.status };
  } catch {
    return { error: "Could not reach the server. Check your connection and try again.", status: 0 };
  }
}
