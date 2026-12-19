import { api } from "@/shared/lib/api/client"

import type { ReconciliationJob, TipoLibro } from "@/shared/types"

// ─────────────────────── Conciliaciones ───────────────────────
export async function listJobs(): Promise<ReconciliationJob[]> {
  const { data } = await api.get<ReconciliationJob[]>("/api/sire/jobs")
  return data
}

export interface CreateJobInput {
  periodo: string
  tipo_libro: TipoLibro
  archivo: File
  sin_sire: boolean
  reutilizar_propuesta: boolean
  // Solo ventas con boletas: incluir la hoja «Dashboard» en el reporte.
  incluir_dashboard: boolean
  cobertura_fechas: string[] | null
  mapeo_columnas?: MapeoConfig | null
  guardar_formato?: boolean
  // Guardar también la propuesta SUNAT para descargarla luego (opt-in).
  guardar_propuesta?: boolean
  // PLE de meses previos (opcional, solo ventas): duplicidad contra todos y
  // correlatividad contra el más reciente.
  archivos_mes_anterior?: File[]
}

export async function createJob(input: CreateJobInput): Promise<ReconciliationJob> {
  const form = new FormData()
  form.append("periodo", input.periodo)
  form.append("tipo_libro", input.tipo_libro)
  form.append("archivo", input.archivo)
  form.append("sin_sire", String(input.sin_sire))
  form.append("reutilizar_propuesta", String(input.reutilizar_propuesta))
  form.append("incluir_dashboard", String(input.incluir_dashboard))
  if (input.tipo_libro === "ventas" && input.cobertura_fechas !== null) {
    form.append("cobertura_fechas", JSON.stringify(input.cobertura_fechas))
  }
  if (input.mapeo_columnas) {
    form.append("mapeo_columnas", JSON.stringify(input.mapeo_columnas))
  }
  if (input.guardar_formato) form.append("guardar_formato", "true")
  if (input.guardar_propuesta) form.append("guardar_propuesta", "true")
  if (input.tipo_libro === "ventas" && input.archivos_mes_anterior) {
    for (const prev of input.archivos_mes_anterior) {
      form.append("archivos_mes_anterior", prev)
    }
  }
  // Content-Type undefined → el navegador fija multipart con su boundary.
  const { data } = await api.post<ReconciliationJob>("/api/sire/jobs", form, {
    headers: { "Content-Type": undefined },
  })
  return data
}

export async function crearPedidoPropuesta(
  periodo: string,
  tipoLibro: TipoLibro,
): Promise<ReconciliationJob> {
  const form = new FormData()
  form.append("periodo", periodo)
  form.append("tipo_libro", tipoLibro)
  const { data } = await api.post<ReconciliationJob>("/api/sire/jobs/propuesta", form, {
    headers: { "Content-Type": undefined },
  })
  return data
}

export async function getJob(jobId: number): Promise<ReconciliationJob> {
  const { data } = await api.get<ReconciliationJob>(`/api/sire/jobs/${jobId}`)
  return data
}

export async function resumeJob(jobId: number): Promise<ReconciliationJob> {
  const { data } = await api.post<ReconciliationJob>(`/api/sire/jobs/${jobId}/resume`)
  return data
}

export interface PropuestaDisponible {
  disponible: boolean
  generado_a: string | null
}

export async function propuestaDisponible(
  periodo: string,
  tipoLibro: TipoLibro,
): Promise<PropuestaDisponible> {
  const { data } = await api.get<PropuestaDisponible>("/api/sire/propuesta-disponible", {
    params: { periodo, tipo_libro: tipoLibro },
  })
  return data
}

// ─────────────────────── Credenciales SUNAT ───────────────────────
export interface CredentialsStatus {
  configured: boolean
  usuario_sol: string | null
  client_id: string | null
  updated_at: string | null
}

export interface CredentialsInput {
  usuario_sol: string
  clave_sol: string
  client_id: string
  client_secret: string
}

export async function getCredentials(): Promise<CredentialsStatus> {
  const { data } = await api.get<CredentialsStatus>("/api/sire/credentials")
  return data
}

export async function setCredentials(input: CredentialsInput): Promise<CredentialsStatus> {
  const { data } = await api.put<CredentialsStatus>("/api/sire/credentials", input)
  return data
}

// ─────────────────────── Credenciales de validez (Rpta SUNAT) ───────────────────────
export interface ValidezCredentialsStatus {
  configured: boolean
  client_id: string | null
  updated_at: string | null
}

export async function getValidezCredentials(): Promise<ValidezCredentialsStatus> {
  const { data } = await api.get<ValidezCredentialsStatus>("/api/sire/validez-credentials")
  return data
}

export async function setValidezCredentials(input: {
  client_id: string
  client_secret: string
}): Promise<ValidezCredentialsStatus> {
  const { data } = await api.put<ValidezCredentialsStatus>(
    "/api/sire/validez-credentials",
    input,
  )
  return data
}

// ─────────────────────── Formato de archivo ───────────────────────
export interface SavedMapping extends MapeoConfig {
  tipo_libro: TipoLibro
  updated_at: string | null
}

export async function getSavedMapping(tipoLibro: TipoLibro): Promise<SavedMapping | null> {
  const { data } = await api.get<SavedMapping | null>("/api/sire/file-mapping", {
    params: { tipo_libro: tipoLibro },
  })
  return data
}

export async function deleteSavedMapping(tipoLibro: TipoLibro): Promise<void> {
  await api.delete("/api/sire/file-mapping", { params: { tipo_libro: tipoLibro } })
}

export interface ColumnaArchivo {
  idx: number
  header: string | null
  muestras: string[]
}

export interface CampoRequerido {
  campo: string
  etiqueta: string
  obligatorio: boolean
}

export interface MapeoConfig {
  delimiter: string
  encoding: string
  has_header: boolean
  skip_rows: number
  serie_numero_combinado: boolean
  columnas: Record<string, number>
}

export type NivelMapeo = "ple" | "plataforma" | "guardado" | "sugerido" | "desconocido"

export interface ValidacionMapeo {
  ok: boolean
  aritmetica_pct: number | null
  faltantes: string[]
  avisos: string[]
}

export interface AnalisisArchivo {
  nivel: NivelMapeo
  formato: string | null
  config: MapeoConfig
  columnas_archivo: ColumnaArchivo[]
  campos: CampoRequerido[]
  validacion: ValidacionMapeo
  solo_lectura: boolean
  fechas_detectadas: string[]
}

export async function analizarArchivo(
  tipoLibro: TipoLibro,
  archivo: File,
  skipRows?: number,
): Promise<AnalisisArchivo> {
  const form = new FormData()
  form.append("tipo_libro", tipoLibro)
  form.append("archivo", archivo)
  if (skipRows !== undefined) form.append("skip_rows", String(skipRows))
  const { data } = await api.post<AnalisisArchivo>(
    "/api/sire/file-mapping/analizar",
    form,
    { headers: { "Content-Type": undefined } },
  )
  return data
}

export async function validarMapeo(
  tipoLibro: TipoLibro,
  config: MapeoConfig,
  archivo: File,
): Promise<ValidacionMapeo> {
  const form = new FormData()
  form.append("tipo_libro", tipoLibro)
  form.append("config", JSON.stringify(config))
  form.append("archivo", archivo)
  const { data } = await api.post<ValidacionMapeo>(
    "/api/sire/file-mapping/validar",
    form,
    { headers: { "Content-Type": undefined } },
  )
  return data
}

export async function guardarFormato(
  tipoLibro: TipoLibro,
  config: MapeoConfig,
  archivo: File,
): Promise<void> {
  const form = new FormData()
  form.append("tipo_libro", tipoLibro)
  form.append("config", JSON.stringify(config))
  form.append("archivo", archivo)
  await api.post("/api/sire/file-mapping/guardar", form, {
    headers: { "Content-Type": undefined },
  })
}

// ─────────────────────── Descargas ───────────────────────
// Respaldo: baja por el backend buffereando en el navegador (archivos chicos o
// almacenamiento local de desarrollo sin URL firmada).
async function descargar(url: string, fallback: string): Promise<void> {
  const resp = await api.get(url, { responseType: "blob" })
  const disposition = resp.headers["content-disposition"] as string | undefined
  const match = disposition?.match(/filename="?([^"]+)"?/)
  const nombre = match ? match[1] : fallback
  const objectUrl = URL.createObjectURL(resp.data as Blob)
  const enlace = document.createElement("a")
  enlace.href = objectUrl
  enlace.download = nombre
  enlace.click()
  URL.revokeObjectURL(objectUrl)
}

// Dispara la descarga directa del navegador desde una URL (R2 fuerza la descarga
// con Content-Disposition); no carga el archivo en memoria.
function abrirDescargaDirecta(url: string): void {
  const enlace = document.createElement("a")
  enlace.href = url
  enlace.rel = "noopener"
  document.body.appendChild(enlace)
  enlace.click()
  enlace.remove()
}

// Pide la URL firmada y baja directo de R2; si el backend no la soporta (local),
// cae al streaming por el servidor.
async function descargarArchivoGuardado(
  urlFirmadaEndpoint: string,
  streamingEndpoint: string,
  fallbackNombre: string,
): Promise<void> {
  const { data } = await api.get<{ url: string | null }>(urlFirmadaEndpoint)
  if (data.url) {
    abrirDescargaDirecta(data.url)
    return
  }
  await descargar(streamingEndpoint, fallbackNombre)
}

export function descargarReporte(jobId: number): Promise<void> {
  return descargarArchivoGuardado(
    `/api/sire/jobs/${jobId}/report/url`,
    `/api/sire/jobs/${jobId}/report`,
    `reporte-${jobId}.xlsx`,
  )
}

export function descargarCsv(jobId: number, escenario: "a" | "b" | "c" | "d"): Promise<void> {
  return descargarArchivoGuardado(
    `/api/sire/jobs/${jobId}/report/csv/${escenario}/url`,
    `/api/sire/jobs/${jobId}/report/csv/${escenario}`,
    `escenario-${escenario}-${jobId}.csv`,
  )
}

export function descargarPropuesta(
  jobId: number,
  formato: "txt" | "xlsx" | "partes",
): Promise<void> {
  // El Excel único (xlsx) se genera al vuelo y es pequeño → va por blob.
  if (formato === "xlsx") {
    return descargar(`/api/sire/jobs/${jobId}/propuesta?formato=xlsx`, `propuesta-sunat-${jobId}.xlsx`)
  }
  // TXT y ZIP de partes son archivos guardados y pueden ser enormes (GB) → directo de R2.
  const ext = formato === "partes" ? "zip" : "txt"
  return descargarArchivoGuardado(
    `/api/sire/jobs/${jobId}/propuesta/url?formato=${formato}`,
    `/api/sire/jobs/${jobId}/propuesta?formato=${formato}`,
    `propuesta-sunat-${jobId}.${ext}`,
  )
}
