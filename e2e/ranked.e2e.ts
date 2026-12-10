import { expect, test, type Page } from '@playwright/test'

// Invitation d'un ami, salons publics et parties classées arbitrées par le serveur (relais local).

async function signUp(page: Page, name: string) {
  await page.goto('/#/profil')
  await page.getByLabel('Pseudo du compte').fill(name)
  await page.getByLabel(/Mot de passe/).fill('mot-de-passe-e2e')
  await page.getByRole('button', { name: 'Créer mon compte' }).click()
  await expect(page.getByText('Connecté en tant que')).toBeVisible()
}

test('ami invité à une partie, puis partie classée avec Elo', async ({ browser }) => {
  test.setTimeout(120_000)
  const tag = Math.random().toString(36).slice(2, 7)
  const a = await (await browser.newContext()).newPage()
  const b = await (await browser.newContext()).newPage()
  await signUp(a, `Ace ${tag}`)
  await signUp(b, `Bon ${tag}`)
  await a.getByLabel('Pseudo d’un ami').fill(`Bon ${tag}`)
  await a.getByRole('button', { name: 'Ajouter' }).click()
  await b.reload()
  await b.getByRole('button', { name: 'Accepter' }).click()
  await expect(b.getByText('Tes amis (1)')).toBeVisible()

  // Ace crée une partie et invite Bon, qui voit l'invitation en haut de la page.
  await a.goto('/#/multi')
  await a.getByRole('button', { name: 'Créer', exact: true }).click()
  await a.getByRole('button', { name: 'Inviter' }).click()
  await expect(a.getByRole('button', { name: 'Invité' })).toBeVisible()
  await b.goto('/#/')
  await b.reload()
  await expect(b.getByText(`Ace ${tag} t’invite à jouer.`)).toBeVisible({ timeout: 25_000 })
  await b.getByRole('button', { name: `Rejoindre la partie de Ace ${tag}` }).click()
  await expect(b.getByText(/Connecté avec/)).toBeVisible()
  await b.getByRole('button', { name: 'Quitter' }).click()
  await a.getByRole('button', { name: 'Quitter' }).click()

  // Partie classée : les deux cherchent un adversaire au morpion, le serveur les réunit et arbitre.
  for (const p of [a, b]) {
    await p.goto('/#/multi')
    await p.locator('.ranked-game', { hasText: 'Morpion' }).getByRole('button', { name: 'Chercher un adversaire' }).click()
  }
  await expect(a.getByRole('grid')).toBeVisible({ timeout: 20_000 })
  await expect(b.getByRole('grid')).toBeVisible()
  await expect(a.locator('.game-sub')).toContainText('Partie classée · Morpion · Elo 1000 contre 1000')
  // Bon abandonne : Ace gagne et son Elo monte de 16.
  await b.getByRole('button', { name: 'Abandonner' }).click()
  await b.getByRole('button', { name: 'Confirmer l’abandon' }).click()
  await expect(a.getByText('Classement Elo : 1016 (+16)')).toBeVisible()
  await expect(b.getByText('Classement Elo : 984 (−16)')).toBeVisible()
  await expect(a.getByRole('button', { name: 'Nouvelle partie classée' })).toBeVisible()
  await expect(a.locator('.elo-change').getByRole('button', { name: 'Partager' })).toBeVisible()
  await expect(a.getByLabel('Message')).toHaveCount(0)

  await a.getByRole('button', { name: 'Quitter' }).click()
  await a.goto('/#/classements')
  await a.getByRole('button', { name: 'Elo' }).click()
  await expect(a.locator('.board-list li.me')).toContainText('1016')
})

test('salon public : une partie rendue publique se rejoint depuis la liste, sans chat', async ({ browser }) => {
  const host = await (await browser.newContext()).newPage()
  const guest = await (await browser.newContext()).newPage()
  await host.goto('/#/multi')
  await host.getByLabel('Ton pseudo').fill(`Salon ${Math.random().toString(36).slice(2, 6)}`)
  const name = await host.getByLabel('Ton pseudo').inputValue()
  await host.getByRole('button', { name: 'Créer', exact: true }).click()
  await host.getByLabel(/salons publics/).check()
  await guest.goto('/#/multi')
  await guest.getByRole('button', { name: `Rejoindre la partie de ${name}` }).click({ timeout: 15_000 })
  await expect(guest.getByText('Adversaire trouvé', { exact: false })).toBeVisible()
  await expect(host.getByLabel('Message')).toHaveCount(0)
  await expect(guest.getByLabel('Message')).toHaveCount(0)
})

test('Devine le perso classé : le mystère n’arrive jamais dans le navigateur avant la fin', async ({ browser }) => {
  test.setTimeout(90_000)
  const tag = Math.random().toString(36).slice(2, 7)
  const a = await (await browser.newContext()).newPage()
  const b = await (await browser.newContext()).newPage()
  const states: { mysteryId: string; winner: unknown; hidden?: unknown }[] = []
  for (const p of [a, b]) {
    p.on('websocket', (ws) => ws.on('framereceived', ({ payload }) => {
      try {
        const m = JSON.parse(String(payload))
        if (m.type === 'game' && m.payload?.kind === 'state' && m.payload.state) states.push(m.payload.state)
      } catch { /* ping */ }
    }))
  }
  await signUp(a, `Cia ${tag}`)
  await signUp(b, `Dal ${tag}`)
  for (const p of [a, b]) {
    await p.goto('/#/multi')
    await p.locator('.ranked-game', { hasText: 'Devine le perso' }).getByRole('button', { name: 'Chercher un adversaire' }).click()
  }
  await expect(a.locator('.game-sub')).toContainText('Partie classée · Devine le perso', { timeout: 20_000 })
  // Celui dont c'est le tour propose Luffy : les indices s'affichent, calculés par le serveur.
  await expect.poll(async () => (await a.getByLabel('Propose un personnage').count()) + (await b.getByLabel('Propose un personnage').count())).toBe(1)
  const turn = (await a.getByLabel('Propose un personnage').count()) ? a : b
  await turn.getByLabel('Propose un personnage').fill('Monkey D. Luffy')
  await turn.getByLabel('Propose un personnage').press('Enter')
  await expect(turn.locator('.guess-list li')).toHaveCount(1)
  const over = (await turn.locator('.reveal').count()) > 0
  if (!over) await expect(turn.locator('.clue').first()).toBeVisible()

  const playing = states.filter((s) => !s.winner)
  expect(playing.length).toBeGreaterThan(0)
  expect(playing.every((s) => s.mysteryId === '' && s.hidden)).toBe(true)

  if (!over) {
    await a.getByRole('button', { name: 'Abandonner' }).click()
    await a.getByRole('button', { name: 'Confirmer l’abandon' }).click()
    await expect(b.getByText('Classement Elo : 1016 (+16)')).toBeVisible()
    // À la fin, le mystère est dévoilé à tous les deux.
    await expect(a.locator('.reveal')).toBeVisible()
  }
})
