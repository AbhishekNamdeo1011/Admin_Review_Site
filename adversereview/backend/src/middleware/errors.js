export function fail(status, message) {
  throw Object.assign(new Error(message), { publicStatus: status });
}

export function handleError(err, req, res, next) {
  if (res.headersSent) return next(err);
  const status =
    err.publicStatus ||
    (err.status >= 400 && err.status < 500 ? err.status : 500);
  res
    .status(status)
    .json({
      error: err.publicStatus
        ? err.message
        : status === 500
          ? "Server error. Please retry."
          : "Invalid request.",
    });
}
