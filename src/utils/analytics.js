const AUTOMATION_UA_RE =
  /HeadlessChrome|PhantomJS|Playwright|Puppeteer|Selenium|WebDriver|Cypress|SlimerJS|Splash/i;

export function isAutomatedBrowser() {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return true;
  try {
    const disabled = window.localStorage?.getItem('umami.disabled');
    if (disabled === '1' || disabled === 'true') return true;
  } catch {
    // Ignore storage access errors in strict privacy webviews
  }
  if (navigator.webdriver === true) return true;
  if (AUTOMATION_UA_RE.test(navigator.userAgent || '')) return true;
  if (
    window.__nightmare ||
    window._phantom ||
    window.callPhantom ||
    window.__playwright ||
    window.__pw_manual ||
    window.Cypress ||
    window.domAutomation ||
    window.domAutomationController
  ) {
    return true;
  }
  if (Array.isArray(navigator.languages) && navigator.languages.length === 0 && !navigator.language) {
    return true;
  }
  return false;
}

export function trackUmami(eventName, data) {
  try {
    if (isAutomatedBrowser()) return;
    if (typeof window !== 'undefined' && window.umami && typeof window.umami.track === 'function') {
      if (data && Object.keys(data).length > 0) {
        window.umami.track(eventName, data);
      } else {
        window.umami.track(eventName);
      }
    }
  } catch {
    // Analytics must never interrupt user experience
  }
}
