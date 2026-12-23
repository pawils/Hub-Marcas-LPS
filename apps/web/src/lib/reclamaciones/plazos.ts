/**
 * Plazo legal del Libro de Reclamaciones (Perú): 15 días hábiles improrrogables
 * contados desde el día siguiente a la presentación (Ley N.° 31435,
 * D.S. N.° 101-2022-PCM). Fechas calendario "YYYY-MM-DD" en hora de Lima.
 *
 * Se calcula aquí porque el legacy serializa mal la columna DATE
 * (`String(Date).slice(0, 10)` → "Fri Jan 15") y siempre reporta 0 días.
 */

const FERIADOS_FIJOS = new Set([
  '01-01', '05-01', '06-07', '06-29', '07-23', '07-28', '07-29',
  '08-06', '08-30', '10-08', '11-01', '12-08', '12-09', '12-25',
])

/** Domingo de Pascua (algoritmo de Meeus/Jones/Butcher), "YYYY-MM-DD". */
export function domingoPascua(year: number): string {
  const a = year % 19
  const b = Math.floor(year / 100)
  const c = year % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const month = Math.floor((h + l - 7 * m + 114) / 31)
  const day = ((h + l - 7 * m + 114) % 31) + 1
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

const utc = (ymd: string) => new Date(`${ymd}T00:00:00Z`)
const ymdOf = (d: Date) => d.toISOString().slice(0, 10)
function mover(ymd: string, dias: number): string {
  const d = utc(ymd)
  d.setUTCDate(d.getUTCDate() + dias)
  return ymdOf(d)
}

const santos = new Map<number, Set<string>>()
function semanaSanta(year: number): Set<string> {
  let s = santos.get(year)
  if (!s) {
    const pascua = domingoPascua(year)
    s = new Set([mover(pascua, -3), mover(pascua, -2)]) // Jueves y Viernes Santo
    santos.set(year, s)
  }
  return s
}

export function esDiaHabil(ymd: string): boolean {
  const dow = utc(ymd).getUTCDay()
  if (dow === 0 || dow === 6) return false
  if (FERIADOS_FIJOS.has(ymd.slice(5))) return false
  return !semanaSanta(Number(ymd.slice(0, 4))).has(ymd)
}

/** Fecha límite: el 15.º día hábil posterior a la presentación. */
export function fechaLimite(presentacionYmd: string, dias = 15): string {
  let cursor = presentacionYmd
  let contados = 0
  while (contados < dias) {
    cursor = mover(cursor, 1)
    if (esDiaHabil(cursor)) contados++
  }
  return cursor
}

/**
 * Días hábiles entre hoy y el límite: positivo = quedan; 0 = vence hoy;
 * negativo = días hábiles de atraso.
 */
export function diasHabilesRestantes(limiteYmd: string, hoyYmd: string): number {
  if (limiteYmd === hoyYmd) return 0
  const [desde, hasta, signo] = limiteYmd > hoyYmd ? [hoyYmd, limiteYmd, 1] : [limiteYmd, hoyYmd, -1]
  let n = 0
  for (let c = mover(desde, 1); c <= hasta; c = mover(c, 1)) if (esDiaHabil(c)) n++
  return n * signo
}

const MESES_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/**
 * Interpreta la fecha límite que devuelve el legacy: "YYYY-MM-DD" o el formato
 * roto "Fri Jan 15" (sin año: se infiere a partir de la presentación).
 */
export function parseFechaLegacy(valor: string | null, presentacionYmd: string): string | null {
  if (!valor) return null
  const iso = /^(\d{4}-\d{2}-\d{2})/.exec(valor)
  if (iso) return iso[1]
  const m = /^[A-Z][a-z]{2} ([A-Z][a-z]{2}) (\d{2})$/.exec(valor.trim())
  if (!m) return null
  const mes = MESES_EN.indexOf(m[1])
  if (mes < 0) return null
  let year = Number(presentacionYmd.slice(0, 4))
  let ymd = `${year}-${String(mes + 1).padStart(2, '0')}-${m[2]}`
  if (ymd < presentacionYmd) ymd = `${++year}-${ymd.slice(5)}`
  return ymd
}
