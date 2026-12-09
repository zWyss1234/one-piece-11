import { expect, test } from '@playwright/test'

// Compte en ligne, à travers le serveur local : création, défi du jour vérifié et classé,
// reprise de la progression sur un autre appareil, suppression du compte.
test('compte : score du jour vérifié, classement, autre appareil, suppression', async ({ browser }) => {
  const name = `E2E ${Math.random().toString(36).slice(2, 8)}`
  const password = 'mot-de-passe-e2e'
  const phone = await (await browser.newContext()).newPage()

  await phone.goto('/#/profil')
  await phone.getByLabel('Pseudo du compte').fill(name)
  await phone.getByLabel(/Mot de passe/).fill(password)
  await phone.getByRole('button', { name: 'Créer mon compte' }).click()
  await expect(phone.getByText('Connecté en tant que')).toBeVisible()

  // Draft du jour : 6 recrues. Le serveur rejoue les choix et classe le score.
  await phone.goto('/#/jouer/draft/jour')
  for (let i = 0; i < 6; i++) await phone.locator('.quiz-option').first().click()
  await expect(phone.getByText('Score envoyé au classement')).toBeVisible()

  await phone.goto('/#/classements')
  await phone.getByLabel('Défi').selectOption('draft')
  await expect(phone.locator('.board-list li.me')).toContainText(name)

  // Autre appareil : la connexion récupère la progression du compte (prime gagnée au draft).
  const laptop = await (await browser.newContext()).newPage()
  await laptop.goto('/#/profil')
  await laptop.getByRole('button', { name: 'Se connecter' }).click()
  await laptop.getByLabel('Pseudo du compte').fill(name)
  await laptop.getByLabel(/Mot de passe/).fill(password)
  await laptop.getByRole('button', { name: 'Me connecter' }).click()
  await expect(laptop.getByText('Connecté en tant que')).toBeVisible()
  await expect(laptop.locator('.bounty-pill')).not.toContainText(/^\s*0\s*฿/)

  // Suppression : le pseudo disparaît du classement.
  await phone.goto('/#/profil')
  await phone.getByRole('button', { name: 'Supprimer mon compte' }).click()
  await phone.getByLabel('Mot de passe, pour confirmer').fill(password)
  await phone.getByRole('button', { name: 'Supprimer définitivement' }).click()
  await expect(phone.getByText('Compte supprimé')).toBeVisible()
  await phone.goto('/#/classements')
  await phone.getByLabel('Défi').selectOption('draft')
  await expect(phone.getByText(name)).toHaveCount(0)
})
