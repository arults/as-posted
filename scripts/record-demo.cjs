const fs = require("fs");
const path = require("path");

function loadChromium() {
  const candidates = [
    process.env.PLAYWRIGHT_CORE,
    "playwright",
    "playwright-core",
    "/tmp/pw/node_modules/playwright-core",
    "/home/box/.npm/_npx/e41f203b7505f1fb/node_modules/playwright",
  ].filter(Boolean);
  for (const candidate of candidates) {
    try {
      return require(candidate).chromium;
    } catch {
      // try the next install
    }
  }
  throw new Error("Playwright is not installed.");
}

const chromium = loadChromium();
const BASE = process.env.AS_POSTED_URL || "http://127.0.0.1:8791";
const outDir = path.resolve(__dirname, "../tmp-record");
const shotDir = process.env.SHOT_DIR || outDir;
const demoPath = path.resolve(__dirname, "../site/demo.mp4");
const chrome = ["/usr/local/bin/google-chrome", "/usr/bin/google-chrome"].find((item) => fs.existsSync(item));

fs.mkdirSync(outDir, { recursive: true });
fs.mkdirSync(shotDir, { recursive: true });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const SATURDAY = "Saturday we are open 10am\u20134pm.";
const HIRE_42 = "Size 42 sit harness is on the hire board.";

async function waitForHero(page, expected, timeout = 15000) {
  await page.waitForFunction(
    (text) => document.getElementById("hero")?.textContent?.trim() === text,
    expected,
    { timeout }
  );
}

async function lineCount(page, selector) {
  return page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return 0;
    const range = document.createRange();
    range.selectNodeContents(el);
    const tops = new Set([...range.getClientRects()].map((rect) => Math.round(rect.top)));
    return tops.size;
  }, selector);
}

async function main() {
  const browser = await chromium.launch({
    executablePath: chrome,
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
  await page.waitForSelector("#board-lines li");
  await sleep(1800);
  await page.screenshot({ path: path.join(shotDir, "visual-demo-asposted-desktop-before.png") });

  await page.getByRole("button", { name: "Open Saturday?" }).click();
  await waitForHero(page, SATURDAY);
  if ((await lineCount(page, "#hero")) !== 1) {
    throw new Error("Saturday answer wrapped; it should read as one line.");
  }
  if ((await lineCount(page, "#hero .hours")) !== 1) {
    throw new Error("Saturday hours split across lines.");
  }
  const saturdayHit = await page.locator("#board-lines li.is-hit").innerText();
  if (saturdayHit !== SATURDAY) throw new Error("Saturday line was not marked on the board.");
  await sleep(2600);
  await page.screenshot({ path: path.join(shotDir, "visual-demo-asposted-desktop-saturday.png") });

  await page.getByRole("button", { name: "Open Sunday?" }).click();
  await waitForHero(page, "Not posted.");
  if ((await page.locator("#board-lines li.is-hit").count()) !== 0) {
    throw new Error("Sunday marked a board line.");
  }
  await sleep(2400);
  await page.screenshot({ path: path.join(shotDir, "visual-demo-asposted-desktop-sunday.png") });

  await page.getByRole("button", { name: "Size 42 harness?" }).click();
  await page.waitForSelector("#consent:not([hidden])");
  await sleep(4500);
  await page.screenshot({ path: path.join(shotDir, "visual-demo-asposted-desktop-consent.png") });

  await page.getByRole("button", { name: "Load hire desk" }).click();
  await waitForHero(page, HIRE_42);
  const hireHit = await page.locator("#board-lines li.is-hit").innerText();
  if (hireHit !== HIRE_42) throw new Error("Size 42 line was not marked on the hire board.");
  await sleep(2600);
  await page.screenshot({ path: path.join(shotDir, "visual-demo-asposted-desktop-hire.png") });

  await page.getByRole("button", { name: "Size 39 harness?" }).click();
  await waitForHero(page, "Not posted.");
  const hireBoard = await page.locator("#board-lines").innerText();
  if (!hireBoard.includes("Size 42") || !hireBoard.includes("Size 40")) {
    throw new Error("Hire board was not visible for the size 39 refusal.");
  }
  if (hireBoard.includes("39")) throw new Error("Size 39 appeared on the hire board.");
  if ((await page.locator("#board-lines li.is-hit").count()) !== 0) {
    throw new Error("Size 39 marked a board line.");
  }
  await sleep(2800);
  await page.screenshot({ path: path.join(shotDir, "visual-demo-asposted-desktop-size39.png") });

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
  await mpage.waitForSelector("#board-lines li");
  await sleep(400);
  await mpage.screenshot({ path: path.join(shotDir, "visual-demo-asposted-mobile-before.png") });
  await mpage.getByRole("button", { name: "Open Saturday?" }).click();
  await waitForHero(mpage, SATURDAY);
  if ((await lineCount(mpage, "#hero .hours")) !== 1) {
    throw new Error("Saturday hours split on a phone.");
  }
  await sleep(400);
  await mpage.screenshot({ path: path.join(shotDir, "visual-demo-asposted-mobile-saturday.png") });
  await mpage.getByRole("button", { name: "Open Sunday?" }).click();
  await waitForHero(mpage, "Not posted.");
  await sleep(400);
  await mpage.screenshot({ path: path.join(shotDir, "visual-demo-asposted-mobile-sunday.png") });
  await mpage.getByRole("button", { name: "Size 42 harness?" }).click();
  await mpage.waitForSelector("#consent:not([hidden])");
  await sleep(400);
  await mpage.getByRole("button", { name: "Load hire desk" }).click();
  await waitForHero(mpage, HIRE_42);
  await sleep(400);
  await mpage.screenshot({ path: path.join(shotDir, "visual-demo-asposted-mobile-hire.png") });
  await mpage.close();
  await mobile.close();
  await browser.close();

  const { execFileSync } = require("child_process");
  execFileSync("ffmpeg", [
    "-y",
    "-i",
    videoPath,
    "-an",
    "-c:v",
    "libx264",
    "-pix_fmt",
    "yuv420p",
    "-r",
    "25",
    "-crf",
    "20",
    "-preset",
    "slow",
    "-movflags",
    "+faststart",
    demoPath,
  ], { stdio: "inherit" });
  console.log("VIDEO", demoPath);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
