// Existing hbbtzn aliases are compatibility inputs, not the policy for new instances.
// Keep the two consumers' historical acceptance ranges unchanged.
export const LEGACY_H5_BASE_HOST = 'hbbtzn.com';

export function legacyH5StorefrontApplication(hostname: string): string | undefined {
  const level = /^h([6-9]|\d\d+)\.hbbtzn\.com$/i.exec(hostname.trim())?.[1];
  return level && `h${Number(level)}`;
}

export function legacyH5CatalogApplication(hostname: string): string | undefined {
  const match = /^h([0-9]+)\.hbbtzn\.com$/i.exec(hostname.trim());
  if (!match || Number(match[1]) < 6) return undefined;
  return `h${Number(match[1])}`;
}
