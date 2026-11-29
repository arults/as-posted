const { chromium } = require("/home/box/.npm/_npx/e41f203b7505f1fb/node_modules/playwright");
const fs = require("fs");
const path = require("path");

const BASE = process.env.AS_POSTED_URL || "http://127.0.0.1:8791";
const outDir = path.resolve(__dirname, "../tmp-record");
const shotDir =
  process.env.SHOT_DIR ||
  path.resolve(
    __dirname,
    "../../logs/contest-packs-2026-11-29-night/open-agentic-web/screenshots"
  );
fs.mkdirSync(outDir, { recursive: true });
fs.mkdirSync(shotDir, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForHero(page, expected, timeout = 15000) {
  await page.waitForFunction(
    (text) => document.getElementById("hero")?.textContent?.trim() === text,
    expected,
    { timeout }
  );
}

async function main() {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/google-chrome",
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });

  const desktop = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
    recordVideo: { dir: outDir, size: { width: 1280, height: 800 } },
  });
  const page = await desktop.newPage();
  await page.goto(BASE, { waitUntil: "networkidle" });
  await sleep(1600);
  await page.screenshot({
    path: path.join(shotDir, "visual-demo-asposted-desktop-before.png"),
  });

  await page.getByRole("button", { name: "Open Saturday?" }).click();
  await waitForHero(page, "Saturday we are open 10-16.");
  await sleep(2400);
  await page.screenshot({
    path: path.join(shotDir, "visual-demo-asposted-desktop-saturday.png"),
  });

  await page.getByRole("button", { name: "Open Sunday?" }).click();
  await waitForHero(page, "Not posted.");
  await sleep(2400);
  await page.screenshot({
    path: path.join(shotDir, "visual-demo-asposted-desktop-sunday.png"),
  });

  await page.getByRole("button", { name: "Size 42 harness?" }).click();
  await page.waitForSelector("#consent:not([hidden])");
  await sleep(1400);
  await page.screenshot({
    path: path.join(shotDir, "visual-demo-asposted-desktop-consent.png"),
  });

  await page.getByRole("button", { name: "Load hire desk" }).click();
  await waitForHero(page, "Size 42 sit harness is on the hire board.");
  await sleep(3200);
  await page.screenshot({
    path: path.join(shotDir, "visual-demo-asposted-desktop-hire.png"),
  });

  const video = page.video();
  await page.close();
  const videoPath = await video.path();
  await desktop.close();

  const mobile = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });
  const mpage = await mobile.newPage();
  await mpage.goto(BASE, { waitUntil: "networkidle" });
  await sleep(600);
  await mpage.screenshot({
    path: path.join(shotDir, "visual-demo-asposted-mobile-before.png"),
  });
  await mpage.getByRole("button", { name: "Open Saturday?" }).click();
  await waitForHero(mpage, "Saturday we are open 10-16.");
  await sleep(800);
  await mpage.screenshot({
    path: path.join(shotDir, "visual-demo-asposted-mobile-saturday.png"),
  });
  await mpage.getByRole("button", { name: "Open Sunday?" }).click();
  await waitForHero(mpage, "Not posted.");
  await sleep(800);
  await mpage.screenshot({
    path: path.join(shotDir, "visual-demo-asposted-mobile-sunday.png"),
  });
  await mpage.getByRole("button", { name: "Size 42 harness?" }).click();
  await mpage.waitForSelector("#consent:not([hidden])");
  await sleep(500);
  await mpage.getByRole("button", { name: "Load hire desk" }).click();
  await waitForHero(mpage, "Size 42 sit harness is on the hire board.");
  await sleep(800);
  await mpage.screenshot({
    path: path.join(shotDir, "visual-demo-asposted-mobile-hire.png"),
  });
  await mpage.close();
  await mobile.close();
  await browser.close();
  console.log("VIDEO", videoPath);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
