export async function request(path, method = "GET", body) {
  const res = await fetch("/api" + path, {
    method,
    cache: "no-store",
    headers: body ? { "Content-Type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    if (res.status === 401 && path != "/login")
      window.dispatchEvent(new Event("signedout"));
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || "Request failed. Please retry.");
  }
  if (res.status === 204) return;
  return res.headers.get("content-type")?.includes("application/json")
    ? res.json()
    : res.blob();
}
export function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
