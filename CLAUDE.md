# acceso-modelos

Este archivo es corto a propósito: sólo lo que no se ve en el código. La documentación de cada feature va en `docs/`, no acá.

Documentación del sistema: Multica Docs, carpeta `Proyectos/Coliving`.

## Antes de un PR

```bash
npm run build
npm run gen:json-schema -- --verbose
```

No hay script de tests ni de lint. Un cambio de contrato sube la versión en `package.json` (y el `info.version` del spec si cambia el yaml).

## Qué se rompe afuera

Los servicios instalan este paquete como dependencia git, así que un cambio acá les llega cuando actualizan `modelos`.

- `spec/hub-edge-contract.yaml` es la fuente de verdad del contrato HTTP+WS del Hub edge: el CI de `acceso-api` lo lee y `acceso-edge` genera tipos Go desde ahí. Sacar un path, cambiar una respuesta o sumar un campo requerido es breaking (major).
- `spec/populate-paridad.json`: `acceso-web` falla si pide un populate no declarado y `acceso-edge` falla si sirve uno que no implementa, porque si no el dato falta sin ningún error.
- `AccionesRolSchema`: una acción nueva va también a `GRUPOS` en `acceso-web/.../roles/acciones-grupos.ts`.
- `CategoriaNotificacionSchema`: `CategoriasMap` en `acceso-datos` tiene que declarar todas las keys, porque Mongoose strict descarta las que faltan y el apagado del toggle no persiste.

## Trampas transversales

- Los schemas usan `z.object()` (strip): un campo no declarado se descarta sin error al hacer `.parse()`, así que los campos nuevos van primero acá y después en los consumidores. `z.looseObject` en entidades rompe `Exactly<>` con las clases Mongoose de `acceso-datos`.
- Strip no protege el tenant: los services de `acceso-api` tienen que pisar los scopes con `injectScope` antes de llamar a `acceso-datos`.
- Sin `.refine()` ni `.transform()`: no se exportan a JSON Schema y el edge aceptaría payloads que el cloud rechaza al sincronizar. Si la regla no se puede expresar como estructural (regex, enum, min/max), se documenta en `docs/json-schema.md`.

## Documentación

Los docs no se cargan solos.

| Antes de | Leé |
|---|---|
| tocar un archivo de `src/interfaces/` | su fila en `docs/interfaces-de-dominio.md` (buscala por nombre de archivo, el doc es largo) |
| crear o modificar un schema, populate, discriminated union, `src/auxiliares/` o el catálogo de firmware | `docs/schemas-y-convenciones.md` |
| tocar acciones de rol, `CategoriaPermiso` o la vigencia de permisos UF | `docs/permisos-y-acciones.md` |
| tocar ingresos/egresos, tickets, visitantes o vehículos (historial y archivado) | `docs/snapshots-y-soft-archive.md` |
| tocar dispositivos, LoRaWAN, claves de aprovisionamiento (nunca salen en una respuesta), telemetría o posiciones | `docs/tracking-lorawan.md` |
| tocar la generación de JSON Schema o sumar una regla de validación que no sea estructural | `docs/json-schema.md` |
| editar algo en `spec/` o agregar un populate | `docs/contrato-hub-edge-y-populate.md` |
| instalar el paquete en un consumidor o migrar uno desde v1 | `docs/instalacion-y-migracion-v2.md` |
