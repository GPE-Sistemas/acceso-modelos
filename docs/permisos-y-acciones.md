# AccionesRol, categorías de permiso y vigencia

Movido desde `CLAUDE.md` el 2026-12-21 (GPE-353), sin cambios de contenido.

## `AccionesRol` — agregar acciones nuevas

`AccionesRolSchema` (`src/interfaces/rol.ts`) es la fuente de verdad. Módulos: `Administración`, `Hardware`, `Visitas`, `Retiros`, `Vehículos`, `Mascotas`, `Movimientos`, `Publicaciones`, `Tickets`, `Turnos`, `Encuestas`, `Expensas`, `Infracciones`, `Egresos`, `Obras`, `Protocolos`.

**Protocolos** (guías operativas configurables, cloud + mobile) — Configuración (Complejo): `Ver/Crear/Editar/Eliminar protocolos`. Ejecución (gate propio multi-dominio, independiente de atender tickets / registrar ingreso-egreso): `Ejecutar protocolos`, `Ver ejecuciones`.

**Permisos — granularidad por categoría** (reemplazo de las genéricas `Administración - Crear permisos` y `Administración - Editar permisos`, eliminadas):

```
Administración - Crear permisos propietarios
Administración - Crear permisos administración
Administración - Crear permisos guardia
Administración - Crear permisos prestadores
Administración - Crear permisos mantenimiento
Administración - Editar permisos propietarios
Administración - Editar permisos administración
Administración - Editar permisos guardia
Administración - Editar permisos prestadores
Administración - Editar permisos mantenimiento
```

**Empleados (nómina)**: `Administración - Ver/Crear/Editar/Eliminar empleados` (subgrupo "Empleados (nómina)" en acceso-web/roles/acciones-grupos.ts).

`POST /permisos` y `PUT /permisos/:id` usan `@RequiereCualquierAccion(...4)`; `PermisosService` valida que la acción específica matchee la `categoriaPermiso` del body (4xx si no). Permite que un admin de complejo de alta a guardias/prestadores sin poder crear otros administradores. Permisos no se eliminan (solo se deshabilitan vía Editar) — no existe `Administración - Eliminar permisos`.

**Movimientos — ver por categoría**:

```
Movimientos - Ver propietarios
Movimientos - Ver administración    (NEW)
Movimientos - Ver guardia           (NEW)
Movimientos - Ver prestadores       (NEW)
Movimientos - Ver mantenimiento     (NEW)
```

Los endpoints `GET /panel-guardia/<categoria>` requieren la acción correspondiente.

**Hardware** — `accesos`, `dispositivos`, `credenciales`, `dispositivos acceso`. Configuración de operación del device (D51): `Configurar dispositivos` (declarar el deseado y forzar reconciliación — separada de `Editar dispositivos` porque escribe en el hardware, no es master-data) y `Ver/Crear/Editar/Eliminar perfiles dispositivo` (catálogo de perfiles del cliente). Firmware: `Gestionar paquetes de firmware` (subir/retirar los binarios) y `Actualizar firmware dispositivo` (dispararla sobre UN equipo). Separadas a propósito: quien consigue y sube el binario no es necesariamente quien decide actualizar un terminal, y la actualización es irreversible (el fabricante bloquea el downgrade).

**Visitas** — `Ver/Crear/Editar/Eliminar eventos`, `Aprobar eventos`, `Aprobar eventos recurrentes` (auto-aprobación al crear y autoriza `PUT /eventos-visita/:id/aprobacion-recurrente`; típicamente nivel Complejo), `Ver/Crear/Editar/Eliminar visitantes`. **Visitantes globales del complejo** (gestión nivel Complejo del pool global): `Crear visitantes globales`, `Editar visitantes globales`, `Eliminar visitantes globales` — gatean alta/edición/baja vía endpoints `/visitantes/global*` + `PUT /visitantes/:id/promover-global`. "Ver visitantes" alcanza para que cualquier UF los vea por scope.

**Retiros** (D64, doc 51) — `Ver`, `Crear` (UF: previa; Complejo: garita o posterior, la instancia la deriva acceso-api del nivel), `Aprobar` (UF, responde la solicitud de la guardia), `Forzar aprobación` (Complejo, solo `Garita`), `Verificar` (Complejo, registra el uso en el egreso).

**Tickets** — `Ver/Crear/Editar/Eliminar botones`, `Ver/Editar configuración`, `Enviar ticket` (mobile UF). Operación separada por categoría:
- Emergencias: `Ver emergencias` + `Atender emergencias` (guardia) + `Eliminar emergencias`.
- Solicitudes/Reclamos: `Ver solicitudes` + `Atender solicitudes` (administración) — cubre ambas categorías.
- Supervisión: `Supervisar tickets` — bypassea el filtro de visibilidad por `atendidoPor` (ve TODOS los tickets del complejo en los lugares que sus acciones "Ver" habiliten). NO habilita atender lo ajeno: atender exige `categoriaPermiso ∈ botonSnapshot.atendidoPor`. Típica para Administración.

Separación intencional para que un permiso guardia atienda emergencias sin tocar reclamos y un permiso admin atienda solicitudes/reclamos sin acceso a emergencias.

**Turnos** — Configuración: `Ver/Crear/Editar/Eliminar tipos actividad`, `Ver/Crear/Editar/Eliminar plantillas`, `Ver/Crear/Editar/Eliminar bloqueos`, `Ver/Crear/Editar/Eliminar feriados`. Operación: `Ver turnos`, `Crear turno` (default rol UF), `Editar turnos`, `Cancelar turnos`. Aprobaciones: `Aprobar turnos` (UF, paralelo a Visitas), `Aprobar turnos recurrentes` (típicamente Complejo). Guardia: `Marcar no-show`, `Marcar completado`, `Marcar luz`.

**Encuestas** — Gestión (Complejo): `Ver/Crear/Editar/Eliminar/Cerrar encuestas`. Resultados: `Ver resultados`, `Exportar resultados` (CSV). Respuesta (UF): `Responder encuestas` — **no migrada al rol UF default**; admin asigna manual al rollout. Grupos UF: `Administración - Ver/Crear/Editar/Eliminar grupos UF`.

**Expensas** (administración del complejo, cloud-only) — Configuración: `Ver/Editar configuración`. Liquidaciones: `Ver/Generar/Emitir/Eliminar liquidaciones` (generar = crea/recalcula Borrador; eliminar = hard delete solo Borrador). Recibos y deuda: `Ver recibos`, `Ver estado de cuentas`. Pagos (sin pasarela): `Registrar/Ver/Eliminar pagos`. Residente (UF, mobile): `Ver mis expensas` (gatea `GET /expensas-uf/mias` + la entrada en la app). Ítem `Consumo de servicio` (D66 Etapa 5): `idConsumoPeriodo` + `estimado` + `detalleConsumo`.

**Servicios** (telemetría y facturación de servicios medidos, D66) — Medidores: `Ver asignaciones de medidores`, `Asignar medidores`. Consumos: `Ver consumos de todas las UF` (admin; también ve los cierres), `Ver mi consumo` (UF), `Exportar consumos` (Excel; aparte de Ver porque saca el dato del sistema). Facturación (Etapa 5): `Ver/Editar configuración de servicios` (corte, política sin lectura, tarifas), `Cerrar período de consumos` (confirmar el cierre), `Cargar lectura manual`.

**Egresos** (administración del complejo, cloud-only) — contraparte de los ingresos (expensas/multas). Configuración: `Ver/Editar configuración` (categorías de gasto + presupuesto). Proveedores: `Ver/Crear/Editar/Eliminar proveedores` (eliminar = soft-archive). Gastos: `Ver/Crear/Editar/Eliminar gastos`. Pagos a proveedores (sin pasarela): `Registrar/Ver/Eliminar pagos`. Reportes: `Ver balance` (cruce ingresos vs egresos por período), `Ver cuenta corriente` (saldo por proveedor). Solo nivel Complejo opera. Sin vista mobile UF (admin-only).

**Obras** (administración del complejo, cloud-only — doc 35 / D47) — Gestión (Complejo): `Ver obras`, `Revisar obras` (tomar en revisión, validar/observar docs, pedir documentación, comentar), `Aprobar obras` (aprobar/rechazar — separada de Revisar a propósito), `Suspender obras` (suspender/reanudar), `Registrar inspecciones` (Fase 2), `Finalizar obras`, `Anular obras` (post-aprobación solo admin), `Eliminar obras` (hard delete solo Borrador), `Ver/Editar configuración`. Residente (UF, mobile): `Ver mis obras`, `Crear obras` (cubre editar Borrador, cargar docs, presentar y anular propia pre-aprobación).

**Infracciones** (administración del complejo, cloud-only) — prefijo único `Infracciones -` que cubre multas Y apercibimientos. Multas: `Ver/Crear/Emitir/Anular/Eliminar multas` (emitir asigna nro correlativo `YYYY-NNNN`; eliminar = hard delete solo Borrador). Pagos de multas (cobro aparte, sin pasarela): `Registrar pagos`. Configuración (política de mora): `Ver/Editar configuración`. Infracciones/apercibimientos: `Ver/Crear/Anular/Eliminar infracciones`, `Escalar a multa` (crea una multa Borrador desde la infracción). Residente (UF, mobile, futuro): `Ver mis multas`. Solo nivel Complejo opera.

Para agregar acciones:
1. Agregar al `z.enum([...])` en `AccionesRolSchema`
2. `npm run build`, push al repo
3. `npm run modelos` en cada servicio

**Workaround hasta hacer push**: editar `node_modules/acceso-modelos/dist/interfaces/rol.js` y `.d.ts` para reflejar la acción nueva en el servicio local (o build local con `npm run build` desde `node_modules/acceso-modelos`).

---

## `CategoriaPermiso` — clasificación del portador

Enum independiente del `nivel` y de los roles asignados:

```ts
"Propietario" | "Administración" | "Guardia" | "Prestador de Servicio" | "Mantenimiento" | "Visitante"
```

`Visitante` (D63) no se crea por `POST /permisos`: lo crea `acceso-api` desde `/portal-visitante/*`. Sus acciones salen de `ACCIONES_PERMISO_VISITANTE`, no de `idsRoles`.

**Defaults aplicados por `acceso-api` al crear (`PermisosService.create`):**

| Nivel | Default | Notas |
|---|---|---|
| `Unidad Funcional` | `Propietario` | Auto-asignado, único válido |
| `Cliente` | `Administración` | Auto-asignado, único válido |
| `Complejo` | — (requerido) | Elegir entre `Administración \| Guardia \| Prestador de Servicio \| Mantenimiento` |

**`IPermisoComplejo.idsUnidadesFuncionales?`**: solo se popula cuando `categoriaPermiso === 'Prestador de Servicio'`. Cada id debe apuntar a una `IUnidadFuncional` del mismo `idComplejo` con `tipo='Común'` (validación en `acceso-api`). Ausente o vacío = prestador general del complejo (sin restricción de UF).

**Inmutabilidad post-creación**: `categoriaPermiso` no se puede cambiar (`PermisosService.update` → 409). Para cambiar de categoría, crear un permiso nuevo y deshabilitar el anterior.

**Populate `unidadesFuncionales`**: declarado en Mongoose (`acceso-datos`) pero **no** en el `PermisoComplejoSchema` Zod para evitar `TS7056` por profundidad de inferencia en cadenas de populate (IPermiso ⊂ IIngresoEgreso ⊂ IVinculoEventoIngreso). Consumers que populen `unidadesFuncionales` tratan el campo como `(permiso as any).unidadesFuncionales` o tipan ad-hoc.

## Ventana de vigencia — `PermisoUnidadFuncionalSchema`

Variante UF tiene dos campos opcionales que delimitan el período en el que ese permiso "ve" historial:

- `fechaInicioVigencia?: string` (ISO). Si ausente, `AccionesGuard` en acceso-api hace fallback a `fechaCreacion`. Soporta alta diferida o retroactiva.
- `fechaFinVigencia?: string`. `null`/ausente = vigente. Una vez seteado el permiso queda **inmutable** (no se reactiva). Se setea solo al desactivar el permiso (`DELETE /permisos/:id` en acceso-api cuando nivel UF).

`UpdatePermisoSchema` variante UF omite ambos campos — no editables vía update genérico. `CreatePermisoSchema` UF omite `fechaFinVigencia` (no se nace desactivado) pero acepta `fechaInicioVigencia`.

Para cortar historial al cambiar de dueño una UF: setear `fechaFinVigencia` en permisos salientes y crear nuevos con `fechaInicioVigencia=now`. La UF y catálogos no se tocan; cada permiso ve únicamente su ventana temporal.

---
