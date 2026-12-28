import { expect, test } from 'vitest'
import { annuler, basculerChrono, corrigerChrono, fixerRang, nouveauProjet } from './compteurs'
import { joursActifs, jourFavori, periodes, reunir, series, totaliser, vitesse } from './journal'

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

test('reculer montre les périodes juste avant', () => {
  for (const unite of ['jour', 'semaine', 'mois'] as const) {
    const [recentes, avant] = [periodes(unite, a(28, 15)), periodes(unite, a(28, 15), 1)]
    expect(avant).toHaveLength(recentes.length)
    expect(avant.at(-1)!.fin).toEqual(recentes[0].debut)
  }
})

test('la vitesse ignore les jours sans chronomètre ou sans rang', () => {
  const chale = {
    '2026-12-01': { rangs: 20, temps: 2 * H },
    '2026-12-02': { rangs: 500, temps: 0 },
    '2026-12-03': { rangs: 0, temps: 9 * H },
  }
  expect(vitesse([chale])).toBe(10)
  expect(vitesse([chale, { '2026-12-01': { rangs: 40, temps: H } }])).toBe(20)
  expect(vitesse([{ '2026-12-01': { rangs: 3, temps: 5_000 } }])).toBeNull()
  expect(vitesse([chale], periodes('jour', a(28, 15)).at(-1))).toBeNull()
})

test('les séries comptent les jours d’affilée, et tiennent jusqu’à ce soir', () => {
  const x = { rangs: 1, temps: 0 }
  // Fin mars : le changement d'heure ne casse pas la série.
  const journal = { '2026-03-27': x, '2026-03-28': x, '2026-03-29': x, '2026-03-30': x, '2026-12-26': x, '2026-12-27': x }
  expect(series(journal, a(27, 15))).toEqual({ actuelle: 2, record: 4 })
  expect(series(journal, a(28, 15))).toEqual({ actuelle: 2, record: 4 })
  expect(series(journal, a(29, 15))).toEqual({ actuelle: 0, record: 4 })
  expect(series({}, a(1, 1))).toEqual({ actuelle: 0, record: 0 })
})

test('réunit les projets, trouve les jours actifs et le jour favori', () => {
  const total = reunir([
    { '2026-12-27': { rangs: 2, temps: H }, '2026-12-25': { rangs: 0, temps: 5_000 } },
    { '2026-12-27': { rangs: 3, temps: 0 }, '2026-12-24': { rangs: 0, temps: 2 * H } },
  ])
  expect(total['2026-12-27']).toEqual({ rangs: 5, temps: H })
  expect(joursActifs(total)).toEqual(['2026-12-24', '2026-12-27'])
  expect([jourFavori(total, 'rangs'), jourFavori(total, 'temps')]).toEqual([0, 4])
  expect(jourFavori({}, 'temps')).toBeNull()
})
