import { expect, test } from '@playwright/test'

// Partie en ligne à deux, à travers le relais local : connexion, rechargement en pleine partie,
// abandon et départ.
test('partie en ligne : reconnexion après rechargement, puis abandon', async ({ browser }) => {
  const hostCtx = await browser.newContext()
  const guestCtx = await browser.newContext()
  const host = await hostCtx.newPage()
  const guest = await guestCtx.newPage()

  await host.goto('/#/multi')
  await host.getByRole('button', { name: 'Créer', exact: true }).click()
  const code = (await host.locator('.code').innerText()).trim()
  expect(code).toMatch(/^[A-Z0-9]{5}$/)
  await expect(host.getByRole('img', { name: `QR code pour rejoindre la partie ${code}` })).toBeVisible()

  await guest.goto(`/?join=${code}`)
  await guest.getByRole('button', { name: 'Rejoindre', exact: true }).click()
  await expect(guest.getByText(/Connecté avec/)).toBeVisible()

  await host.getByRole('button', { name: 'Lancer le morpion' }).click()
  await expect(guest.locator('.scoreboard')).toBeVisible()

  // L'invité recharge la page : il revient dans la partie tout seul.
  await guest.reload()
  await expect(guest.locator('.scoreboard')).toBeVisible({ timeout: 15_000 })

  // L'hôte recharge : la partie reprend aussi de son côté.
  await host.reload()
  await expect(host.locator('.scoreboard')).toBeVisible({ timeout: 15_000 })
  await expect(guest.locator('.duo-alert')).toHaveCount(0, { timeout: 15_000 })

  // Abandon de l'invité (en deux appuis).
  await guest.getByRole('button', { name: 'Abandonner' }).click()
  await guest.getByRole('button', { name: 'Confirmer l’abandon' }).click()
  await expect(guest.getByText('Tu as abandonné la manche.')).toBeVisible()
  await expect(host.getByText(/a abandonné la manche/)).toBeVisible()
  await expect(host.getByText('Tu as gagné !')).toBeVisible()

  // L'invité quitte : l'hôte est prévenu.
  await guest.getByRole('button', { name: 'Quitter' }).click()
  await expect(host.getByText('Ton ami a quitté la partie.')).toBeVisible()

  await hostCtx.close()
  await guestCtx.close()
})
