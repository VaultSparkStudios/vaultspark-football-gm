/**
 * hook-version.mjs — S157 #11. Parse the `# hook-version: N` header from a git
 * hook body. Shared by install-hooks --check and machine-probe so the version
 * convention has one definition (no twin-pair drift).
 */
export function hookVersion(content) {
  const m = (content || '').match(/^#\s*hook-version:\s*(\d+)/m);
  return m ? Number(m[1]) : 0;
}
