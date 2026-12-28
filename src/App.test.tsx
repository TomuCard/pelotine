import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { App } from './App'
import { nouveauProjet } from './compteurs'
import { cleJour, decaler } from './journal'
import { enregistrer, lireEtat, modifier } from './stockage'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  localStorage.removeItem('pelotine.bienvenue')
  window.location.hash = ''
})

test("l'aide propose un bouton quand le navigateur sait installer l'app", async () => {
  window.location.hash = '#/aide'
  render(<App />)
  expect(await screen.findByText('Sur iPhone, avec Safari')).toBeTruthy()
  expect(screen.queryByRole('button')).toBeNull()

  const prompt = vi.fn().mockResolvedValue(undefined)
  act(() => void window.dispatchEvent(Object.assign(new Event('beforeinstallprompt'), { prompt })))
  fireEvent.click(screen.getByRole('button', { name: "Installer l'app" }))
  expect(prompt).toHaveBeenCalledTimes(1)
})

const surTelephone = () =>
  vi
    .spyOn(navigator, 'userAgent', 'get')
    .mockReturnValue('Mozilla/5.0 (Android 16; Mobile; rv:146.0) Gecko/146.0 Firefox/146.0')

test('un nouveau visiteur sur téléphone est guidé, et peut tout passer', async () => {
  surTelephone()
  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: 'Continuer sans installer' }))
  await screen.findByRole('button', { name: 'Se connecter avec Google' })
  fireEvent.click(screen.getByRole('button', { name: 'Plus tard' }))
  await screen.findByRole('link', { name: 'Nouveau projet' })

  cleanup()
  render(<App />)
  await screen.findByRole('link', { name: 'Nouveau projet' })
})

test('sur téléphone, un projet existant passe avant le guide', async () => {
  surTelephone()
  await enregistrer(nouveauProjet({ nom: 'Snood', fil: '', outil: '', notes: '' }))
  render(<App />)
  await screen.findByText('Snood')
  expect(screen.queryByText('Continuer sans installer')).toBeNull()
})

test('des appuis rapides comptent tous, puis s’annulent un par un', async () => {
  const projet = nouveauProjet({ nom: 'Châle', fil: '', outil: '', notes: '' })
  await enregistrer(projet)
  window.location.hash = `#/projet/${projet.id}`
  render(<App />)
  const plus = await screen.findByRole('button', { name: 'Rang suivant' })
  for (let i = 0; i < 20; i++) fireEvent.click(plus)
  await screen.findByRole('button', { name: 'Rang 20, corriger' })

  fireEvent.click(screen.getByRole('button', { name: 'Annuler la dernière action' }))
  await screen.findByRole('button', { name: 'Rang 19, corriger' })
})

test('un rappel s’affiche au bon rang', async () => {
  const projet = nouveauProjet({ nom: 'Gilet', fil: '', outil: '', notes: '' })
  await enregistrer({
    ...projet,
    rappels: [{ id: 'r', texte: 'Changer de couleur', rang: 2, intervalle: null, fin: null }],
  })
  window.location.hash = `#/projet/${projet.id}`
  render(<App />)
  const plus = await screen.findByRole('button', { name: 'Rang suivant' })
  fireEvent.click(plus)
  await screen.findByText('Au prochain rang : Changer de couleur')
  fireEvent.click(plus)
  await screen.findByText('Changer de couleur', { selector: '.rappel' })
})

test('deux parties comptent chacune leurs rangs et leurs pièces', async () => {
  const projet = nouveauProjet({ nom: 'Plaid', fil: '', outil: '', notes: '' })
  await enregistrer(projet)
  window.location.hash = `#/projet/${projet.id}`
  render(<App />)
  const ajouter = async (nom: string) => {
    fireEvent.click(await screen.findByRole('button', { name: 'Ajouter une partie' }))
    fireEvent.change(screen.getByLabelText('Nom'), { target: { value: nom } })
    fireEvent.change(screen.getByLabelText(/^Pièces/), { target: { value: '3' } })
    fireEvent.change(screen.getByLabelText(/^Rangs par pièce/), { target: { value: '2' } })
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter la partie' }))
    await screen.findByRole('button', { name: `${nom}, pièce 1 sur 3, régler` })
  }
  await ajouter('Beige')
  await ajouter('Bleu')
  fireEvent.click(screen.getByRole('button', { name: 'Beige, pièce 1 sur 3' }))
  await screen.findByRole('button', { name: 'Beige, pièce 1 sur 3, régler' })

  const plus = screen.getByRole('button', { name: 'Rang suivant' }) as HTMLButtonElement
  fireEvent.click(plus)
  fireEvent.click(plus)
  await screen.findByText('Pièce 1 sur 3 terminée')
  fireEvent.click(plus)
  await screen.findByRole('button', { name: 'Beige, pièce 2 sur 3, régler' })
  for (let i = 0; i < 5; i++) fireEvent.click(plus)
  fireEvent.click(await screen.findByRole('button', { name: 'Continuer avec Bleu' }))
  await screen.findByRole('button', { name: 'Rang 0, corriger' })
  await screen.findByRole('button', { name: 'Beige, pièce 3 sur 3, terminée' })
})

test('un échec d’enregistrement est signalé', async () => {
  render(<App />)
  await act(async () => {
    expect(await modifier('inconnu', (p) => p)).toBe(false)
  })
  expect(screen.getByRole('alert').textContent).toContain("n'a pas pu être enregistré")
})

test('un projet se crée en choisissant crochet ou aiguilles', async () => {
  window.location.hash = '#/nouveau'
  render(<App />)
  fireEvent.change(await screen.findByLabelText('Nom'), { target: { value: 'Bonnet' } })
  fireEvent.click(screen.getByRole('radio', { name: 'Aiguilles' }))
  fireEvent.change(screen.getByLabelText(/^Taille/), { target: { value: '4 mm' } })
  fireEvent.click(screen.getByRole('button', { name: 'Créer le projet' }))
  await screen.findByText('Aiguilles 4 mm', { selector: 'dd' })
})

test('les pelotes et leur prix donnent le coût du projet', async () => {
  const projet = nouveauProjet({ nom: 'Pull', fil: 'Mérinos', outil: '', notes: '' })
  await enregistrer(projet)
  window.location.hash = `#/projet/${projet.id}`
  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: 'Ajouter des pelotes' }))
  expect((screen.getByLabelText('Fil') as HTMLInputElement).value).toBe('Mérinos')
  fireEvent.change(screen.getByLabelText('Pelotes utilisées'), { target: { value: '2,5' } })
  fireEvent.change(screen.getByLabelText(/^Prix/), { target: { value: '4,90' } })
  fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
  const total = await screen.findByText('Coût du projet')
  const ligne = total.closest('p')!
  expect(document.body.textContent).not.toMatch(/12,25|4,90/)
  fireEvent.click(screen.getByRole('button', { name: 'Montant masqué, afficher' }))
  expect(ligne.textContent).toMatch(/2,5 pelotes12,25\s€/)
  fireEvent.click(screen.getByRole('button', { name: /masquer$/ }))
  expect(ligne.textContent).not.toContain('12,25')
})

test('un fil du stock passe dans un projet, et le stock diminue', async () => {
  const projet = nouveauProjet({ nom: 'Snood', fil: '', outil: '', notes: '' })
  await enregistrer(projet)
  window.location.hash = '#/outils/stock'
  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: 'Ajouter un fil' }))
  fireEvent.change(screen.getByLabelText('Nom'), { target: { value: 'Alpaga gris' } })
  fireEvent.change(screen.getByLabelText('Pelotes en stock'), { target: { value: '5' } })
  fireEvent.change(screen.getByLabelText(/^Prix/), { target: { value: '6,50' } })
  fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
  await screen.findByText('5 pelotes · 6,50 € la pelote', { normalizer: (t) => t.replace(/\s/g, ' ') })

  act(() => {
    window.location.hash = `#/projet/${projet.id}`
  })
  fireEvent.click(await screen.findByRole('button', { name: 'Ajouter des pelotes' }))
  const choix = screen.getByLabelText('Prendre dans le stock') as HTMLSelectElement
  fireEvent.change(choix, { target: { value: choix.options[1].value } })
  expect((screen.getByLabelText('Fil') as HTMLInputElement).value).toBe('Alpaga gris')
  fireEvent.change(screen.getByLabelText('Pelotes utilisées'), { target: { value: '1,5' } })
  fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
  await screen.findByText('Coût du projet')
  await vi.waitFor(() => expect(lireEtat().stock[0].quantite).toBe(3.5))
  expect(lireEtat().projets!.find((p) => p.id === projet.id)!.laines[0]).toMatchObject({
    pelotes: 1.5,
    prix: 650,
  })
})

test('les statistiques comptent par période et par projet', async () => {
  const jour = (n: number) => cleJour(decaler(new Date(), n))
  const projet = nouveauProjet({ nom: 'Gilet', fil: '', outil: '', notes: '' })
  await enregistrer({
    ...projet,
    rang: 90,
    laines: [{ id: 'l', nom: 'Coton', pelotes: 2, prix: 350 }],
    journal: { [jour(0)]: { rangs: 12, temps: 3_600_000 }, [jour(-9)]: { rangs: 7, temps: 0 } },
  })
  window.location.hash = '#/statistiques'
  render(<App />)
  const texte = async (nom: string) =>
    (await screen.findAllByText(nom, { selector: 'dt' }))[0].parentElement!.textContent!.replace(/\s/g, ' ')
  expect(await texte('Vitesse')).toBe('Vitesse12 rangs/h')
  expect(await texte("Jours d'ouvrage")).toBe("Jours d'ouvrage1 sur 7avant : 1")
  const fiche = screen.getAllByRole('link', { name: 'Gilet' }).map((l) => l.closest('li')).find(Boolean)!
  expect(fiche.textContent).not.toContain('7,00')
  fireEvent.click(within(fiche).getByRole('button', { name: 'Montant masqué, afficher' }))
  expect(fiche.textContent!.replace(/\s/g, ' ')).toBe('Gilet0 min · 90 rangs · 12 rangs/h · 2 pelotes · 7,00 €')

  fireEvent.click(screen.getByRole('button', { name: 'Période précédente' }))
  expect(await texte('Rangs')).toBe('Rangs7')
  expect((screen.getByRole('button', { name: 'Période précédente' }) as HTMLButtonElement).disabled).toBe(true)
})

test('le thème sombre s’active et se retient', async () => {
  render(<App />)
  const bouton = await screen.findByRole('button', { name: 'Thème sombre' })
  fireEvent.click(bouton)
  expect(document.documentElement.dataset.theme).toBe('sombre')
  expect(localStorage.getItem('pelotine.theme')).toBe('sombre')
  fireEvent.click(bouton)
  expect(document.documentElement.dataset.theme).toBeUndefined()
})
