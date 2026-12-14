import { test, expect } from "@playwright/test";

// Guards the Session 33 theme overhaul: the light theme must keep text and
// surfaces on opposite luminance ends (readable), and the dark theme must stay
// dark. Regression target: light mode used to render dark panels/topbar/sidebar
// with dark text on top (invisible) because surfaces were hardcoded dark.

async function waitSetupReady(page) {
  await expect(page.locator("#setupStatus")).toContainText("Ready", { timeout: 20_000 });
}

async function createLeague(page) {
  await page.goto("/");
  await waitSetupReady(page);
  await page.locator("#openLeagueOptionsBtn").click();
  await page.selectOption("#teamSelect", "BUF");
  await page.click("#createLeagueBtn");
  await expect(page).toHaveURL(/\/game\.html$/, { timeout: 90_000 });
  await expect(page.locator("#statusChip")).toContainText("Ready", { timeout: 60_000 });
  const skip = page.locator("#tutSkipBtn");
  if (await skip.isVisible({ timeout: 3_000 }).catch(() => false)) {
    await skip.click().catch(() => {});
  }
}

async function setTheme(page, theme) {
  await page.evaluate((t) => {
    localStorage.setItem("franchise-architect-theme", t);
    document.documentElement.dataset.theme = t;
    document.body.dataset.theme = t;
  }, theme);
}

test('theme controls stay inside the mobile viewport and remain positioned after resize', async ({ page }) => {
  await page.setViewportSize({width:390,height:844});
  await createLeague(page);
  const fullView=page.locator('#mlFullViewBtn');
  if(await fullView.isVisible())await fullView.click();
  const button=page.locator('#themeToggleBtn');
  await expect(button).toHaveAttribute('aria-haspopup','dialog');
  await button.click();
  const panel=page.locator('.theme-cx-panel:visible');
  for(const width of [390,320,768]) {
    await page.setViewportSize({width,height:844});
    await expect.poll(async()=>{const box=await panel.boundingBox();return box && box.x>=0 && box.x+box.width<=width;}).toBeTruthy();
  }
  await page.keyboard.press('Escape');
  await expect(button).toBeFocused();
});

// Resolve a CSS custom property on <html> and estimate the luminance of the
// first color token found inside it (handles hex + rgb/rgba + gradients).
async function tokenLuminance(page, varName) {
  return page.evaluate((name) => {
    const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    if (!raw) return null;
    let m = raw.match(/#([0-9a-fA-F]{6})/);
    let r, g, b;
    if (m) {
      const n = parseInt(m[1], 16);
      r = (n >> 16) & 255; g = (n >> 8) & 255; b = n & 255;
    } else {
      m = raw.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
      if (!m) return null;
      r = +m[1]; g = +m[2]; b = +m[3];
    }
    return 0.2126 * r + 0.7152 * g + 0.0722 * b; // 0..255
  }, varName);
}

test("light theme keeps text and surfaces readable (opposite luminance ends)", async ({ page }) => {
  await createLeague(page);
  await setTheme(page, "light");
  await page.waitForTimeout(200);

  const ink = await tokenLuminance(page, "--ink");
  const panel = await tokenLuminance(page, "--panel-grad");
  const nav = await tokenLuminance(page, "--nav-grad");
  const topbar = await tokenLuminance(page, "--topbar-grad");
  const card = await tokenLuminance(page, "--card-grad");

  // In light mode, every major surface must be light and the text dark.
  expect(ink, "light --ink should be dark text").toBeLessThan(110);
  for (const [name, val] of [["panel", panel], ["nav", nav], ["topbar", topbar], ["card", card]]) {
    expect(val, `light --${name}-grad should be a light surface`).toBeGreaterThan(180);
    // Text and surface must contrast strongly (the original bug: ~0 gap).
    expect(val - ink, `light text/${name} contrast gap`).toBeGreaterThan(120);
  }  const activeNavColor = await page.locator(".menu-btn.active").evaluate((element) => getComputedStyle(element).color);
  expect(activeNavColor, "active navigation must keep inverse text over its dark accent gradient").toBe("rgb(255, 249, 239)");
});

test("dark theme keeps surfaces dark and text light", async ({ page }) => {
  await createLeague(page);
  await setTheme(page, "dark");
  await page.waitForTimeout(200);

  const ink = await tokenLuminance(page, "--ink");
  const panel = await tokenLuminance(page, "--panel-grad");
  const nav = await tokenLuminance(page, "--nav-grad");

  expect(ink, "dark --ink should be light text").toBeGreaterThan(180);
  expect(panel, "dark --panel-grad should be a dark surface").toBeLessThan(80);
  expect(nav, "dark --nav-grad should be a dark surface").toBeLessThan(80);
  expect(ink - panel, "dark text/panel contrast gap").toBeGreaterThan(120);
});

test("identity card renders a real scheme label, never [object Object]", async ({ page }) => {
  await createLeague(page);
  const spotlight = page.locator("#overviewTeamSpotlight");
  await expect(spotlight).toBeVisible();
  await expect(spotlight).not.toContainText("[object Object]");
  await expect(spotlight).toContainText("Chemistry");
});

test("theme toggle persists across a reload", async ({ page }) => {
  await createLeague(page);
  await setTheme(page, "light");
  await page.reload();
  await expect(page.locator("#statusChip")).toContainText("Ready", { timeout: 60_000 });
  const theme = await page.evaluate(() => document.documentElement.dataset.theme);
  expect(theme).toBe("light");
});

test("theme customizer changes appearance and accent, and persists", async ({ page }) => {
  await page.goto("/");
  await waitSetupReady(page);

  // Open the customizer popover.
  await page.click("#setupThemeToggleBtn");
  await expect(page.locator(".theme-cx-panel")).toBeVisible();

  // Pick an explicit Dark appearance + Emerald accent.
  await page.click('.theme-cx-mode[data-mode="dark"]');
  await page.click('.theme-cx-accent[data-accent="emerald"]');

  const applied = await page.evaluate(() => ({
    theme: document.documentElement.dataset.theme,
    accent: document.documentElement.dataset.accent,
    accentVar: getComputedStyle(document.documentElement).getPropertyValue("--accent").trim().toLowerCase()
  }));
  expect(applied.theme).toBe("dark");
  expect(applied.accent).toBe("emerald");
  expect(applied.accentVar).toBe("#3fbf87"); // dark emerald preset

  // Switch to Light: the emerald preset must resolve to its darkened light value.
  await page.click('.theme-cx-mode[data-mode="light"]');
  const light = await page.evaluate(() =>
    getComputedStyle(document.documentElement).getPropertyValue("--accent").trim().toLowerCase()
  );
  expect(light).toBe("#12795d");
  // A correct root token can still be shadowed by body's light palette.
  // Components inherit from body, so verify the actual downstream authority.
  expect(await page.evaluate(() => getComputedStyle(document.body).getPropertyValue("--accent").trim().toLowerCase())).toBe(light);
  expect(await page.evaluate(() => getComputedStyle(document.body).getPropertyValue("--accent-strong").trim().toLowerCase())).toBe("#0c5c46");

  // Persist across reload (pre-paint boot must restore both).
  await page.reload();
  await waitSetupReady(page);
  const afterReload = await page.evaluate(() => ({
    theme: document.documentElement.dataset.theme,
    accent: document.documentElement.dataset.accent
  }));
  expect(afterReload.theme).toBe("light");
  expect(afterReload.accent).toBe("emerald");
  expect(await page.evaluate(() => getComputedStyle(document.body).getPropertyValue("--accent").trim().toLowerCase())).toBe("#12795d");
});

test("mobile advance action remains readable across all theme accents", async ({page})=>{
  await page.setViewportSize({width:390,height:844});await createLeague(page);
  await expect(page.locator('#mlAdvanceWeekBtn')).toBeVisible();
  for(const theme of ['dark','light'])for(const accent of ['gold','emerald','azure','crimson','violet']){
    await page.evaluate(async({theme,accent})=>(await import('/lib/themeCustomizer.js')).applyTheme(theme,accent),{theme,accent});
    await page.screenshot({animations:'disabled'});
    const contrast=await page.locator('#mlAdvanceWeekBtn').evaluate(button=>{
      const s=getComputedStyle(button),l=rgb=>{const c=rgb.match(/[\d.]+/g).slice(0,3).map(Number).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;});return c[0]*.2126+c[1]*.7152+c[2]*.0722;};
      const a=l(s.color),b=l(s.backgroundColor);return(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
    });
    expect(contrast,`${theme}/${accent} mobile advance text`).toBeGreaterThanOrEqual(4.5);
  }
});

test("gold accent is the default and clears the data-accent attribute", async ({ page }) => {
  await page.goto("/");
  await waitSetupReady(page);
  await page.click("#setupThemeToggleBtn");
  await page.click('.theme-cx-accent[data-accent="gold"]');
  const accent = await page.evaluate(() => document.documentElement.dataset.accent);
  // Gold is the base palette — no data-accent override should be present.
  expect(accent).toBeUndefined();
});

test("theme customizer supports keyboard focus and arrow navigation", async ({ page }) => {
  await page.goto("/");
  await waitSetupReady(page);

  const button = page.locator("#setupThemeToggleBtn");
  await button.click();
  const panel = page.locator(".theme-cx-panel");
  await expect(panel).toBeVisible();

  const panelId = await panel.getAttribute("id");
  await expect(button).toHaveAttribute("aria-controls", panelId || "");
  await expect(page.locator(":focus")).toHaveAttribute("data-mode", "system");

  await page.keyboard.press("ArrowRight");
  await expect(page.locator(":focus")).toHaveAttribute("data-mode", "light");
  await expect(page.locator('html')).toHaveAttribute("data-theme", "light");

  await page.keyboard.press("End");
  await expect(page.locator(":focus")).toHaveAttribute("data-mode", "dark");
  await expect(page.locator('html')).toHaveAttribute("data-theme", "dark");

  await page.keyboard.press("Tab");
  await expect(page.locator(":focus")).toHaveAttribute("data-accent", "gold");
  await page.keyboard.press("ArrowRight");
  await expect(page.locator(":focus")).toHaveAttribute("data-accent", "emerald");
  await expect(page.locator('html')).toHaveAttribute("data-accent", "emerald");

  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await expect(button).toBeFocused();
});

test("first-run tutorial follows light theme readability tokens", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("franchise-architect-theme-mode", "light");
    localStorage.setItem("franchise-architect-theme", "light");
    localStorage.removeItem("vsfgm_tutorial_seen_v1");
  });

  await page.goto("/");
  await waitSetupReady(page);
  await page.locator("#openLeagueOptionsBtn").click();
  await page.selectOption("#teamSelect", "BUF");
  await page.click("#createLeagueBtn");
  await expect(page).toHaveURL(/\/game\.html$/, { timeout: 90_000 });
  await expect(page.locator(".tutorial-modal")).toBeVisible({ timeout: 60_000 });

  const metrics = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    const pixel = canvas.getContext("2d", { willReadFrequently: true });
    const luminance = (...layers) => {
      pixel.clearRect(0, 0, 1, 1);
      for (const color of layers) {
        if (!CSS.supports("color", color)) throw new Error(`Unreadable CSS color ${color}`);
        pixel.fillStyle = color;
        pixel.fillRect(0, 0, 1, 1);
      }
      const [r, g, b] = pixel.getImageData(0, 0, 1, 1).data;
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const backgroundColors = (style) => style.backgroundImage.match(/(?:rgba?|color)\([^()]+\)/g) || [style.backgroundColor];
    const modal = document.querySelector(".tutorial-modal");
    const modalColors = backgroundColors(getComputedStyle(modal));
    const choices = [...modal.querySelectorAll(".tutorial-choice")].filter(choice => choice.getClientRects().length);
    return {
      theme: document.documentElement.dataset.theme,
      modalSurface: Math.min(...modalColors.map(color => luminance(color))),
      choices: choices.map(choice => ({
        selected: choice.classList.contains("selected"),
        surface: Math.min(...backgroundColors(getComputedStyle(choice)).flatMap(color => modalColors.map(modalColor => luminance(modalColor, color)))),
        labelText: luminance(getComputedStyle(choice.querySelector(".choice-label")).color)
      }))
    };
  });

  expect(metrics.theme).toBe("light");
  expect(metrics.modalSurface, "light tutorial modal surface").toBeGreaterThan(180);
  expect(metrics.choices.some(choice => choice.selected)).toBe(true);
  expect(metrics.choices.some(choice => !choice.selected)).toBe(true);
  for (const choice of metrics.choices) {
    expect(choice.surface, "light tutorial choice surface").toBeGreaterThan(180);
    expect(choice.labelText, "light tutorial label text").toBeLessThan(110);
    expect(metrics.modalSurface - choice.labelText, "tutorial modal/text contrast gap").toBeGreaterThan(120);
    expect(choice.surface - choice.labelText, "tutorial choice/text contrast gap").toBeGreaterThan(120);
  }
});
