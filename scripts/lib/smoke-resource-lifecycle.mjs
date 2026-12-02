/** Close every resource owned by the smoke, including when browser launch or
 * browser teardown fails. Cleanup failure remains a real failure. */
export async function closeSmokeResources({ browser, server }) {
  try {
    if (browser) await browser.close();
  } finally {
    if (server) await new Promise((resolve, reject) => {
      server.close(error => error && error.code !== "ERR_SERVER_NOT_RUNNING" ? reject(error) : resolve());
    });
  }
}
