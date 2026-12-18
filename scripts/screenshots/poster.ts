/**
 * Lays an app screenshot into `poster.html` and saves the poster: the README's pictures as
 * marketing images (the user, 2026-12-18). The raw shot never touches the disk.
 */
import { expect, type Page } from "@playwright/test";

export interface PosterWords {
  readonly headline: string;
  readonly line: string;
}

export async function poster(page: Page, path: string, words: PosterWords): Promise<void> {
  const shot = (await page.screenshot()).toString("base64");

  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.goto("/scripts/screenshots/poster.html");
  await page.evaluate(
    ({ image, headline, line }) =>
      new Promise<void>((resolve, reject) => {
        const img = document.querySelector<HTMLImageElement>("#shot");
        const title = document.querySelector("#headline");
        const lede = document.querySelector("#line");

        if (img === null || title === null || lede === null) {
          reject(new Error("The poster template is missing a part."));

          return;
        }
        title.textContent = headline;
        lede.textContent = line;
        img.onload = () => {
          resolve();
        };
        img.onerror = () => {
          reject(new Error("The screenshot did not load into the poster."));
        };
        img.src = `data:image/png;base64,${image}`;
      }),
    { image: shot, ...words },
  );
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator(".brand img")).toHaveJSProperty("complete", true);
  // JPEG: a poster is mostly smooth gradient, which PNG kept at nearly 4 MB a picture.
  await page.screenshot({ path, type: "jpeg", quality: 90 });
}
