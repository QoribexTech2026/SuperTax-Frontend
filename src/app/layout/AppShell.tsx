import { useQueryClient } from "@tanstack/react-query"
import { useEffect, useRef, useState } from "react"
import { Outlet } from "react-router-dom"

import { Sidebar, SidebarDrawer } from "@/app/layout/Sidebar"
import { Topbar } from "@/app/layout/Topbar"
import { ConexionesDrawer } from "@/features/conexiones/ConexionesPage"
import { useActiveCompany } from "@/shared/stores/activeCompany"
import { ConfirmHost } from "@/shared/ui/confirm"

export function AppShell() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const queryClient = useQueryClient()
  const companyId = useActiveCompany((s) => s.companyId)
  const empresaAnterior = useRef(companyId)

  // Al cambiar de empresa activa, el contexto de datos cambia por completo. Se
  // descarta la caché para que ninguna query siga mostrando datos de la empresa
  // anterior (aislamiento multi-tenant) y se recargue con la nueva; las claves no
  // distinguen empresa, así que sin esto la caché se filtraría entre clientes.
  useEffect(() => {
    if (empresaAnterior.current !== companyId) {
      empresaAnterior.current = companyId
      queryClient.removeQueries()
    }
  }, [companyId, queryClient])

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <Sidebar />
      <SidebarDrawer open={mobileOpen} onClose={() => setMobileOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar onMenu={() => setMobileOpen(true)} />
        <main className="flex-1 p-6">
          <Outlet />
        </main>
      </div>
      <ConfirmHost />
      <ConexionesDrawer />
    </div>
  )
}
