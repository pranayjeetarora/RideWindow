import { test, expect, loadAllTestAccounts } from 'deepspace/testing'

test('a new rider is asked what they ride, then sees picks', async ({ page }) => {
  await page.goto('/home')
  await expect(page.getByRole('heading', { name: 'What do you ride?' })).toBeVisible({ timeout: 15000 })
  await page.getByRole('button', { name: /^Sport/ }).click()
  await expect(page.getByRole('heading', { name: 'Where should I ride?' })).toBeVisible()
  await expect(page.getByLabel('Bike type')).toHaveValue('sport')
})

test('photo spots page loads for signed-out riders', async ({ page }) => {
  await page.goto('/spots')
  await expect(page.getByRole('heading', { name: 'Photo spots' })).toBeVisible({ timeout: 15000 })
  await expect(page.getByRole('button', { name: 'Add spot' })).toBeVisible()
})

test.describe('two riders', () => {
  test.skip(loadAllTestAccounts().length < 2, 'Needs 2 test accounts. See tests/collab.spec.ts for how to create them.')

  test('one rider cannot see another rider’s garage', async ({ users }) => {
    const [a, b] = await users(2)
    await b.page.goto('/garage')
    await b.page.getByLabel('Search bikes').fill('rebel 500')
    await b.page.getByRole('button', { name: /Rebel 500/ }).click()
    await expect(b.page.getByRole('heading', { name: 'Honda Rebel 500' })).toBeVisible({ timeout: 15000 })

    await a.page.goto('/garage')
    await a.page.getByLabel('Search bikes').fill('zx6r')
    await a.page.getByRole('button', { name: /Ninja ZX-6R/ }).click()
    await expect(a.page.getByRole('heading', { name: 'Kawasaki Ninja ZX-6R' })).toBeVisible({ timeout: 15000 })

    await b.page.reload()
    await expect(b.page.getByRole('heading', { name: 'Honda Rebel 500' })).toBeVisible({ timeout: 15000 })
  })
})
