import { expect, test, type Page } from '@playwright/test'

/** Les erreurs JavaScript de la page font échouer le test. */
function watchErrors(page: Page) {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => m.type() === 'error' && !/wikia|nocookie|favicon/i.test(m.text()) && errors.push(m.text()))
  return errors
}

test('toutes les pages et tous les modes s’ouvrent sans erreur', async ({ page }) => {
  const errors = watchErrors(page)
  const routes = ['/', '/modes', '/defis', '/multi', '/classements', '/collection', '/stats', '/profil', '/reglages',
    ...['grille', 'devine', 'bingo', 'hol', 'fruits', 'chrono', 'silhouette', 'draft'].map((m) => `/jouer/${m}/jour`),
    ...['grille', 'devine', 'bingo', 'hol', 'fruits', 'chrono', 'survie', 'silhouette', 'draft'].map((m) => `/jouer/${m}/hasard`),
    '/jouer/grille/semaine', '/jouer/grille/archive/2026-12-01']
  for (const r of routes) {
    await page.goto(`/#${r}`)
    await expect(page.locator('main')).not.toBeEmpty()
    await expect(page.locator('.skeleton')).toHaveCount(0)
  }
  expect(errors).toEqual([])
})

test('grille : une réponse remplit la case, ou coûte un essai si elle est fausse', async ({ page }) => {
  await page.goto('/#/jouer/grille/hasard')
  const cell = page.getByRole('gridcell').first()
  const label = (await cell.getAttribute('aria-label')) ?? ''
  await cell.click()
  // Un personnage qui ne remplit sûrement pas « … et … » : on cherche parmi tous, puis on vérifie l'effet.
  await page.getByPlaceholder('Nom du personnage…').fill('Luffy')
  const before = await page.locator('.pip.on').count()
  await page.locator('.picker li button').first().click()
  const after = await page.locator('.pip.on').count()
  const found = await page.locator('.cell.owned').count()
  // Soit c'était juste (la case est remplie, aucun essai perdu), soit faux (un essai en moins).
  expect(found === 1 ? after === before : after === before - 1).toBe(true)
  expect(label).toContain(' et ')
})

test('chronologie : une manche se valide et affiche son score', async ({ page }) => {
  await page.goto('/#/jouer/chrono/hasard')
  const options = page.locator('.quiz-option')
  await expect(options).toHaveCount(4)
  for (let i = 0; i < 4; i++) await options.nth(i).click()
  await page.getByRole('button', { name: /Valider/ }).click()
  await expect(page.getByRole('status').filter({ hasText: /\/4|Parfait/ })).toBeVisible()
})

test('défis de la semaine : la grille et les missions s’affichent', async ({ page }) => {
  await page.goto('/#/defis')
  await expect(page.getByRole('heading', { name: 'Défis de la semaine' })).toBeVisible()
  await expect(page.locator('.missions li')).toHaveCount(4)
  await page.getByRole('button', { name: /Grille de la semaine/ }).click()
  await expect(page.locator('.solo-head .label').first()).toContainText('Grille de la semaine')
})
