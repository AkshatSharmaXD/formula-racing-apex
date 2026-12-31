export async function enterGuest(page) {
  for (const name of ["Play as guest", "Select team", "Single player"])
    await page
      .getByRole("button", { name, exact: true })
      .evaluate((b) => b.click(), undefined, { timeout: 60000 });
}
