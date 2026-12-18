import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Inbox,
  Plus,
  RotateCcw,
  Search,
} from "lucide-react"
import { useState } from "react"
import { Link } from "react-router-dom"
import { toast } from "sonner"

import {
  descargarCsv,
  descargarPropuesta,
  descargarReporte,
  listJobs,
  resumeJob,
} from "@/features/sire/api"
import { JobQuickView } from "@/features/sire/JobQuickView"
import { StatusBadge } from "@/features/sire/StatusBadge"
import { apiError } from "@/shared/lib/api/error"
import { formatFecha, formatPeriodo } from "@/shared/lib/format"
import { cn } from "@/shared/lib/utils"
import { useActiveCompany } from "@/shared/stores/activeCompany"
import { AsyncBoundary } from "@/shared/ui/async-boundary"
import { Badge } from "@/shared/ui/badge"
import { Button, buttonVariants } from "@/shared/ui/button"
import { Card, CardContent } from "@/shared/ui/card"
import { DataTable } from "@/shared/ui/data-table"
import { EmptyState } from "@/shared/ui/empty-state"
import { Input } from "@/shared/ui/input"
import { Select } from "@/shared/ui/select"

import type { JobStatus, ReconciliationJob } from "@/shared/types"
import type { ColumnDef } from "@tanstack/react-table"

const FILTRO_ESTADO: { value: JobStatus | "todos"; label: string }[] = [
  { value: "todos", label: "Todos los estados" },
  { value: "en_cola", label: "En cola" },
  { value: "procesando", label: "Procesando" },
  { value: "completado", label: "Completado" },
  { value: "error", label: "Error" },
]

export function JobsPage() {
  const companyId = useActiveCompany((s) => s.companyId)
  const queryClient = useQueryClient()
  const [estado, setEstado] = useState<JobStatus | "todos">("todos")
  const [busqueda, setBusqueda] = useState("")
  const [abierto, setAbierto] = useState<ReconciliationJob | null>(null)
  const [vista, setVista] = useState<"conciliaciones" | "propuestas">("conciliaciones")

  const jobs = useQuery({
    queryKey: ["sire", "jobs", companyId],
    queryFn: listJobs,
    enabled: companyId != null,
    refetchInterval: (query) =>
      query.state.data?.some((j) => j.status === "en_cola" || j.status === "procesando") ? 5000 : false,
  })

  const resume = useMutation({
    mutationFn: resumeJob,
    onSuccess: () => {
      toast.success("Conciliación reencolada")
      queryClient.invalidateQueries({ queryKey: ["sire", "jobs"] })
    },
    onError: (err) => toast.error(apiError(err, "No se pudo reanudar")),
  })

  const bajarReporte = useMutation({
    mutationFn: descargarReporte,
    onError: (err) => toast.error(apiError(err, "No se pudo descargar")),
  })

  function bajarPropuesta(id: number, formato: "txt" | "xlsx" | "partes") {
    descargarPropuesta(id, formato).catch((e) => toast.error(apiError(e, "No se pudo descargar")))
  }

  const columnas: ColumnDef<ReconciliationJob>[] = [
    { header: "#", cell: ({ row }) => <span className="font-mono text-xs">#{row.original.id}</span> },
    { header: "Periodo", cell: ({ row }) => <span className="font-medium tabular-nums">{formatPeriodo(row.original.periodo)}</span> },
    { header: "Libro", cell: ({ row }) => <span className="capitalize">{row.original.tipo_libro}</span> },
    { header: "Archivo", cell: ({ row }) => <span className="block max-w-[180px] truncate text-xs text-muted-foreground">{row.original.empresa_filename ?? "—"}</span> },
    { header: "Estado", cell: ({ row }) => <StatusBadge status={row.original.status} /> },
    { header: "Creado", cell: ({ row }) => <span className="text-muted-foreground">{formatFecha(row.original.created_at)}</span> },
    {
      header: "",
      id: "acciones",
      cell: ({ row }) => (
        <div className="flex justify-end gap-1">
          <Button size="icon" variant="ghost" aria-label="Ver detalle" onClick={() => setAbierto(row.original)}>
            <Eye className="size-4" />
          </Button>
          {row.original.has_report ? (
            <Button size="icon" variant="ghost" aria-label="Descargar reporte" onClick={() => bajarReporte.mutate(row.original.id)}>
              <Download className="size-4" />
            </Button>
          ) : null}
          {row.original.status === "error" ? (
            <Button size="icon" variant="ghost" aria-label="Reanudar" onClick={() => resume.mutate(row.original.id)}>
              <RotateCcw className="size-4" />
            </Button>
          ) : null}
        </div>
      ),
    },
  ]

  const columnasPropuestas: ColumnDef<ReconciliationJob>[] = [
    { header: "#", cell: ({ row }) => <span className="font-mono text-xs">#{row.original.id}</span> },
    { header: "Periodo", cell: ({ row }) => <span className="font-medium tabular-nums">{formatPeriodo(row.original.periodo)}</span> },
    { header: "Libro", cell: ({ row }) => <span className="capitalize">{row.original.tipo_libro}</span> },
    { header: "Estado", cell: ({ row }) => <StatusBadge status={row.original.status} /> },
    { header: "Creado", cell: ({ row }) => <span className="text-muted-foreground">{formatFecha(row.original.created_at)}</span> },
    {
      header: "",
      id: "acciones",
      cell: ({ row }) => {
        const job = row.original
        return (
          <div className="flex justify-end gap-1">
            <Button size="icon" variant="ghost" aria-label="Ver detalle" onClick={() => setAbierto(job)}>
              <Eye className="size-4" />
            </Button>
            {job.has_propuesta ? (
              <>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label="Descargar TXT"
                  title="Descargar TXT"
                  onClick={() => bajarPropuesta(job.id, "txt")}
                >
                  <FileText className="size-4" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={job.has_propuesta_partes ? "Descargar Excel (en partes, ZIP)" : "Descargar Excel"}
                  title={job.has_propuesta_partes ? "Descargar Excel (en partes, ZIP)" : "Descargar Excel"}
                  onClick={() => bajarPropuesta(job.id, job.has_propuesta_partes ? "partes" : "xlsx")}
                >
                  <FileSpreadsheet className="size-4" />
                </Button>
              </>
            ) : null}
          </div>
        )
      },
    },
  ]

  return (
    <>
    <AsyncBoundary
      query={jobs}
      isEmpty={(d) => d.length === 0}
      empty={
        <EmptyState
          icon={Inbox}
          title="Aún no hay conciliaciones"
          description="Crea tu primera conciliación para comparar tu registro contra la propuesta de SUNAT."
          action={
            <Link to="/sire/nueva" className={buttonVariants()}>
              <Plus className="size-4" />
              Nueva conciliación
            </Link>
          }
        />
      }
    >
      {(data) => {
        const q = busqueda.trim().toLowerCase()
        const ordenados = [...data].sort((a, b) => b.id - a.id)
        const conciliaciones = ordenados.filter((j) => {
          if (j.solo_propuesta) return false // los pedidos de propuesta van en su propia lista
          if (estado !== "todos" && j.status !== estado) return false
          if (q) {
            const texto = `${j.periodo} ${j.empresa_filename ?? ""} ${j.tipo_libro}`.toLowerCase()
            if (!texto.includes(q)) return false
          }
          return true
        })
        const propuestas = ordenados.filter((j) => j.solo_propuesta)
        const tabClase = (activa: boolean) =>
          cn(
            "flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
            activa
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground",
          )
        return (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div role="tablist" className="inline-flex rounded-lg border bg-muted/40 p-0.5">
                <button
                  type="button"
                  role="tab"
                  aria-selected={vista === "conciliaciones"}
                  className={tabClase(vista === "conciliaciones")}
                  onClick={() => setVista("conciliaciones")}
                >
                  Conciliaciones
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={vista === "propuestas"}
                  className={tabClase(vista === "propuestas")}
                  onClick={() => setVista("propuestas")}
                >
                  Descargas de propuesta
                  {propuestas.length > 0 ? <Badge tone="info">{propuestas.length}</Badge> : null}
                </button>
              </div>
              <Link to="/sire/nueva" className={buttonVariants()}>
                <Plus className="size-4" />
                Nueva conciliación
              </Link>
            </div>

            {vista === "conciliaciones" ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-3">
                  <Select
                    aria-label="Filtrar por estado"
                    className="w-auto"
                    value={estado}
                    onChange={(e) => setEstado(e.target.value as JobStatus | "todos")}
                  >
                    {FILTRO_ESTADO.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </Select>
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      type="search"
                      value={busqueda}
                      onChange={(e) => setBusqueda(e.target.value)}
                      placeholder="Buscar periodo o archivo…"
                      className="h-9 w-56 pl-8"
                    />
                  </div>
                </div>
                <Card>
                  <CardContent className="p-0">
                    <DataTable
                      columns={columnas}
                      data={conciliaciones}
                      getRowId={(j) => String(j.id)}
                      empty={
                        <p className="p-6 text-center text-sm text-muted-foreground">
                          Ninguna conciliación con esos filtros.
                        </p>
                      }
                    />
                  </CardContent>
                </Card>
              </div>
            ) : (
              <Card>
                <CardContent className="p-0">
                  <DataTable
                    columns={columnasPropuestas}
                    data={propuestas}
                    getRowId={(j) => String(j.id)}
                    empty={
                      <p className="p-6 text-center text-sm text-muted-foreground">
                        Aún no hay descargas de propuesta. Pídelas desde «Nueva».
                      </p>
                    }
                  />
                </CardContent>
              </Card>
            )}
          </div>
        )
      }}
    </AsyncBoundary>
    {abierto ? (
      <JobQuickView
        job={abierto}
        onClose={() => setAbierto(null)}
        onResume={(id) => resume.mutate(id)}
        onReporte={(id) => bajarReporte.mutate(id)}
        onCsv={(id, esc) => {
          descargarCsv(id, esc).catch((e) => toast.error(apiError(e, "No se pudo descargar")))
        }}
        resumePending={resume.isPending}
      />
    ) : null}
    </>
  )
}
