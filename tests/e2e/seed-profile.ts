import { expect, type Page } from "@playwright/test";

/** A returning user with one project, and optional timer preferences. */
export async function seedProfile(page: Page, preferences?: Record<string, boolean>) {
  await page.goto("/projects");
  await expect(page.getByRole("button", { name: "Begin setup", exact: true })).toBeVisible();
  await page.evaluate(async (prefs) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("BitFocusDB");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const tx = db.transaction(["configuration", "projects"], "readwrite");
    tx.objectStore("configuration").put({ name: "Steady tester", dob: null, webhook: "", currency: "USD" });
    tx.objectStore("projects").put({ uid: "steady-project", title: "Steady project", status: "Active", notes: "",
      version: "", quickLinks: [], createdAt: new Date(), updatedAt: new Date() });
    await new Promise<void>((resolve, reject) => { tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error); });
    db.close();
    if (prefs) localStorage.setItem("app-preferences", JSON.stringify({ state: prefs, version: 0 }));
  }, preferences);
}
