import { test, expect } from "@playwright/test";
import { seedProfile } from "./seed-profile";

for (const phone of [false, true]) {
  test(`${phone ? "Phone" : "Desktop"} mixer filters, pins and fades real loops`, async ({ page }) => {
    if (phone) await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript(() => {
      const channels: { gain: GainNode; media: HTMLMediaElement }[] = [];
      Object.assign(window, { channels });
      const connect = AudioContext.prototype.createMediaElementSource;
      AudioContext.prototype.createMediaElementSource = function (media) {
        const source = connect.call(this, media);
        const wire = source.connect.bind(source);
        source.connect = ((gain: GainNode) => {
          channels.push({ gain, media });
          return wire(gain);
        }) as typeof source.connect;
        return source;
      };
    });
    await seedProfile(page);
    await page.goto("/");
    if (phone) await page.getByRole("button", { name: "Ambient sounds", exact: true }).click();
    const search = page.getByRole("searchbox", { name: "Search sounds" });
    await search.fill("tent rain");
    const button = page.getByRole("button", { name: /Rain on a Tent/ });
    await expect(button).toBeVisible();
    await button.click();
    const readings = () => page.evaluate(() => {
      const { gain, media } = (window as unknown as { channels: { gain: GainNode; media: HTMLMediaElement }[] }).channels[0];
      return [gain.gain.value.toFixed(1), media.paused, media.currentTime > 0];
    });
    await expect.poll(readings).toEqual(["0.6", false, true]);
    await search.fill("unfindable");
    await expect(page.getByText("No matching sounds")).toBeVisible();
    await search.press("Escape");
    await expect(search).toHaveValue("");
    await expect(search.locator("../..").getByRole("listitem").first()).toContainText("Rain on a Tent");
    await page.getByRole("slider", { name: "Rain on a Tent volume" }).fill("40");
    const pause = page.getByRole("button", { name: /^Pause (selected ambience )?sounds$/ });
    await pause.click();
    await expect.poll(readings).toEqual(["0.0", true, true]);
    await page.getByRole("button", { name: /^Play (selected ambience )?sounds$/ }).click();
    await expect.poll(readings).toEqual(["0.4", false, true]);
    await button.click();
    await expect.poll(readings).toEqual(["0.0", true, true]);
    if (phone) await page.getByRole("button", { name: "Close drawer" }).click();
  });
}

test("palette remembers navigation and returns keyboard focus on Escape", async ({ page }) => {
  await seedProfile(page);
  await page.goto("/calendar");
  await expect(page.getByRole("searchbox", { name: "Search sounds" })).toBeVisible();
  await page.goto("/projects");
  const trigger = page.getByRole("button", { name: "Search and commands Ctrl K", exact: true });
  await trigger.focus();
  await page.keyboard.press("Control+k");
  const palette = page.getByRole("dialog", { name: "Command palette" });
  await expect(palette.getByRole("combobox")).toBeFocused();
  await expect(palette.getByRole("option").first()).toContainText("Calendar");
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
});
