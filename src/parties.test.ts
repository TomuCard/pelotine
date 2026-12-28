import { expect, test } from 'vitest'
import { annuler, dupliquer, fixerRang, nouveauProjet, type CompteurLie, type Projet } from './compteurs'
import { cleJour } from './journal'
import {
  ajouterPartie,
  commencerPiece,
  corriger,
  deduireParties,
  deplacerPartie,
  ouverte,
  ouvrir,
  partieFinie,
  rangSuivant,
  reglerPartie,
  resumer,
  retirerPartie,
  totalRangs,
  transformer,
} from './parties'

const vide = () => nouveauProjet({ nom: 'Plaid', fil: '', outil: '', notes: '' })
const T = new Date(2026, 11, 28, 12).getTime()
const avancer = (p: Projet, n: number) => {
  for (let i = 0; i < n; i++) p = rangSuivant(p, T)
  return p
}
const noms = (p: Projet) => p.parties.map((x) => x.nom)
const plaid = () => {
  const p = reglerPartie(vide(), { nom: 'Beige', pieces: 3, rangsParPiece: 20 })
  return ouvrir(ajouterPartie(p, { nom: 'Bleu', pieces: 2, rangsParPiece: 10 }, 'bleu'), p.parties[0].id)
}

test('chaque partie garde son rang, ses compteurs et son historique', () => {
  let p = avancer(plaid(), 17)
  const beige = ouverte(p).id
  p = avancer(ouvrir(p, 'bleu'), 4)
  expect(resumer(p)).toBe('Bleu · Pièce 1 sur 2 · Rang 4')
  p = annuler(p, T)
  p = ouvrir(p, beige)
  expect(p.rang).toBe(17)
  expect(annuler(p, T).rang).toBe(16)
  expect(ouvrir(p, 'bleu').rang).toBe(3)
  expect(totalRangs(p)).toBe(20)
  expect(p.parties.filter((x) => x.suivi === null)).toHaveLength(1)
})

test('une pièce finie laisse la place à la suivante, et annuler y revient', () => {
  let p = avancer(plaid(), 20)
  expect([ouverte(p).piece, p.rang]).toEqual([1, 20])
  p = avancer(p, 1)
  expect([ouverte(p).piece, p.rang, totalRangs(p)]).toEqual([2, 1, 21])
  expect(p.journal[cleJour(T)].rangs).toBe(21)
  p = annuler(p, T)
  expect([ouverte(p).piece, p.rang, totalRangs(p)]).toEqual([1, 20, 20])
  expect(p.journal[cleJour(T)].rangs).toBe(20)
})

test('la dernière pièce ne se dépasse pas', () => {
  const p = avancer(plaid(), 60)
  expect(partieFinie(p)).toBe(true)
  expect(rangSuivant(p)).toBe(p)
  expect(partieFinie(p, p.parties[1])).toBe(false)
})

test('une pièce se commence ou se corrige à la main', () => {
  let p = commencerPiece(avancer(plaid(), 7), T)
  expect([ouverte(p).piece, p.rang, totalRangs(p)]).toEqual([2, 0, 7])
  p = corriger(p, 5, 3, T)
  expect([ouverte(p).piece, p.rang, totalRangs(p)]).toEqual([3, 5, 45])
  expect(annuler(p, T)).toMatchObject({ rang: 0 })
  expect(ouverte(annuler(p, T)).piece).toBe(2)
  expect(p.journal[cleJour(T)].rangs).toBe(7)
})

test('les parties se déplacent, se retirent et se dupliquent', () => {
  let p = avancer(plaid(), 25)
  expect(noms(deplacerPartie(p, 1))).toEqual(['Bleu', 'Beige'])
  expect(deplacerPartie(p, -1)).toBe(p)
  expect(dupliquer(p)).toMatchObject({ rang: 0, parties: [{ piece: 1, faits: 0, suivi: null }, { piece: 1 }] })
  p = retirerPartie(p)
  expect([noms(p), p.rang, ouverte(p).nom]).toEqual([['Bleu'], 0, 'Bleu'])
  expect(retirerPartie(p)).toBe(p)
})

test('un projet sans parties compte comme avant', () => {
  const p = avancer(vide(), 30)
  expect([p.rang, totalRangs(p), resumer(p), p.parties]).toEqual([30, 30, 'Rang 30', []])
})

test('des compteurs mis bout à bout deviennent des parties', () => {
  const lie = (nom: string, debut: number, plus: Partial<CompteurLie> = {}): CompteurLie => ({
    id: nom, nom, type: 'lie', debut, fin: null, repetition: 20, ...plus,
  })
  const avec = (rang: number, ...lies: CompteurLie[]) => {
    const p = fixerRang(vide(), rang, T)
    return { ...p, compteurs: [...p.compteurs, ...lies] }
  }
  let p = transformer(avec(117, lie('Beige', 1), lie('Bleu', 501)))
  expect(resumer(p)).toBe('Beige · Pièce 6 sur 25 · Rang 17')
  expect(totalRangs(p)).toBe(117)
  expect(p.compteurs.map((c) => c.nom)).toEqual(['Mailles'])
  p = ouvrir(p, 'Bleu')
  expect(resumer(p)).toBe('Bleu · Pièce 1 sur 25 · Rang 0')
  expect(resumer(transformer(avec(521, lie('Beige', 1), lie('Bleu', 501))))).toBe('Bleu · Pièce 2 sur 25 · Rang 1')

  // Une torsade et des augmentations avancent ensemble : ce ne sont pas des parties.
  expect(deduireParties(avec(5, lie('Torsade', 1), lie('Augmentations', 1)))).toBeNull()
  expect(deduireParties(avec(5, lie('Torsade', 1, { fin: 40 }), lie('Col', 30)))).toBeNull()
  expect(deduireParties(avec(5, lie('Beige', 1)))).toBeNull()
  expect(deduireParties(avec(5, lie('Beige', 1), lie('Col', 41, { repetition: null })))).toBeNull()
})
