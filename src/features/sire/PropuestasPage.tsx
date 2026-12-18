import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Download, Eye, FileSpreadsheet, FileText, Inbox, Loader2 } from "lucide-react"
import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { toast } from "sonner"

import { crearPedidoPropuesta, descargarPropuesta, listJobs } from "@/features/sire/api"
import { JobQuickView } from "@/features/sire/JobQuickView"
import { StatusBadge } from "@/features/sire/StatusBadge"
import { apiError } from "@/shared/lib/api/error"
import { formatFecha, formatPeriodo } from "@/shared/lib/format"
import { useActiveCompany } from "@/shared/stores/activeCompany"
import { AsyncBoundary } from "@/shared/ui/async-boundary"
import { Button } from "@/shared/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/ui/card"
import { DataTable } from "@/shared/ui/data-table"
import { EmptyState } from "@/shared/ui/empty-state"
import { Input } from "@/shared/ui/input"
import { Label } from "@/shared/ui/label"
import { Select } from "@/shared/ui/select"

import type { ReconciliationJob, TipoLibro } from "@/shared/types"
import type { ColumnDef } from "@tanstack/react-table"

/**
 * Pedidos de "solo descarga de propuesta" SUNAT (sin PLE ni cruce). Separados de las
 * conciliaciones: aquí se piden y se descargan (TXT original o Excel).
 */
export function PropuestasPage() {
  const companyId = useActiveCompany((s) => s.companyId)
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [periodo, setPeriodo] = useState("")
  const [tipoLibro, setTipoLibro] = useState<TipoLibro>("ventas")
  const [abierto, setAbierto] = useState<ReconciliationJob | null>(null)

  const jobs = useQuery({
    queryKey: ["sire", "jobs", companyId],
    queryFn: listJobs,
    enabled: companyId != null,
    refetchInterval: (query) =>
      query.state.data?.some(
        (j) => j.solo_propuesta && (j.status === "en_cola" || j.status === "procesando"),
      )
        ? 5000
        : false,
  })

  const pedir = useMutation({
    mutationFn: () => crearPedidoPropuesta(periodo, tipoLibro),
    onSuccess: (job) => {
      toast.success("Descargando la propuesta de SUNAT — estará lista en unos minutos")
      queryClient.invalidateQueries({ queryKey: ["sire", "jobs"] })
      navigate(`/sire/jobs/${job.id}`)
    },
    onError: (e) => toast.error(apiError(e, "No se pudo pedir la propuesta")),
  })

  function bajar(accion: () => Promise<void>, fallback: string) {
    accion().catch((e) => toast.error(apiError(e, fallback)))
  }

  const periodoOk = periodo.length === 6

  const columnas: ColumnDef<ReconciliationJob>[] = [
    { header: "#", cell: ({ row }) => <span className="font-mono text-xs">#{row.original.id}</span> },
    {
      header: "Periodo",
      cell: ({ row }) => (
        <span className="font-medium tabular-nums">{formatPeriodo(row.original.periodo)}</span>
      ),
    },
    { header: "Libro", cell: ({ row }) => <span className="capitalize">{row.original.tipo_libro}</span> },
    { header: "Estado", cell: ({ row }) => <StatusBadge status={row.original.status} /> },
    {
      header: "Creado",
      cell: ({ row }) => (
        <span className="text-muted-foreground">{formatFecha(row.original.created_at)}</span>
      ),
    },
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
                  onClick={() => bajar(() => descargarPropuesta(job.id, "txt"), "No se pudo descargar")}
                >
                  <FileText className="size-4" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label="Descargar Excel"
                  onClick={() =>
                    bajar(
                      () => descargarPropuesta(job.id, job.has_propuesta_partes ? "partes" : "xlsx"),
                      "No se pudo descargar",
                    )
                  }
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
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base text-foreground">Descargar propuesta SUNAT</CardTitle>
          <CardDescription>
            Baja la propuesta oficial del periodo (RVIE o RCE) sin subir archivo ni conciliar.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              pedir.mutate()
            }}
            className="flex flex-wrap items-end gap-3"
          >
            <div className="space-y-1.5">
              <Label htmlFor="periodo">Periodo</Label>
              <Input
                id="periodo"
                placeholder="202412"
                maxLength={6}
                className="w-40"
                value={periodo}
                onChange={(e) => setPeriodo(e.target.value.replace(/\D/g, ""))}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="libro">Libro</Label>
              <Select
                id="libro"
                className="w-56"
                value={tipoLibro}
                onChange={(e) => setTipoLibro(e.target.value as TipoLibro)}
              >
                <option value="ventas">Registro de Ventas (RVIE)</option>
                <option value="compras">Registro de Compras (RCE)</option>
              </Select>
            </div>
            <Button type="submit" disabled={!periodoOk || pedir.isPending}>
              {pedir.isPending ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Pidiendo…
                </>
              ) : (
                <>
                  <Download className="size-4" />
                  Descargar propuesta
                </>
              )}
            </Button>
          </form>
          <p className="mt-2 text-xs text-muted-foreground">
            SUNAT la prepara en unos minutos; el pedido aparece abajo y podrás descargarla (TXT o
            Excel) cuando esté lista. Las propuestas muy grandes se entregan en Excel por partes.
          </p>
        </CardContent>
      </Card>

      <AsyncBoundary
        query={jobs}
        isEmpty={(d) => d.filter((j) => j.solo_propuesta).length === 0}
        empty={
          <EmptyState
            icon={Inbox}
            title="Aún no hay propuestas descargadas"
            description="Pide una propuesta arriba para poder descargarla en TXT o Excel."
          />
        }
      >
        {(data) => {
          const propuestas = data.filter((j) => j.solo_propuesta).sort((a, b) => b.id - a.id)
          return (
            <Card>
              <CardContent className="p-0">
                <DataTable
                  columns={columnas}
                  data={propuestas}
                  getRowId={(j) => String(j.id)}
                  empty={
                    <p className="p-6 text-center text-sm text-muted-foreground">
                      Aún no hay pedidos de propuesta.
                    </p>
                  }
                />
              </CardContent>
            </Card>
          )
        }}
      </AsyncBoundary>

      {abierto ? <JobQuickView job={abierto} onClose={() => setAbierto(null)} /> : null}
    </div>
  )
}
