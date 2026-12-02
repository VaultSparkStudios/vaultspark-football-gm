// suite-status-write.mjs — S430 (Seamline 01K73QVUTL). May this run-tests.mjs publish its
// assertion counts into this repo's context/PROJECT_STATUS.json?
//
// run-tests.mjs is propagated to every repo and roots itself at its own folder. In a repo
// whose real suite is something else (Seamline's native runner), it found a couple of
// propagated studio-ops tier files, ran them, and wrote testsAssertions* — a two-file run
// published as that project's test surface.
//
// Deny only when the repo DECLARES a different suite: a package.json `test` script that
// does not run run-tests.mjs, or a non-Node project manifest. A repo that declares no test
// command at all — Analytica: no package.json, run-tests.mjs over 226 of its own test
// files — is still allowed; denying it would leave its last published count looking
// current forever (review r1). --write-status always allows.
import fs from 'node:fs';
import path from 'node:path';

export const WRITE_STATUS_FLAG = '--write-status';
const NON_NODE_MANIFESTS = ['Cargo.toml', 'pyproject.toml', 'go.mod', 'pom.xml', 'build.gradle', 'Gemfile', 'mix.exs'];

function declaredTestCommand(root) {
  try {
    const test = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))?.scripts?.test;
    return typeof test === 'string' && test.trim() ? test : null;
  } catch { return null; }
}

/** @returns {{ allowed: boolean, reason: string }} */
export function suiteStatusWrite(root, argv = []) {
  if (argv.includes(WRITE_STATUS_FLAG)) return { allowed: true, reason: `${WRITE_STATUS_FLAG} passed` };
  const test = declaredTestCommand(root);
  if (test) {
    return /\brun-tests\.mjs\b/.test(test)
      ? { allowed: true, reason: 'package.json test runs run-tests.mjs' }
      : { allowed: false, reason: `package.json test is "${test.slice(0, 60)}", not run-tests.mjs, so these counts are not this repo's suite (pass ${WRITE_STATUS_FLAG} to publish anyway)` };
  }
  const manifest = NON_NODE_MANIFESTS.find((f) => fs.existsSync(path.join(root, f)));
  if (manifest) {
    return { allowed: false, reason: `${manifest} declares a non-Node project whose suite is not run-tests.mjs (pass ${WRITE_STATUS_FLAG} to publish anyway)` };
  }
  return { allowed: true, reason: 'no other test suite is declared; run-tests.mjs is this repo\'s suite' };
}
