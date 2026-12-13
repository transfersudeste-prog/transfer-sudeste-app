// Driver installation: resolve imports from this external module, not an inline script.
// The session module must be the same canonical module imported by application-legacy.js.
export async function startDriverInstallation({
  loadSession = () => import('../auth/session.js'),
  loadApplication = () => import('../../main.js?v=31.15-r12'),
  fail = (code, error) => window.tsDriverBootFailure(code, error),
  root = document.documentElement
} = {}) {
  let session;
  try {
    root.dataset.driverBoot = 'session';
    session = await loadSession();
  } catch (error) {
    fail('TS-D01', error); return false;
  }
  if (root.dataset.installation !== 'driver' || session.sessionStorageKey !== 'ts-supabase-session-driver') {
    fail('TS-D02'); return false;
  }
  try {
    root.dataset.driverBoot = 'application';
    await loadApplication();
    root.dataset.driverBoot = 'ready';
    return true;
  } catch (error) {
    fail('TS-D03', error); return false;
  }
}
if (typeof document !== 'undefined') void startDriverInstallation();
