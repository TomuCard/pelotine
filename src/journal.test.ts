import { expect, test } from 'vitest'
import { annuler, basculerChrono, corrigerChrono, fixerRang, nouveauProjet } from './compteurs'
import { periodes, totaliser } from './journal'

const H = 3_600_000
const a = (jour: number, heure: number) => new Date(2026, 11, jour, heure).getTime()
const vide = nouveauProjet({ nom: 'N', fil: '', outil: '', notes: '' })

test('compte les rangs faits, pas les corrections', () => {
  let p = fixerRang(vide, 50, a(1, 10))
  p = fixerRang(p, 51, a(1, 10))
  p = fixerRang(p, 52, a(2, 10))
  expect([p.journal['2026-12-01'].rangs, p.journal['2026-12-02'].rangs]).toEqual([1, 1])
  p = annuler(p, a(2, 11))
  expect(p.journal['2026-12-02'].rangs).toBe(0)
})

test('une séance qui passe minuit est répartie sur les deux jours', () => {
  const p = basculerChrono(basculerChrono(vide, a(1, 22)), a(2, 1))
  expect([p.journal['2026-12-01'].temps, p.journal['2026-12-02'].temps]).toEqual([2 * H, H])
  expect(p.chrono.cumul).toBe(3 * H)
})

test('corriger un chronomètre oublié enlève le temps en trop', () => {
  const p = corrigerChrono(basculerChrono(vide, a(1, 22)), H, a(2, 8))
  expect([p.journal['2026-12-01'].temps, p.journal['2026-12-02'].temps]).toEqual([H, 0])
  expect(corrigerChrono(vide, 5 * H, a(1, 1)).journal).toEqual({})
})

test('les périodes se suivent et les semaines commencent le lundi', () => {
  for (const unite of ['jour', 'semaine', 'mois'] as const) {
    const liste = periodes(unite, a(28, 15))
    liste.slice(1).forEach((p, i) => expect(p.debut).toEqual(liste[i].fin))
    expect(liste.at(-1)!.debut.getTime()).toBeLessThanOrEqual(a(28, 15))
    expect(liste.at(-1)!.fin.getTime()).toBeGreaterThan(a(28, 15))
  }
  expect(periodes('semaine', a(27, 15)).at(-1)!.debut).toEqual(new Date(2026, 11, 21))
  const journal = { '2026-12-20': { rangs: 1, temps: 0 }, '2026-12-21': { rangs: 2, temps: 0 }, '2026-12-27': { rangs: 4, temps: 9 } }
  expect(totaliser(journal, periodes('semaine', a(27, 15)).at(-1)!)).toEqual({ rangs: 6, temps: 9 })
})
