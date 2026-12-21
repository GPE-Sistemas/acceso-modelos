# Contrato Hub edge y paridad de populate

Movido desde `CLAUDE.md` el 2026-12-21 (GPE-353), sin cambios de contenido.

## Spec subset autoritativo Hub edge (`spec/hub-edge-contract.yaml`)

A partir de v2.11.0, `acceso-modelos` es la **fuente de verdad** del contrato HTTP+WS del Hub edge (D42). Movimiento desde `acceso-doc-general/spec/` consolidado acá por dos razones:

1. **Coherencia con el modelo**: el spec referencia schemas Zod (via JSON Schema generado por `gen-json-schema.mjs`). Spec + schemas + tipos comparten lifecycle de bump. Lógico que vivan en el mismo paquete versionado.
2. **Distribución vía npm dep**: consumers (`acceso-api`, `acceso-edge`) ya hacen `npm run modelos` para refrescar tipos. Mismo flow refresca spec. Sin checkout cross-repo (el repo doc-general es privado y GITHUB_TOKEN default no tiene scope `repo` sobre él).

### Política de bump

`spec/hub-edge-contract.yaml` se versiona junto con el paquete:

- **Patch** (`2.11.x`): docstring, descripción, ejemplos. Sin cambio funcional.
- **Minor** (`2.x.0`): paths nuevos, campos opcionales, query params nuevos.
- **Major** (`x.0.0`): breaking. Path eliminado, shape de response cambiada, campo requerido nuevo.

`info.version` dentro del yaml refleja la versión semver del spec (puede divergir del package version si solo cambia el spec sin tocar Zod schemas — raro, normalmente bumpear ambos en sync).

### Paridad a nivel campo (v2.50.0)

`Listado_Entidad` / `Documento_Entidad` declaran `datos: array<object>` — shape opaca. Sirve para verificar que el path existe, pero **no** detecta que una implementación deje de emitir un campo: así se filtró el drift de `IDispositivo` (el edge nunca mandó `nombre`, `mac`, `capacidades`, `inventario`, `firmware` ni la telemetría de liveness, y las vistas del Hub edge quedaron vacías sin que fallara ningún check).

El antídoto es declarar el row entity por entity, como ya lo hacía `Acceso`. `Dispositivo` (+ `Documento_Dispositivo` / `Listado_Dispositivo`) se transcribe de `dist/json-schema/DispositivoSchema.json` — marcado con `x-source` — y las respuestas de `/dispositivos*` lo referencian. `acceso-edge` genera el tipo Go con `make hub-edge-spec` y un test de paridad (`internal/api/rest/contract_fields_test.go`) compara por reflexión las claves que emite su mapper contra ese tipo: campo declarado y no emitido = test rojo. El resto de las entidades sigue con la shape genérica — migrarlas es el trabajo pendiente de esta línea.

`cliente` / `complejo` no se declaran: son populate, viajan sólo cuando el query los pide.

### Consumidores conocidos

- **`acceso-api`**: workflow `.github/workflows/hub-edge-contract-check.yml` lee `node_modules/acceso-modelos/spec/hub-edge-contract.yaml` para validar que el cloud cubre el subset declarado como `edge-required` / `edge-candidate`.
- **`acceso-edge`**:
  - `Makefile` target `hub-edge-spec` lee desde `node_modules/acceso-modelos/spec/hub-edge-contract.yaml` y genera `internal/core/contract/spec.gen.go` via `oapi-codegen`.
  - Harness `scripts/paridad/cmd verify-spec` (F3.S1) usa el mismo path por default; override con `--spec=` flag.

### Histórico

El spec arrancó en `acceso-doc-general/spec/hub-edge-contract.yaml` (PR #5 doc-general). Se mueve acá en v2.11.0 (PR #16 acceso-modelos). El espacio en doc-general queda libre para documentación arquitectónica de alto nivel (`DECISIONES.md`, `docs/analisis/`, docs numerados); el contrato técnico vive donde se distribuye.

## Registro de paridad de populate (`spec/populate-paridad.json`)

Declara, **por ruta REST, qué paths de `populate` pide el bundle de `acceso-web`**.
Viaja en el mismo paquete que el spec (`files: ["spec", ...]`) por la misma razón:
lo consumen dos repos.

Por qué existe: el bundle es uno y lo sirven dos backends. El cloud resuelve el
populate con virtuals de Mongoose; el Hub edge lo resuelve a mano en Go. Un path
que el edge no implementa **no da error** — la respuesta sale sin la clave, la
celda de la vista muestra "—" y no hay nada en ninguna consola. Este archivo es lo
que convierte ese silencio en una falla de CI.

Consumidores:

- **`acceso-web`**: `npm run paridad:populate` escanea sus llamadas a
  `ApiService` y falla si el cliente pide un populate que no está declarado acá.
  `npm run paridad:populate:print` imprime el scan (es la fuente para actualizar
  este archivo).
- **`acceso-edge`**: `make hub-edge-spec` lo copia a
  `internal/core/contract/populate-paridad.json` (embed) y
  `internal/api/rest/populate_paridad_test.go` falla si una ruta que el edge
  sirve tiene un populate sin wrapper y sin excepción anotada con motivo.

Alcance: paths de **primer nivel**. Los populate anidados quedan afuera hasta que
el edge los soporte — declararlos daría un contrato que ningún lado cumple.

Al agregar un populate en la web: correr el print, actualizar `rutas`, bumpear el
paquete. Es cambio compatible (dato nuevo, no breaking).
