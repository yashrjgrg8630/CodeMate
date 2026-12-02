const CLOUDFLARE_PAGES_HOST = /^(?:[a-z0-9-]+\.)?codemate-ai\.pages\.dev$/;

export function isCloudflarePagesPreviewOrigin(origin: string): boolean {
  try {
    const url = new URL(origin);
    return (
      url.protocol === "https:" &&
      url.origin === origin &&
      CLOUDFLARE_PAGES_HOST.test(url.hostname)
    );
  } catch {
    return false;
  }
}

export function isAllowedFrontendOrigin(
  origin: string,
  productionOrigin: string,
): boolean {
  return origin === productionOrigin || isCloudflarePagesPreviewOrigin(origin);
}
