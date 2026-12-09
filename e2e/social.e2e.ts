import { expect, test, type Page } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

// Signalements, rareté de la grille, amis et partie rapide, à travers le serveur local.

async function signUp(page: Page, name: string) {
  await page.goto('/#/profil')
  await page.getByLabel('Pseudo du compte').fill(name)
  await page.getByLabel(/Mot de passe/).fill('mot-de-passe-e2e')
  await page.getByRole('button', { name: 'Créer mon compte' }).click()
  await expect(page.getByText('Connecté en tant que')).toBeVisible()
}

async function answer(page: Page, cell: number, name: string) {
  await page.getByRole('gridcell').nth(cell).click()
  await page.getByPlaceholder('Nom du personnage…').fill(name)
  // Nom exact (sans l'alias affiché à côté) : « King » ne doit pas choisir un autre personnage.
  await page.locator('.picker li button').filter({ has: page.locator('.result-text', { hasText: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}( · |$)`) }) }).first().click()
}

test('grille du jour : signalement, rareté, amis et classement des amis', async ({ browser }) => {
  test.setTimeout(120_000)
  const tag = Math.random().toString(36).slice(2, 7)
  const a = await (await browser.newContext()).newPage()
  const b = await (await browser.newContext()).newPage()
  await signUp(a, `Alpha ${tag}`)
  await signUp(b, `Beta ${tag}`)

  // Une réponse fausse, puis « Signaler une erreur ».
  const { wrong, answers } = JSON.parse(execFileSync('npx', ['tsx', 'scripts/e2e/grille-answers.ts'], { encoding: 'utf8' })) as { wrong: string; answers: string[] }
  await a.goto('/#/jouer/grille/jour')
  await answer(a, 0, wrong)
  await expect(a.locator('.last.wrong')).toBeVisible()
  await a.getByRole('button', { name: 'Signaler une erreur' }).click()
  await a.getByLabel('Précision (facultatif)').fill('Test automatique')
  await a.getByRole('button', { name: 'Envoyer' }).click()
  await expect(a.getByText('Merci ! Ton signalement est noté')).toBeVisible()

  // Grille complétée avec des réponses valides (personnages tous différents).
  for (let i = 0; i < 9; i++) await answer(a, i, answers[i])
  await expect(a.getByRole('heading', { name: 'Rareté de tes réponses' })).toBeVisible()
  await expect(a.locator('.rarity-score')).toContainText('joueur')

  // Amis : Alpha invite Beta, Beta accepte.
  await a.goto('/#/profil')
  await a.getByLabel('Pseudo d’un ami').fill(`beta ${tag}`)
  await a.getByRole('button', { name: 'Ajouter' }).click()
  await expect(a.getByText('En attente')).toBeVisible()
  await b.reload()
  await expect(b.getByText('Demandes reçues')).toBeVisible()
  await b.getByRole('button', { name: 'Accepter' }).click()
  await expect(b.getByText('Tes amis (1)')).toBeVisible()

  // Classement « Amis » de Beta : le score de grille d'Alpha y figure.
  await b.goto('/#/classements')
  await b.getByRole('button', { name: 'Amis' }).click()
  await expect(b.locator('.board-list')).toContainText(`Alpha ${tag}`)

  // Page d'administration : le signalement apparaît (jeton local de wrangler dev).
  const token = readFileSync('server/.dev.vars', 'utf8').match(/ADMIN_TOKEN=(\S+)/)?.[1]
  test.skip(!token, 'Pas de jeton administrateur local (server/.dev.vars)')
  await a.goto('/#/signalements')
  await a.getByLabel('Jeton administrateur').fill(token!)
  await a.getByRole('button', { name: 'Ouvrir' }).click()
  await expect(a.locator('.reports-list')).toContainText(wrong)
  await expect(a.locator('.reports-list')).toContainText('Test automatique')
})

test('partie rapide : deux joueurs qui cherchent sont réunis, sans chat', async ({ browser }) => {
  const one = await (await browser.newContext()).newPage()
  const two = await (await browser.newContext()).newPage()
  for (const [p, n] of [[one, 'Rapide1'], [two, 'Rapide2']] as const) {
    await p.goto('/#/multi')
    await p.getByLabel('Ton pseudo').fill(n)
  }
  await one.getByRole('button', { name: 'Trouver un adversaire' }).click()
  await expect(one.getByText(/Recherche d’un adversaire/)).toBeVisible()
  await two.getByRole('button', { name: 'Trouver un adversaire' }).click()
  await expect(one.getByText('Adversaire trouvé : Rapide2 !')).toBeVisible({ timeout: 15_000 })
  await expect(two.getByText('Adversaire trouvé : Rapide1 !')).toBeVisible()
  await expect(one.getByLabel('Message')).toHaveCount(0)
  await one.getByRole('button', { name: 'Lancer le morpion' }).click()
  await expect(two.getByRole('grid')).toBeVisible()
})
