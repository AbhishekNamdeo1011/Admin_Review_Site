export function fail(status, message) {
  throw Object.assign(new Error(message), { publicStatus: status });
}
export function shopFields(input = {}) {
  const fields = {};
  for (const key of ["name", "address", "owner", "reviewUrl", "website"]) {
    const value = input[key] ?? "";
    if (typeof value !== "string" || value.length > 2048)
      fail(400, "Invalid " + key);
    fields[key] = value.trim();
  }
  if (!fields.name || !fields.address)
    fail(400, "Enter a shop name and address.");
  let review;
  try {
    review = new URL(fields.reviewUrl);
  } catch {
    fail(400, "Enter a direct Google review URL.");
  }
  const short =
    review.hostname === "g.page" &&
    /^\/r\/[\w-]+\/review\/?$/.test(review.pathname);
  const place =
    review.hostname === "search.google.com" &&
    review.pathname === "/local/writereview" &&
    review.searchParams.get("placeid")?.trim();
  if (
    review.protocol !== "https:" ||
    review.username ||
    review.password ||
    review.port ||
    !(short || place)
  )
    fail(
      400,
      "Use a direct HTTPS g.page review link or Google writereview link with a placeid.",
    );
  if (fields.website) {
    let site;
    try {
      site = new URL(fields.website);
    } catch {
      fail(400, "Enter a valid website URL.");
    }
    if (
      !["https:", "http:"].includes(site.protocol) ||
      site.username ||
      site.password
    )
      fail(400, "Use an HTTP or HTTPS website URL.");
  }
  return fields;
}
