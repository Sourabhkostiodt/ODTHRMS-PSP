/** Browser-reachable origin. 0.0.0.0 is a bind address and cannot be opened. */
export function publicOrigin(request: Request) {
  const url = new URL(request.url);
  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = forwardedHost || request.headers.get("host") || url.host;
  const hostname = host.replace(/^\[|\]$/g, "").split(":")[0];
  const safeHost =
    hostname === "0.0.0.0" || hostname === "::" || hostname === "[::]"
      ? host.replace(hostname, "localhost")
      : host;
  const proto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || url.protocol.replace(":", "");
  return `${proto}://${safeHost}`;
}

export function publicUrl(request: Request, path: string) {
  return new URL(path, publicOrigin(request));
}
