# Snapshots inmutables y soft-archive

Movido desde `CLAUDE.md` el 2026-12-21 (GPE-353), sin cambios de contenido.

## Snapshots inmutables — visitantes / vehículo / botón

Para que el historial sobreviva a edits o hard delete del catálogo UF, las entidades "consumidoras" persisten un snapshot inmutable de las referencias al momento de materializarse.

| Entidad | Campo snapshot | Cuándo se setea |
|---|---|---|
| `IIngresoEgreso` | `visitantesSnapshot[]` (`{ idVisitante, datosPersonales }`), `vehiculoSnapshot` (`{ idVehiculo, datosVehiculo }`) | `POST /ingresos-egresos` y `PUT /ingresos-egresos/:id/resolver` (si cambian visitantes/vehículo) |
| `ITicket` | `botonSnapshot` (`{ idBoton, texto, icono, color, categoria, atendidoPor }`) | `POST /tickets`. Snapshot incluye `categoria` (lugar) y `atendidoPor` (quién atiende) para que el render/filtro histórico no dependa del catálogo vivo |

Quien renderiza historial **siempre** debe usar el snapshot. `idsVisitantes` / `idVehiculo` / `idBoton` siguen como referencias de trazabilidad, pero el catálogo subyacente puede haberse eliminado o editado. `IEventoVisita` NO tiene snapshot — los eventos Pendientes/Activos referencian catálogo vivo (editable). Una vez generados los ingresos asociados, el snapshot vive en `IIngresoEgreso`.

## Soft-archive — visitantes / vehículos

`IVisitante` e `IVehiculo` llevan `activo?: boolean` + `idPermisoCreador?: string` para soportar rotación de dueños de UF sin chocar con unicidad (teléfono/DNI/patente). `acceso-datos` indexa unique parcial sobre `activo: true` → archivados quedan fuera del índice, un nuevo activo en la misma UF puede reusar el mismo valor sin colisión. `acceso-api.scope.helper` filtra listados con `{ activo: { $ne: false } }`; el archive masivo (`PUT /<entidad>/archivar-por-uf/:idUF`) lo dispara `PermisosService.deshabilitar` cuando se desactiva el último permiso UF activo. Campos omitidos de `Create*` y `Update*` — los inyecta `acceso-api` en el create (`activo=true`, `idPermisoCreador=user.idPermiso`) y nadie los edita directo.
