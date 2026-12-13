import { expect, test, type Page } from '@playwright/test'

// Invitation d'un ami, salons publics et parties classées arbitrées par le serveur (relais local).

async function signUp(page: Page, name: string) {
  await page.goto('/#/profil')
  await page.getByLabel('Pseudo du compte').fill(name)
  await page.getByLabel(/Mot de passe/).fill('mot-de-passe-e2e')
  await page.getByRole('button', { name: 'Créer mon compte' }).click()
  await expect(page.getByText('Connecté en tant que')).toBeVisible()
}

test('ami invité à une partie, puis deux parties classées de morpion avec Elo (abandon, puis partie jouée jusqu’au bout)', async ({ browser }) => {
  test.setTimeout(150_000)
  const tag = Math.random().toString(36).slice(2, 7)
  const a = await (await browser.newContext()).newPage()
  const b = await (await browser.newContext()).newPage()
  // Dernier état de la partie reçu par chaque navigateur : donne les critères de la grille.
  const last: Record<string, { rows: string[]; cols: string[] }> = {}
  for (const [key, p] of [['a', a], ['b', b]] as const) {
    p.on('websocket', (ws) => ws.on('framereceived', ({ payload }) => {
      try {
        const m = JSON.parse(String(payload))
        if (m.type === 'game' && m.payload?.kind === 'state' && m.payload.state?.rows) last[key] = m.payload.state
      } catch { /* ping */ }
    }))
  }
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

  // Deuxième partie classée, jouée jusqu'à une ligne gagnante (le même couple de comptes, pour ne pas
  // dépasser la limite de comptes créés par heure du serveur local).
  delete last.a
  delete last.b
  await b.getByRole('button', { name: 'Quitter' }).click()
  for (const p of [a, b]) {
    await p.goto('/#/multi')
    await p.reload()
    await p.locator('.ranked-game', { hasText: 'Morpion' }).getByRole('button', { name: 'Chercher un adversaire' }).click()
  }
  await expect(a.getByRole('grid')).toBeVisible({ timeout: 20_000 })
  await expect(b.getByRole('grid')).toBeVisible()
  await expect(a.locator('.game-sub')).toContainText('Partie classée · Morpion · Elo')
  await expect.poll(() => last.a?.rows?.length).toBe(3)

  // Les 9 personnages d'une solution de la grille (un par case, tous différents) ; le gagnant en joue trois.
  // Calculé dans la page avec les vraies règles du site (le serveur de dev sert les modules).
  const names = await a.evaluate(async ({ rows, cols }) => {
    const crit = '/src/core/criteria.ts'
    const chars = '/src/data/characters.ts'
    const { gridSolution } = await import(/* @vite-ignore */ crit)
    const { characterById } = await import(/* @vite-ignore */ chars)
    const solution: string[] | null = gridSolution(rows, cols)
    return solution ? solution.map((id) => characterById.get(id).name as string) : null
  }, { rows: last.a.rows, cols: last.a.cols })
  expect(names).not.toBeNull()

  const turnText = (p: Page) => p.getByText('À toi : choisis une case.')
  await expect.poll(async () => (await turnText(a).count()) + (await turnText(b).count())).toBe(1)
  const winner = (await turnText(a).count()) ? a : b
  const loser = winner === a ? b : a
  // Le gagnant remplit la première ligne ; son adversaire passe son tour entre chaque case.
  for (const cell of [0, 1, 2]) {
    await expect(turnText(winner)).toBeVisible({ timeout: 20_000 })
    await winner.getByRole('gridcell').nth(cell).click()
    await winner.getByLabel('Nom du personnage').fill(names![cell])
    await winner.getByLabel('Nom du personnage').press('Enter')
    if (cell < 2) {
      await expect(turnText(loser)).toBeVisible({ timeout: 20_000 })
      await loser.getByRole('button', { name: 'Passer mon tour' }).click()
    }
  }
  await expect(winner.getByText('Tu as gagné !')).toBeVisible({ timeout: 20_000 })
  await expect(loser.getByText(/gagne la partie !/)).toBeVisible()
  expect(await winner.locator('.cell.win').count()).toBe(3)

  // L'Elo bouge d'autant pour les deux (somme nulle) et le classement garde les nouveaux scores.
  const elo = async (p: Page) => {
    const text = await p.locator('.elo-change').innerText()
    const m = /Classement Elo : (\d+) \(([+−-])(\d+)\)/.exec(text)
    expect(m, text).not.toBeNull()
    return { rating: Number(m![1]), delta: (m![2] === '+' ? 1 : -1) * Number(m![3]) }
  }
  const w = await elo(winner)
  const l = await elo(loser)
  expect(w.delta).toBeGreaterThan(0)
  expect(l.delta).toBe(-w.delta)
  expect(w.rating + l.rating).toBe(2000) // 1016 + 984 avant la partie, la somme ne change pas
  for (const [p, rating] of [[winner, w.rating], [loser, l.rating]] as const) {
    await p.getByRole('button', { name: 'Quitter' }).click()
    await p.goto('/#/classements')
    await p.getByRole('button', { name: 'Elo' }).click()
    await expect(p.locator('.board-list li.me')).toContainText(String(rating))
  }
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
