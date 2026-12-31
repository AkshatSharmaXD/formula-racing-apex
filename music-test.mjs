import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: ["--no-sandbox"],
});
try {
  const page = await browser.newPage();
  await page.route("**/music-test", (route) =>
    route.fulfill({ contentType: "text/html", body: "<button>Start</button>" }),
  );
  await page.goto(
    new URL("/music-test", process.env.APEX_URL || "http://localhost:5173")
      .href,
  );
  await page.evaluate(async () => {
    const Original = window.Audio;
    window.Audio = class extends Original {
      constructor(...args) {
        super(...args);
        window.song = this;
      }
    };
    window.music = await import("/src/music.ts");
    document.querySelector("button").onclick = () => music.menuSound(true, 25);
  });
  await page.click("button");
  for (const name of ["Grateful", "Fight Back", "Flirt", "Cold", "Grateful"]) {
    await page.waitForFunction(
      (name) =>
        song.title.endsWith(name) &&
        !song.paused &&
        song.currentTime > 0 &&
        song.duration > 1,
      name,
      { timeout: 10000 },
    );
    const state = await page.evaluate(() => [
      song.title,
      song.volume,
      song.duration,
    ]);
    console.log(state);
    assert.equal(state[1], 0.25);
    await page.evaluate(() => (song.currentTime = song.duration - 0.18));
  }
  assert(
    await page.evaluate(() => {
      music.menuSound(false, 25);
      return song.paused;
    }),
  );
  await page.evaluate(() => music.menuSound(true, 25));
  await page.waitForFunction(() => !song.paused);
  assert(
    await page.evaluate(() => {
      music.menuSound(true, 0);
      return song.paused && song.volume === 0;
    }),
  );
  console.log("Playlist, loop, race pause, resume and mute passed");
} finally {
  await browser.close();
}
