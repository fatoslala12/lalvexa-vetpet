import { expect, test } from "@playwright/test";

const password = process.env.DEMO_PASSWORD ?? "";

async function login(page: import("@playwright/test").Page, email: string) {
  await page.goto("/");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: "Hyr" }).click();
  await page.waitForURL((url) => url.pathname !== "/", { timeout: 20000 });
}

test("login në celular shfaq formularin", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Hyr në klinikë" })).toBeVisible();
  await expect(page.locator("#email")).toBeVisible();
  await expect(page.locator("section.login-side p.text-sm.font-semibold")).toHaveText("LalVexa VetPet");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
  expect(overflow).toBeFalsy();
});

test("administratori i klinikës hap faqet kryesore", async ({ page }) => {
  await login(page, "elira.hoxha@luna.vet");
  const paths = ["/paneli", "/takimet", "/pritja", "/detyrat", "/njoftimet", "/pacientet", "/klientet", "/vizitat", "/vaksinat", "/laboratori", "/kirurgjia", "/hospitalizimi", "/imazheria", "/asistenti", "/farmacia", "/petshop", "/faturat", "/raportet", "/cilesimet", "/auditi"];
  for (const path of paths) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBeLessThan(400);
    await expect(page.locator("body")).not.toContainText("Application error");
  }
});

test("super admin hap panelin e platformës", async ({ page }) => {
  await login(page, "admin@lalvexa.al");
  await expect(page).toHaveURL(/platforma/);
  await expect(page.getByRole("heading", { name: "Administrimi i platformës" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Basic" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Enterprise" })).toBeVisible();
});

test("rolet e tjera hapen faqen e tyre", async ({ page }) => {
  await login(page, "ana.leka@luna.vet");
  await expect(page).toHaveURL(/portali/);
  await page.goto("/");
  await page.context().clearCookies();
  await login(page, "finance.luna@luna.vet");
  await expect(page).toHaveURL(/faturat/);
});
