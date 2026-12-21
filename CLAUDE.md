# acceso-modelos

Schemas **Zod + tipos TypeScript** compartidos del sistema Acceso. Consumido como dependencia git por `acceso-datos`, `acceso-api` y `acceso-web`. **Se compila** vía `tsc` con `prepare` hook — `dist/index.js` y `dist/index.d.ts` se generan al instalar.

Para contexto del sistema completo ver `CLAUDE.md` en `acceso-documentacion-general/` (directorio hermano).

---

## v1 → v2 — cambios estructurales

| Aspecto | v1 | v2 |
|---|---|---|
| Source of truth | `interface I…` TS-only | Schema Zod + tipo inferido / declarado |
| Build | Sin compilar (importaba `acceso-modelos/src`) | `tsc` produce `dist/`. `prepare` hook |
| Importación | `from 'acceso-modelos/src'` | `from 'acceso-modelos'` |
| Constantes runtime en Node | Imposible (no había `src/index.js`) | OK directamente |
| Validación runtime | No existía | Cada `XSchema` valida con Zod |
| OpenAPI / Swagger | Sin soporte | `createZodDto` (`nestjs-zod`) genera DTOs y schemas Swagger |
| `src/externos/` (Chirpstack, OSRM, etc) | Re-exportado desde el paquete | Borrado |

**Migración de consumidores**: cambiar todos los imports `'acceso-modelos/src'` → `'acceso-modelos'`. En `acceso-web` borrar el `paths` alias del `tsconfig.json`. En backends Node ya pueden importar constantes (`CATEGORIAS_NOTIFICACION`, `NOTIF_PREFERENCIAS_DEFAULT`, etc) directo del paquete.

---

## Instalación y actualización

```json
// package.json de cada servicio
"dependencies": {
  "acceso-modelos": "git://github.com/GPE-Sistemas/acceso-modelos.git"
},
"scripts": {
  "modelos": "npm update acceso-modelos"
}
```

```bash
npm install           # primera vez (corre prepare → tsc)
npm run modelos       # actualizar a la última versión
```

---

## Importación

```typescript
// Tipos
import {
  IPermiso, IPermisoCliente, IPermisoComplejo,
  IRol, IRolGlobal, ICliente, IComplejo,
  IDocumento, IListado, IQueryParam, Exactly,
} from 'acceso-modelos';

// Schemas Zod
import {
  PermisoSchema, RolSchema, ClienteSchema,
  CreateAccesoSchema, UpdateAccesoSchema,
} from 'acceso-modelos';

// Constantes runtime
import {
  CATEGORIAS_NOTIFICACION,
  NOTIF_PREFERENCIAS_DEFAULT,
  PREFERENCIAS_CONTACTOS_DEFAULT,
} from 'acceso-modelos';
```

---

## Schemas Zod — convenciones

Versión: **Zod v4.x** (`zod ^4.4.3`). Usa la API canónica de v4: `z.object`, `z.strictObject`, `z.looseObject`. Los métodos `.passthrough()` / `.strict()` / `.strip()` siguen funcionando como deprecated aliases pero **no se usan** en este repo.

### Pattern único — toda entidad

Patrón uniforme: declarar el schema con `z.object()` (modo strip = default), derivar Create/Update con `.omit()` / `.partial()`, exportar tipos vía `z.infer<>`.

```typescript
export const FooSchema = z.object({
  _id: z.string().optional(),
  fechaCreacion: z.string().optional(),
  // ...
  // Populate
  cliente: ClienteSchema.optional(),
});

export const CreateFooSchema = FooSchema.omit({
  _id: true,
  fechaCreacion: true,
  cliente: true,
});

export const UpdateFooSchema = CreateFooSchema.partial();

export type IFoo = z.infer<typeof FooSchema>;
export type ICreateFoo = z.infer<typeof CreateFooSchema>;
export type IUpdateFoo = z.infer<typeof UpdateFooSchema>;
```

**No casts manuales** (`as z.ZodType<...>`). v4 mejoró la inferencia de tipos al punto que entidades con cadenas profundas de populate (IPermiso ⊃ IUsuario / IRol / ICliente / ...) ya no triggerean `TS7056`. Si en el futuro alguna combinación lo hace, primer intento es simplificar populates antes de volver al cast pattern.

### Discriminated unions

`IPermiso` (`nivel`) e `IRol` (`alcance`):

```typescript
export const PermisoClienteSchema = z.object({ ...PermisoBaseFields, nivel: z.literal("Cliente"), idCliente: z.string() });
export const PermisoComplejoSchema = z.object({ ...PermisoBaseFields, nivel: z.literal("Complejo"), idCliente: z.string(), idComplejo: z.string() });
export const PermisoUnidadFuncionalSchema = z.object({ ...PermisoBaseFields, nivel: z.literal("Unidad Funcional"), idCliente: z.string(), idComplejo: z.string(), idUnidadFuncional: z.string() });

export const PermisoSchema = z.discriminatedUnion("nivel", [
  PermisoClienteSchema,
  PermisoComplejoSchema,
  PermisoUnidadFuncionalSchema,
]);
```

`z.discriminatedUnion` requiere que cada miembro sea ZodObject. Heredan `.omit()`, `.partial()`, `.extend()` chainables si se aplican sobre los miembros antes del `discriminatedUnion`.

**Update de discriminated unions**: re-añadir el discriminante con `.extend({ nivel: z.literal(...) })` después de `.partial()` para que `nivel` siga siendo requerido y la unión siga siendo válida (sino los miembros parciales ya no son discriminables).

---

## Strip por defecto (cambio en v2.1.0)

**Todos los schemas usan `z.object()`** — modo strip por default. Campos no declarados se descartan al hacer `.parse()` (no genera error, pero no aparecen en el output).

**Por qué strip y no loose** (decisión revisada en v2.1.0):

- En v4, `z.looseObject()` agrega `[x: string]: unknown` al tipo inferido. Esto rompe la interop con clases Mongoose en `acceso-datos` (`implements Exactly<I, MongooseClass>` falla porque la clase no tiene index signature, y `IListado<MongooseDoc>` no asigna a `IListado<IFoo>`).
- En v3, `.passthrough()` era runtime-only (no afectaba el tipo) → coexistía con Mongoose sin fricción. v4 acopla runtime y type, así que toca elegir uno.
- Con strip + disciplina de versionado de `acceso-modelos` (campos nuevos primero acá, después en clientes), no se pierde nada práctico. El runtime descarta extras silenciosamente.

**Forward-compat opcional por endpoint** (en `acceso-api`):

```typescript
import { CreateFooSchema } from 'acceso-modelos';
import { createZodDto } from 'nestjs-zod';

// Strip default — descarta extras al parse
export class CreateFooDto extends createZodDto(CreateFooSchema) {}

// Si un endpoint puntual necesita aceptar campos no declarados sin descartarlos:
export class LooseCreateFooDto extends createZodDto(CreateFooSchema.loose()) {}

// Si querés rechazo estricto (error si llega un campo extra):
export class StrictCreateFooDto extends createZodDto(CreateFooSchema.strict()) {}
```

**Importante para campos sensibles**: aunque `z.object` strip descarta `_id`, `idCliente`, etc del body al parsear, los services de `acceso-api` deben sobrescribir scopes vía `injectScope` antes de llamar a `acceso-datos` (ya implementado).

---

## Interfaces de dominio (`src/interfaces/`)

| Archivo | Schemas y tipos principales |
|---|---|
| `acceso.ts` | `AccesoSchema` / `IAcceso`, `CreateAccesoSchema`, `UpdateAccesoSchema`, `TipoAccesoSchema`. **Estado runtime del actuador (D53)**: `idDispositivoAccesoActuador` (designa QUIÉN acciona el acceso — sin árbitro explícito, terminal + controlador en el mismo acceso es un empate), `estadoFisico` + **`confianzaEstado`** (`Reportado`/`Inferido`/`Desconocido`, obligatorio junto al estado: sin realimentación cableada el sistema sabe qué ordenó, no dónde quedó el fierro) + `fuenteEstado`/`fechaEstado`, y `estadoOperativo` (`Normal`/`Liberado`/`Bloqueado`) con `vigenteHasta`/`motivoEstadoOperativo`/`idPermisoEstadoOperativo`. El estado físico lo escribe el edge; el modo operativo es deseado gobernado por el sistema |
| `cliente.ts` | `ClienteSchema` / `ICliente`, `TipoClienteSchema`, `ConfigClienteSchema` |
| `complejo.ts` | `ComplejoSchema` / `IComplejo`, `TipoComplejoSchema`, `ConfigComplejoSchema`. **Sin `ConfigEmergenciasComplejoSchema`** (geofence movido a cada botón via `requiereDentroDelComplejo`) |
| `credencial-dispositivo.ts` | `CredencialDispositivoSchema` / `ICredencialDispositivo` |
| `credencial-vector.ts` | `CredencialVectorSchema` / `ICredencialVector`, `EstadoCredencialVectorSchema` (módulo IA-video M5). Metadato del embedding facial (modelo/dim/version/foto) para identificación 1:N. **No** guarda el vector crudo (vive en el índice caliente del edge — decisión B). |
| `deteccion.ts` | `DeteccionSchema` / `IDeteccion`, `TipoDeteccionSchema` (persona/vehiculo/patente/rostro/acceso-terminal), `EstadoCorrelacionDeteccionSchema` (módulo IA-video M3). Nació como señal cruda de inferencia de video; **D56 la extiende a bitácora cruda de TODO dispositivo**: toda señal de un terminal de acceso se persiste acá — el intento validado, el no reconocido, y también puerta/relé/comando/alarma y lo que no sepamos interpretar. Bloque terminal: **`CategoriaDeteccionTerminalSchema`** (`Intento de Acceso`/`Puerta`/`Relé`/`Comando Remoto`/`Alarma`/`Sistema`/`No Mapeado` — `tipo` responde *de qué sensor viene*, `categoria` *qué clase de hecho es*; no va como valores de `TipoDeteccionSchema` porque ese enum lo consume `IIngresoEgreso.tipoDeteccion[]`), **`ResultadoDeteccionSchema`** (`Validada`/`No Reconocida`, solo para intentos), `identificador` (el crudo presentado: employeeNo/tarjeta/PIN — único dato del intento no reconocido), `modalidadAutenticacion` (espejo de `currentVerifyMode`; **ausente en terminal facial** hasta que se releven los modos con cara, pendiente de `credencial.ts`) y **`EventoOrigenDispositivoSchema`** (`major`/`minor` crudos, **siempre**, esté mapeado o no — es lo que vuelve accionable un `No Mapeado`) y **`IdentificacionDeteccionSchema`** (`idPermiso`/`nombre`/`unidadFuncional`, **snapshot** al momento de la detección: el `identificador` crudo no es legible porque en facial el `employeeNo` es el ObjectId del permiso, y va snapshot y no populate porque el Hub edge sirve plano y una detección es registro histórico — mismo criterio que `visitantesSnapshot`). `estadoCorrelacion` queda **AUSENTE** en las de terminal a propósito: el correlador filtra por `= 'Pendiente'`, así que el campo ausente las excluye por construcción y no duplica el `IIngresoEgreso` que ya crea el camino del terminal. Se persiste con `expireAt`/TTL. La configuración del `IDispositivoAcceso` decide si se materializa el `IIngresoEgreso`, **nunca** si se persiste la detección. |
| `dispositivo.ts` | `DispositivoSchema` / `IDispositivo`, `FormFactorDispositivoSchema` (+ `Cámara IP`/`NVR`/`XVR` de M1, + `Controlador de acceso`/`Controlador de I/O`/`Barrera` de D53), `ConfigDispositivoSchema` (+ `protocolo`/`rtspUriPlantilla`/`idPerfilCamara`/`canales`), `CapacidadesDispositivoSchema` (+ `deteccion`, + **`actuacion`**: `CapacidadesActuacionSchema` / `ComandoActuacionSchema` de D53 — salidas comandables, canales independientes, entradas de realimentación y comandos `pulso`/`mantenerAbierto`/`mantenerCerrado`/`detener`; se releva por sondeo del recurso, no por los flags `isSupport*`, y deprecia el booleano `aperturaComando`), `CapacidadesDeteccionSchema`, `ProtocoloDispositivoSchema`, `FuenteInferenciaSchema`, `CanalDispositivoSchema`. `capacidades.deteccion.identificacionRostro` gatea aprobado automático (decisión E). **`InventarioDispositivoSchema`** (owner edge, se pisa entero en cada reporte: `firmware`/`red`/`hora`/`ingesta`/`nube`/**`actuacion`** — la capacidad de actuación MEDIDA en el equipo (D53) vive acá y no en `capacidades.actuacion` porque `capacidades` también lo edita el operador y un reporte parcial del edge le pisaría el objeto entero; además así un equipo ya adoptado la consigue en el siguiente tick, sin re-adoptarlo. La capacidad EFECTIVA que valida acceso-api es lo declarado con fallback a lo medido, resuelto en la api y no persistido) y **`FirmwareDispositivoSchema`** (owner cloud, veredicto derivado del catálogo — `soporte`/`bloqueaEnrolamiento`). El edge lee el veredicto, no lo calcula. |
| `config-operacion-dispositivo.ts` | `ConfigOperacionDispositivoSchema` / `IConfigOperacionDispositivo` (D51) — configuración de OPERACIÓN del device (voz, textos en pantalla, apagado de pantalla, privacidad del cartel, imágenes por evento), **sparse a propósito**: campo ausente = no gestionado (el reconciliador no lo toca). Nombres propios, agnósticos de fabricante — el mapa a URIs ISAPI vive en el adapter del edge. Rangos declarados acá porque el `PUT` de ISAPI es todo-o-nada (un campo fuera de rango tumba el request completo). Además `ModoConfigDispositivoSchema` (**`Perfil` \| `Manual` \| `Sin gestionar`, excluyentes**: en `Perfil` el deseado sale entero del perfil y `configDeseada` va vacío; en `Manual` es al revés — `acceso-api` hace cumplir el invariante. Antes las dos capas se sumaban con el override pisando campo a campo, y un equipo podía dejar de seguir a su perfil sin decisión de nadie y sin síntoma: pasó en producción. Cloud-only, el edge recibe el deseado ya resuelto), `EstadoConfigDispositivoSchema` (Coincide/No coincide/Pendiente/No aplicable — `No aplicable` se muestra "Sin gestionar" en la UI, el valor del enum no se renombra porque vive en constantes Go del edge y en datos de producción), `DiffConfigDispositivoSchema` (`campo` dot-path + `esperado`/`real`/`recurso`) y `ConfiguracionReportadaDispositivoSchema` (bloque que reporta el edge: `real`, `soportados[]`/`noSoportados[]`, `diffs[]`, back-off). Alcance = F1 + **`reconocimiento` (3.73.0, GPE-461)**: `ConfigReconocimientoFacialSchema` con los 8 umbrales de coincidencia (identificación 1:N / verificación 1:1, con y sin barbijo, con buena luz y con poca luz) + `calidadMinima` / `cabeceoMaximoGrados` / `giroMaximoGrados` (encuadre); el mapa a `CardReaderCfg/1`, `IdentityTerminal.ecoMode` y `FaceCompareCond` vive en el edge, y sin declarar no se gestiona. Fuera: `maxDistance`, `liveDetLevelSet`, `MaskDetection`. El resto de F2 (puerta, planes horarios) se suma al implementarlo |
| `perfil-decodificacion.ts` | `PerfilDecodificacionSchema` / `IPerfilDecodificacion` (D66.4/D66.5, doc 53 §5.1) — cómo leer y aprovisionar un MODELO LoRaWAN: `decodificador` (familia Go del edge: `cjt188`/`hac-mlw`/`ml107a`/`t1000`/`nme`), `parametros`, `fPortDatos`, `version` (las mediciones guardan la que las produjo), `metodoClave` (`PorDispositivo`/`FijaPorModelo`/`DerivadaDeLote`) con `appKeyCifrada` o `lotes[]`, `lorawan` (clase, activación, macVersion, regParamsRevision → device profile de ChirpStack) y `factorDefault` de la asignación. Global (sin `idCliente`) o del cliente. Replicado al edge **sin** los campos cifrados |
| `plantilla-rtu.ts` | `PlantillaRtuSchema` / `IPlantillaRtu` (D72, doc 58 §3.2) — cómo está configurado un RTU de bombeo (Milesight UC300) y qué significa cada valor del F4: `canales[]` (canal 1-16, esclavo, dirección cruda documental, `conSigno`, `ambito` `Pozo`/`Bomba` + `numeroBomba`, `senales[]` en orden de registro con `clave`/`tipo` `TipoSenalBombeoSchema`/`divisor`/`unidad`/`acumuladorConVuelta`), `entradas[]` (DI1-4) y `comandos[]` (`ComandoPlantillaRtuSchema`: FC6/FC16 + registro + valores + `confirmacion` por señal, para el telecontrol por RS-485). Global (sin `idCliente`) o del cliente, `version` la sube acceso-api. `numeroBomba` obligatorio con ámbito `Bomba` lo valida acceso-api (sin `.refine`). Señales en la estación: `pozo.<clave>` / `b<n>.<clave>` (`prefijoSenalBombeo`). Cloud-only |
| `servidor-red-lorawan.ts` | `ServidorRedLorawanSchema` / `IServidorRedLorawan` (D74, doc 59) — network server LoRaWAN **ajeno** del cliente (hoy el ChirpStack v3 de Gas): `tipo` (`ChirpStackV3`/`ChirpStackV4`), `url`, `tokenCifrado` + `tieneToken` y `secretoIngestaCifrado` (nunca salen en un GET; el token llega en claro solo en el body, `token: null` lo borra), `integraciones[]` (lo que midió el reconciliador de acceso-api en la integración HTTP de cada application: se **suma** a la de Gas, nunca crea otra) y `diagnostico`. `UplinkExternoSchema` (uplink del NS ya normalizado al `up` de ChirpStack v4 — `EventoUplinkNormalizadoSchema` —, TTL `DIAS_RETENCION_UPLINK_EXTERNO` = 30, `_id` determinístico, cursor `recibidoEn`) y `PaginaUplinksExternosSchema` (lo que baja el edge por `/sync`). En el equipo: `conectividad.lora.red` (`Local`/`Externa`), `idServidorRed`, `comandadoPor` (`Coliving`/`Externo`, ausente = `Externo`). Acción `Hardware - Administrar servidores de red LoRaWAN`. Cloud-only |
| `estacion-bombeo.ts` | `EstacionBombeoSchema` / `IEstacionBombeo` (D72, doc 58 §3.3) — pozo + 1..N bombas, primera función de la categoría Mantenimiento. `idDispositivo` (RTU, `formFactor: RTU`), `idPlantillaRtu`, `intervaloReporteSegundos`, `pozo` (umbrales de nivel, `divisorNivel`), `bombas[]` (`BombaEstacionSchema`: `_id` estable, `numero`, `esclavoModbus`, **`fuenteMarcha`** = clave completa de la señal de marcha — Modbus del V20 o DI —, `entradaTestigo`, `telecontrol`). Calculados por la ingesta: `ultimoEstado` (`ValorEstadoBombeoSchema`: valor + `ok` (false = cacheado por el RTU) + `medidoEn`), `timestampUltimoReporte`, `conexion`, `discrepanciasPlantilla`, `alertasActivas` (F6). Cloud-only |
| `alerta-bombeo.ts` | `AlertaBombeoSchema` / `IAlertaBombeo` (D72 F6, doc 58 §6) — un episodio de alerta de una estación: `TipoAlertaBombeoSchema` (`NivelAlto`/`NivelBajo`/`FallaVariador`/`SinRespuesta`/`SinReportar`), `clave` estable de la condición (`nivel-alto`, `falla:<idBomba>`, `com:<idBomba>`, `com:pozo`, `sin-reportar`; una abierta por clave), `desde`/`hasta` (ausente = abierta), `valor`, `mensaje`, `notificadaEn`. La abre y cierra la ingesta de acceso-api sobre lecturas frescas; la estación guarda el resumen de las abiertas en `alertasActivas` (`AlertaActivaEstacionSchema`). Push `alerta_bombeo` (categoría silenciable). `ETIQUETA_TIPO_ALERTA_BOMBEO`. `hasta` es `nullish`: acceso-datos guarda `null` mientras está abierta (3.52.0). Cloud-only, sin TTL |
| `comando-bomba.ts` | `ComandoBombaSchema` / `IComandoBomba` (D72 F7, doc 58 §7) — una orden de telecontrol a una bomba por RS-485 (Modbus transparente del UC300). `EstadoComandoBombaSchema` `Pendiente` (lo crea acceso-api con la `trama` hex ya armada) → `Enviado` (el worker de bombeo lo publicó, QoS 0) → `Aceptado` (`accepted`: el variador contestó, no que ejecutó) → `Confirmado` (lectura fresca con `confirmacion.clave` = `valorEsperado`); terminales `Rechazado`/`Expirado`/`Fallido`. `enCurso` (uno por estación, índice único parcial en acceso-datos), `motivo` obligatorio, `solicitadoPor` snapshot. `PedidoComandoBombaSchema` es el body de `POST /estaciones-bombeo/:id/comandos`. `ESTADOS_COMANDO_EN_CURSO`, `ETIQUETA_ESTADO_COMANDO_BOMBA`. Cloud-only, sin TTL (auditoría) |
| `control-bombeo.ts` | Control automático de estaciones de bombeo por nivel (D79, doc 63, 3.66.0). `ControlEstacionBombeoSchema` (config en `IEstacionBombeo.control`, solo por `PUT /estaciones-bombeo/:id/control` con `Bombeo - Configurar control automático`, omitida del Create/Update genérico): `modo` `Manual`/`Basico`/`Avanzado`, `respaldo` («hombre muerto»: pulso de DO1/DO2 renovado; su contacto NC conmuta los V20 a CDS2 = boya con `P0811`), `basico` (arranque/parada comunes, Hz fijo, escalonado, mínimos), `avanzado` (`etapas[]` entrada/salida por cantidad de bombas, PI `kp`/`tiSegundos` sobre `nivelObjetivoM`, `hzMin` de autolimpieza/`hzMax`, retardos de entrada y salida, `rotacion` `PorCiclo`/`PorHorasMarcha`), `vaciado` periódico, `bombasFueraDeServicio`, límites de órdenes. `EstadoControlEstacionSchema` (`estadoControl`, lo escribe el worker: `modoEfectivo` `Automatico`/`Local`/`Manual`, etapa, Hz, líder, indisponibles), `OverrideControlBombaSchema` (`overridesControl`: una orden F7 suspende el automático de esa bomba). `EventoControlBombeoSchema` / `IEventoControlBombeo` (bitácora de transiciones, TTL `DIAS_RETENCION_EVENTO_CONTROL_BOMBEO` = 90). `validarControlBombeo` (reglas cruzadas, sin `.refine`, compartida api/web), `CONTROL_*_DEFAULTS`, `ERROR_SENSOR_NIVEL_M`, etiquetas. Alertas nuevas `NoSostieneNivel`/`BombaNoResponde`/`ControlEnLocal`. Cloud-only |
| `alumbrado.ts` | Alumbrado (D77, doc 61): luminarias con nodo LoRaWAN GPE. `SectorAlumbradoSchema` / `ISectorAlumbrado` (ÚNICO lugar de la config deseada: `ConfigSectorAlumbradoSchema` = modo `Astronomico`/`Fotocelula`, umbrales de luz, desfases, `frecReporteMin`, `dataRate`, ADR, dimmer y `CalendarioAlumbradoSchema` de ≤ 8 puntos `HH:MM` en pasos de 10 min; `habilitado: false` viaja como máscara 0; `version` la sube acceso-datos), `LuminariaSchema` / `ILuminaria` (activo: `identificacion` única por complejo, `idSector` opcional — sin sector no se reconcilia —, `ubicacion` + `ubicacionManual`, `potenciaNominalW`, `estadoOperativo`, `idDispositivo` espejo de la asignación destino `Luminaria`; `override` y `estadoConfig` los escribe el edge), `ComandoLuminariaSchema` / `IComandoLuminaria` (orden manual `Encender` %/`Apagar` a una luminaria o sector hasta `hasta` obligatorio ≤ `MAX_HORAS_COMANDO_LUMINARIA` = 72; `Vigente`/`Vencida`/`Cancelada`; body `PedidoComandoLuminariaSchema`). `validarConfigSectorAlumbrado` (reglas cruzadas, sin `.refine`), `estadoLuminaria()` (única implementación del estado para mostrar), `ETIQUETA_ALARMA_LUMINARIA`. Acciones `Alumbrado - *`, push `alerta_alumbrado`, `DashboardMantenimientoSchema.alumbrado` |
| `uso-alumbrado.ts` | Histórico de uso del alumbrado (D77, doc 61 §9, 3.63.0). `ResumenDiarioLuminariaSchema` / `IResumenDiarioLuminaria`: luminaria × día LOCAL, `_id` determinístico, lo arma un job horario de acceso-api desde `mediciones-dispositivo` (estado UL 101 + energía UL 102) y las alarmas. Todo lo que se agrega va como SUMA (segundos, W·s, %·s, Σ tensión + n) y los promedios salen al leer (`metricasUsoAlumbrado`). Horario contra la oscuridad esperada (`horaSol`, algoritmo del Almanac con el cenit 90.833 del firmware + desfases del sector; positivo = más tarde), anomalías encendida de día / apagada de noche con `TOLERANCIA_ANOMALIA_HORARIO_SEG`, tiempo bajo orden manual descontado. `AgregadoUsoAlumbradoSchema` (salida del `$group` de acceso-datos por `dia`/`luminaria`/`sector`/`total`), `UsoLuminariaSchema` (`GET /uso-alumbrado/luminarias/:id`) y `UsoAlumbradoComplejoSchema` (`GET /uso-alumbrado/complejo`). Constantes `TENSION_MIN/MAX_NORMAL_V`, `VIDA_UTIL_LED_HORAS`. Cloud-only, sin TTL |
| `reporte-bombeo.ts` | Series de bombeo (D72, doc 58 §3.4): `ReporteBombeoSchema` / `IReporteBombeo` (crudo, una fila por trama F2/F3/F4/F7, `_id` determinístico, `expireAt` `DIAS_RETENCION_REPORTE_BOMBEO` = 90, `hex`, `canales` escalados con `ok`, `horaCorregida` si el reloj del UC300 era implausible), `ResumenHorarioBombeoSchema` (estación × hora UTC: `senales` mín/máx/prom/último, `bombas[]` arranques/segundos de marcha y falla/energía, `segundosSinDato`) y `CicloBombaSchema` (arranque→parada, `inicioIncierto`/`finIncierto`). Los derivados los recalcula acceso-api desde el crudo. Cloud-only |
| `asignacion-dispositivo.ts` | `AsignacionDispositivoSchema` / `IAsignacionDispositivo` (D55 §4.6 generalizada por D66.4) — historial de dónde estuvo un dispositivo: `destino` `UnidadFuncional`/`Complejo` (medidor) o `Visita` (tracker, Etapa 7), `fechaDesde`/`fechaHasta`, y para medidores `servicio`, `lecturaInicial` (dial) + `odometroInicial` (contador del equipo) + `factor` + `estadoBaseline`, cierre con `lecturaFinal`/`odometroFinal`. Lectura de la UF = `lecturaInicial + (odometro − odometroInicial) × factor`. Una vigente por dispositivo. `CerrarAsignacionDispositivoSchema` es el body del retiro. Replicada al edge |
| `medicion-dispositivo.ts` | `MedicionDispositivoSchema` / `IMedicionDispositivo` (D55 §4.5 + D66 Etapa 3, doc 53 §4.2) — serie ESCALAR de un equipo LoRaWAN que produce la ingesta del edge (outbox `medicion-dispositivo`, append, `_id` determinístico **sin `fCnt`**: el EUW300 repite el frame con `fCnt` distinto; `expireAt` 90 días que fija el edge, molde `IDeteccion`). `MagnitudMedicionSchema` **cerrado** (espejo de las constantes `Magnitud*` del decodificador Go), `CalidadMedicionSchema` (`Valida`/`Centinela`/`FueraDeRango`/**`Sospechosa`** = fecha no confiable). Medidor eléctrico NME: `energiaAcumulada` (activa importada) + `energiaActivaExportada`, reactivas y `demandaMaxima*` (snapshots en W, sin deltas). **`MAGNITUDES_CONTADOR_SERVICIO`** (`volumenAcumulado`, `energiaAcumulada`): las magnitudes de las que salen la lectura del dial, la lectura base y el consumo — lo usan edge y api, no hardcodear una sola. Odómetro crudo en `valor` + `valorServicio` con la asignación vigente según `fechaDato`. `ProbarDecodificadorSchema` / `ResultadoProbadorSchema`: body y respuesta del probador (`POST /perfiles-decodificacion/probar`, RPC al edge). Cloud: TTL, sin cierre de período (eso es `IConsumoPeriodo`, Etapa 5) |
| `posicion-dispositivo.ts` | `PosicionDispositivoSchema` / `IPosicionDispositivo` (D54 + D66 Etapa 7, doc 38 §4.4) — posiciones de un tracker que produce la ingesta del edge (decodificador `t1000`, outbox `posicion-dispositivo`, append, `_id` determinístico, `expireAt` 90 días). `TipoPosicionSchema` (`GNSS` / `WiFi` / `BLE` / **`SinResolver`**: el equipo reportó sin coordenadas — escaneo sin solver o falla de posicionamiento; se guarda porque distingue "apagada" de "bajo techo"), `EstadoAtribucionPosicionSchema` (`Atribuida`/`SinAsignacion`/`Sospechosa`, por `fechaDato`), `EscaneoPosicionSchema` (tecnología + cantidad + mejor RSSI, **sin las MAC**: son de redes de terceros). Batería, temperatura y luz del mismo uplink van como mediciones. Acción `Hardware - Ver posición de dispositivo` |
| `tracker-visita.ts` | Etapa 7b de D66 (doc 38 §3 F3-F4): tarjetas GPS de visita en la garita. `EntregarTrackerSchema` / `DevolverTrackerSchema` / `NoDevueltaTrackerSchema` (bodies de `/trackers-visita/*`, que sirven el **edge y el cloud**: la garita entrega y recibe sin internet; rutas propias porque el ABM de medidores en `/asignaciones-dispositivo` es cloud-only) y `VerificacionDestinoSchema` (salida de `GET /trackers-visita/:id/verificacion-destino`, cloud: presencia en el polígono de la UF destino). Cada entrega es una `IAsignacionDispositivo` `destino: 'Visita'` con snapshot `idUnidadFuncionalDestino` + `idVehiculo`; una tarjeta por visita. La asignación pasó a `escrituraEdge: bridge` (subject `asignacion-dispositivo`). Acciones `Movimientos - Entregar y devolver dispositivos de seguimiento` y `Hardware - Ver recorrido histórico`. SOS de la tarjeta ⇒ `IEventoSeguridad` tipo `Panico` (`idAsignacion`, `idEventoVisita`, `ubicacion`) (3.36.0). **Una tarjeta por persona** (3.37.0): `idsEventosVisita` en la asignación, el body de entrega y el `Panico` (la persona que va a varias UF lleva una sola, asociada a todas; crece si declara otra UF ya adentro). La verificación es por visita (`destinos[]`, `VerificacionDestinoUFSchema`) y usa `MARGEN_LLEGADA_LOTE_METROS` (15) — la llegada/salida automática del recorrido usa el mismo y `MARGEN_SALIDA_LOTE_METROS` (30, dos posiciones seguidas). **7b.2 (3.38.0)**: `TrackerEnCursoSchema` (`GET /trackers-visita/posiciones`, edge y cloud), `MiVisitaConTrackerSchema` + `EstadoMiVisitaTrackerSchema` (`GET /trackers-visita/mis-visitas`, UF, acción `Visitas - Ver ubicación de mis visitas`) y `PosicionTrackerSchema`. Plano del complejo en `IComplejo.config.plano` (`PlanoComplejoSchema`: imagen en la carpeta `complejos` + 4 esquinas) |
| `consumo-diario.ts` | `ConsumoDiarioSchema` / `IConsumoDiario` (D66 Etapa 4, doc 53 §4.3) — consumo de un día por asignación de medidor, **sin TTL** (gráficos de más de 90 días). Lo calcula el edge desde el **odómetro crudo** + la asignación vigente (no desde `valorServicio`): corregir la lectura inicial o el factor recalcula todos los días. Día calendario del complejo; consumo = cierre del día − cierre del día anterior con dato (`diasSinDato` cuando un equipo no reportó). `CalidadConsumoDiarioSchema` (`Completo`/`Sospechoso`/`Discontinuidad`/`SinBaseline`): ante una lectura que baja o un baseline inusable el consumo queda `null`, no se inventa. `ResumenConsumoSchema` es la respuesta de `GET /consumos-diarios/resumen`: por UF + Σ unidades + medidor general (destino `Complejo`) + diferencia (pérdidas) + serie diaria. Acción `Servicios - Ver consumos de todas las UF` **"Mi consumo" (Etapa 6)**: `MisConsumosQuerySchema`/`MisConsumosSchema`/`MiMedidorSchema` (`GET /consumos-diarios/mios`, acción `Servicios - Ver mi consumo`) y `ALARMAS_MEDIDOR_RESIDENTE` (bits que disparan el push `alarma_medidor`). **Período por corte (3.59.0)**: `MisConsumosSchema.corte?` y `CorteConsumosSchema` (`GET /consumos-diarios/corte`, `{ corte \| null }`): con corte las vistas agrupan por período de facturación (período "YYYY-MM" = día `corte.dia` del mes anterior → `dia − 1` del mes, inclusive); sin corte, mes calendario |
| `exportar-consumos.ts` | `ExportarConsumosSchema` / `IExportarConsumos` (3.60.0): body de `POST /consumos-diarios/exportar` (acción `Servicios - Exportar consumos`), que devuelve un `.xlsx` armado en acceso-api con exceljs: hoja **Resumen** (una fila por UF, columnas por servicio), **una hoja por UF** (una fila por día) y anexos opcionales **Lecturas** (crudas del contador, 90 días de TTL; pide además `Hardware - Ver mediciones de dispositivo`) y **Cierres** (`IConsumoPeriodo`). Filtros: servicios, rango (≤ `MAX_DIAS_EXPORTAR_CONSUMOS`), UF, grupo de UF, solo con avisos, medidor general. Columnas elegibles por hoja (`Columna*ConsumoSchema`) con catálogos `COLUMNAS_EXPORTAR_*` (rótulo + default) que usa la web para los checkboxes |
| `config-servicios.ts` | `ConfigServiciosComplejoSchema` / `IConfigServiciosComplejo` (D66 Etapa 5, doc 53 §4.3) — 1 por complejo, lazy (patrón config-expensa). `corte` (`dia` 1-28 + `hora` local `HH:mm`; sin corte no corre el job de cierre), `sinLectura` (`PoliticaSinLecturaSchema`: `Estimar`/`Bloquear`/`Omitir`, se aplica al confirmar el cierre), `servicios[]` con `metodo` (`PrecioUnitario` \| `ProrrateoFactura`), `modoProrrateo` (`PrecioMedio` = monto ÷ consumo facturado × consumo de la UF, el resto es común \| `ProporcionalConsumo` = la factura entera según el consumo de cada UF), `tratamientoConsumoComun` (`Coeficiente`/`PartesIguales`/`AbsorbeComplejo`/`SoloInformar`, default `SoloInformar`; con tramos el común = general − Σ UF al precio del primer tramo), `tarifas[]` versionadas por `vigenteDesde` (solo `PrecioUnitario`: cargo fijo + tramos escalonados; se resuelve con el período del CONSUMO), `periodosPromedioEstimacion`, `incluirEnExpensas`. Cloud-only |
| `consumo-periodo.ts` | `CierreConsumoSchema` / `ICierreConsumo` (cabecera por complejo+período del corte, `Borrador`→`Confirmado`; la crea el job de acceso-api) + `ConsumoPeriodoSchema` / `IConsumoPeriodo` (una fila por asignación de UF × período, la **foto que se factura**: lecturas inicial/final, `consumo`, `OrigenConsumoPeriodoSchema` `Automatico`/`Manual`/`Estimado`/`Omitido`/`SinLectura`, `foto`, `discontinuidades`, `facturado`+`idExpensaUF` anti doble cobro; `destino` `Complejo` = fila del medidor general, sin UF y sin facturar; `montoProrrateo`/`consumoComun`/`montoComun` fijados al confirmar). El cierre guarda `servicios[]` (`ResumenServicioCierreSchema`: Σ UF, general, común, factura, precio medio, si el común se cobró) al confirmar. `LecturaManualConsumoSchema` (body de la lectura manual) y `DetalleConsumoItemExpensaSchema` (snapshot en el ítem `Consumo de servicio` de la expensa). La liquidación toma todo consumo confirmado y no facturado: el desfase consumo→expensa es libre. Cloud-only |
| `factura-servicio.ts` | `FacturaServicioSchema` / `IFacturaServicio` (D66 Etapa 5) — factura de la distribuidora para `ProrrateoFactura`: `monto`, `consumoFacturado` (obligatorio para `PrecioMedio`), `adjunto` (GCS privado), `distribuidora`/`numero`/`fechaEmision`, `desde`/`hasta` informativos. Se asigna a un cierre (`idCierre`), no por fechas (el período de la distribuidora no coincide con el corte); varias por cierre se suman. Solo con el cierre en Borrador (`Servicios - Cerrar período de consumos`). Cloud-only |
| `perfil-dispositivo.ts` | `PerfilDispositivoSchema` / `IPerfilDispositivo` (D51) — configuración de operación con nombre, reutilizable. Del cliente (opcionalmente acotada a un complejo), **no** catálogo curado por GPE como `IPerfilCamara`. `marca`/`modelo` acotan elegibilidad; `config` son los knobs que gobierna — **enteros**, sin mezclarse con configuración propia del equipo (modos excluyentes), que es lo que hace que cambiar el perfil mueva a todos sus terminales. **Cloud-only**: el edge recibe el deseado ya resuelto en el dispositivo, no el catálogo. NO declara `formFactor` (evita el ciclo de imports con `dispositivo.ts`, que importa este schema para el populate) |
| `dispositivo-acceso.ts` | `DispositivoAccesoSchema` / `IDispositivoAcceso`, `ComportamientoCredencialValidaSchema` (**`Aprobación Automática` | `Aprobación Manual`** — v3.0.0 renombró `Apertura Automática`: el campo decide sólo el estado del `IIngresoEgreso`, nunca si se acciona el fierro; eso sale de la actuación), `ComportamientoCredencialInvalidaSchema`, + (M4) `RolEnEventoSchema`, `ComportamientoDeteccionSchema`, `DisparoDeteccionSchema` (cadenas de detección). **`ActuadorDispositivoAccesoSchema` (D53, Capa 2)**: `RolActuacionSchema` (rol de ACTUACIÓN, distinto de `rolEnEvento` que es del plano evento), `ModoActuacionSchema` (`PulsoUnico`/`AbrirCerrar`/`AbrirCerrarStop`/`Mantenida`), mapeo a salidas físicas (`salidaAbrir`/`salidaCerrar`/`salidaDetener` — es lo que permite que un controlador de I/O maneje N barreras: N filas, cada una con su juego de salidas), tiempos (`pulsoMs`/`tiempoRecorridoSeg`/`autoCierreSeg`) y `FeedbackActuacionSchema` (`Ninguna`/`RelayDelActuador`/`SensorFisico` — qué está CABLEADO, no qué soporta el hardware). `modo` ⊆ `capacidades.actuacion.comandos`, validado cloud-side. **`ControlAperturaSchema` (`Dispositivo` | `Sistema`)**: quién abre en el flujo automático — `Dispositivo` = el equipo concede por su padrón y acciona su salida solo (lo que hace el HIK, medido), y el sistema no manda un pulso redundante; `Sistema` = la apertura la ordena el sistema (terminal que no acciona, actuador que es otro equipo, o validación que el device no puede hacer). Ausente ⇒ `Dispositivo`, para no cambiarle el comportamiento a una instalación andando. Ortogonal a la operatoria manual del guardia, que funciona siempre. **`aperturaConComando` ELIMINADO** en v3.0.0: la capacidad de comandar sale de `actuador` + capacidad efectiva |
| `actuacion.ts` | Contrato de **operación del actuador** (D53): `AccionActuacionSchema` (`abrir`/`cerrar`/`detener` — lo que ordena el operador, distinto del `ComandoActuacionSchema` que entiende el hardware), `OperarAccesoSchema` / `OperarAccesoResponseSchema` (body y resultado de `POST /accesos/:id/operar`; `resultado:'ok'` = el actuador aceptó la orden, **nunca** que el fierro se movió) y `ActuacionAccesoSchema` (respuesta de `GET /accesos/:id/actuacion`: todo lo que la UI necesita para pintar el control sin recalcular reglas). Constantes runtime **`ACCIONES_POR_MODO_ACTUACION`**, `COMANDOS_REQUERIDOS_POR_MODO` y `SALIDAS_REQUERIDAS_POR_MODO` — fuente única de las reglas: acceso-api rechaza la acción inválida y acceso-web arma los botones con lo mismo, la UI no reimplementa nada. Archivo propio (no `acceso.ts`) porque cruza las 3 capas y `dispositivo-acceso.ts` ya importa `AccesoSchema` para el populate — importarlo de vuelta armaría un ciclo |
| `evento-visita.ts` | `EventoVisitaSchema` / `IEventoVisita`, `RecurrenciaEventoVisitaSchema`, estados, aprobación. Campo `idTurno?` cuando el evento fue auto-generado desde un turno. `origen?` (`OrigenEventoVisitaSchema`: `Asistente`) cuando lo confirmó el residente desde una propuesta del asistente IA (D70) |
| `asistente.ts` | Asistente IA de ColivingApp (D70, doc 56), cloud-only. `ConversacionAsistenteSchema` / `IConversacionAsistente` (una por usuario+permiso) y `MensajeAsistenteSchema` / `IMensajeAsistente` (`rol` `Usuario`/`Asistente`, `texto`, `propuesta`, auditoría `tools[]`, tokens), ambas con `fechaExpiracion` (TTL `DIAS_RETENCION_ASISTENTE` = 30). El modelo nunca escribe: `PropuestaAsistenteSchema` (`tipo` `EventoVisita`, `estado` `Pendiente`/`Confirmada`/`Descartada`, `idResultado`) se ejecuta recién con `ConfirmarPropuestaAsistenteSchema`. `VisitantePropuestaAsistenteSchema` resuelve el visitante por `idVisitante`, por alta (`nombre`/`apellido`/`dni`) o con `candidatos` a elegir. `EnviarMensajeAsistenteSchema` es el body del chat. Habilitación en `IComplejo.config.asistente` (`ConfigAsistenteComplejoSchema`, en complejo.ts para no armar ciclo de imports), cupo default `MENSAJES_DIARIOS_ASISTENTE_DEFAULT`. **Acción por rol (3.72.0, D81)**: además del flag del complejo, el permiso necesita `Asistente - Usar asistente` (una sola acción para residente y personal; el nivel decide cuál ve). **Historial (3.45.0)**: varias conversaciones por permiso, `titulo` = primer mensaje recortado (`MAX_TITULO_CONVERSACION_ASISTENTE`); `EnviarMensajeAsistenteSchema.idConversacion` (ausente = nueva). **Logs de uso** `UsoAsistenteSchema` / `IUsoAsistente`: uno por turno, métricas sin vencimiento (`iteraciones[]` por request al modelo, `tools[]`, tokens, `costoUsd` estimado, `msTotal`/`msPrimerTexto`, `resultado` `ResultadoUsoAsistenteSchema`, desenlace de la `propuesta`) y datos personales (`texto`, `respuesta`, `tools[].input`) que acceso-api borra a `fechaExpiracionTexto` (30 días). Sobrevive al borrado de la conversación. `ResumenUsoAsistenteSchema`: totales por resultado, complejo y usuario. Solo soporte GPE. **Feedback (3.46.0)**: `FeedbackAsistenteSchema` (`valoracion` `Positiva`/`Negativa`, `motivos[]` rápidos de un 👎 `MotivoValoracionAsistenteSchema`, `comentario` ≤500) en el mensaje (la app lo muestra) y en el log de uso (el `comentario` vence con el texto); body `EnviarFeedbackAsistenteSchema` (`valoracion: null` quita el voto); `ResumenUsoAsistenteSchema.feedback`. **Turnos (3.47.0)**: `TipoPropuestaAsistenteSchema` suma `Turno` (`PropuestaTurnoAsistenteSchema`: slot libre — plantilla, modalidad, recurso, inicio/fin + nombres y costo para la tarjeta; al confirmar se crea la pre-reserva y la app abre el formulario de reserva) y `CancelacionTurno` (`PropuestaCancelacionTurnoAsistenteSchema`, con `cancelacionTardia`); respuesta de confirmar `ResultadoConfirmacionAsistenteSchema` (`tipo`, `idEventoVisita`/`idTurno`, `evento` por compatibilidad); el log suma `tipoPropuesta` + `idTurno`. **Gestión (3.48.0)**: tipos `AprobacionVisita` / `CancelacionVisita` (`ResumenVisitaAsistenteSchema`), `ModificacionVisita` (resumen + `nuevo` fechas/recurrencia) y `AutorizacionEgresoMenor` (salida de menor pendiente, D57); la decisión de aprobar/rechazar viaja en `ConfirmarPropuestaAsistenteSchema.aprobar` + `motivo` y queda en `propuesta.aprobada`; el log suma `idIngresoEgreso` |
| `ingreso-egreso.ts` | `IngresoEgresoSchema` / `IIngresoEgreso`, `VisitanteSnapshotSchema`, `VehiculoSnapshotSchema` (snapshot inmutable). `CategoriaIngresoEgresoSchema` enum: `Propietario` \| `Visita` \| `Administración` \| `Guardia` \| `Prestador de Servicio` \| `Mantenimiento`. Coherencia con `idPermiso.categoriaPermiso` validada en `acceso-api`. Entidad de alto volumen. **`conductor?`** (D69, `ConductorIngresoEgresoSchema`: `idVisitante` + `vencimientoLicencia` inmutable al momento del movimiento; server-managed, omitido de Create) y `LicenciaConductorIngresoSchema` (body extra del alta, lo extiende el DTO de acceso-api como `vinculos`). M2 (IA-video): `OrigenIngresoEgresoSchema` (`Terminal`/`Detección Video`/`Manual`, independiente de `aprobadoPor`) + `confianza`/`tipoDeteccion[]`/`idsDetecciones[]` para eventos de inferencia de video |
| `estadia.ts` | `EstadiaCalculadaSchema` / `IEstadiaCalculada`, `SujetoEstadiaSchema`, `PresenciaQuerySchema`, `EstadoPresenciaSchema`, constante `VENTANA_PRESENCIA_HORAS_DEFAULT` (D58, doc 45). **No es una entidad**: la estadía es el intervalo de permanencia **por sujeto** (tres visitantes que entran juntos y salen en dos tandas = 1 ingreso, 2 egresos, **3 estadías**; el movimiento es multi-sujeto por diseño, así que el par no se expresa con un puntero movimiento → movimiento). Se calcula plegando el stream de `IIngresoEgreso` y este archivo declara la forma de la respuesta de `GET /presencia` para que cloud (Mongo) y edge (Postgres) devuelvan lo mismo — el fold vive en un solo lugar por motor, antes estaba escrito dos veces en el front con reglas distintas. `idEventoVisita`/`idPermiso` **referencian** la autorización sin reemplazarla (un evento recurrente son N estadías; un propietario no tiene evento). Los movimientos van populados como `z.any()` (criterio de `vinculo-evento-ingreso.ts`) y el contenido **no** se denormaliza: la estadía es un índice. No hay estado `Vencida` porque sin materializar el fold no tiene dónde escribir un cierre por política. La entidad `IEstadia` persistida es el objetivo de la fase 3, y se crea recién cuando haya un consumidor que necesite el ancla (tracking D55, ANPR D56, reportes de permanencia). **`UltimoMovimientoPermisoSchema` / `IUltimoMovimientoPermiso`** es otra pregunta, no el fold: dónde quedó parado UN permiso (`dentro` + el movimiento que lo dejó así), **sin ventana** — lo consume la ficha de la unidad funcional, donde el último movimiento del integrante puede ser de hace un mes y "no figura" no puede leerse como "está afuera". El sujeto se mira desde los dos lados del movimiento (`idPermiso` y `idsPermisosAcompanantes`) |
| `paquete-firmware.ts` | `PaqueteFirmwareSchema` / `IPaqueteFirmware`, `VarianteFirmwareSchema`. Archivo de firmware subido por un admin, aplicable a los dispositivos de su modelo. `modelo` es **gate duro** del pre-flight (el binario equivocado es la causa dominante de brick); `version` es el criterio de éxito post-actualización. `archivo` = objectName del bucket **privado** (carpeta `firmware`); `sha256` lo calcula acceso-api y el edge lo revalida antes de mandarle nada al terminal. **`formatoArchivo`** (`dav` | `zip`) permite subir el ZIP tal como lo entrega el fabricante: pesa la mitad que el binario y evita descomprimir a mano (la herramienta estándar de macOS no maneja bien el anidado). Lo detecta acceso-api por los primeros bytes del objeto, no por la extensión; el edge extrae el `.dav` recursivamente después de verificar el hash de lo descargado. Cloud-only: el edge recibe una URL firmada dentro del comando, no el catálogo. |
| `permiso.ts` | `PermisoSchema` / `IPermiso` — discriminated union por `nivel`. Variantes Cliente/Complejo/Unidad Funcional. `CategoriaPermisoSchema` (`Propietario` \| `Administración` \| `Guardia` \| `Prestador de Servicio` \| `Mantenimiento` \| `Visitante`). `PermisoComplejoSchema.idsUnidadesFuncionales?` para Prestador. **`Visitante` (D63, doc 50)**: nivel Complejo, lo crea el sistema (nunca el ABM), uno por persona y complejo; acciones fijas `ACCIONES_PERMISO_VISITANTE` (rol.ts); `destinoVisitante?` (`DestinoVisitanteSchema`: eventos marcados + `hasta`) system-managed, omitido de Create/Update; en el movimiento cae en `Visita` |
| `solicitud-permiso.ts` | `SolicitudPermisoSchema` / `ISolicitudPermiso`, `EstadoSolicitudPermisoSchema` (Pendiente/Aprobada/Rechazada/Cancelada), `SolicitanteSolicitudPermisoSchema` (snapshot de datos del solicitante), `ResolucionSolicitudPermisoSchema`, `MetadataUbicacionSolicitudPermisoSchema`. Solicitud de acceso a una UF hecha por un usuario **sin permisos** desde dentro del polígono del complejo: `textoUnidadFuncional` es texto libre (el match a una UF real lo hace un admin al aprobar) y `ubicacion` (Point) es obligatoria — acceso-api resuelve `idComplejo`/`idCliente` por `$geoIntersects`, el cliente nunca los manda. Una sola Pendiente por (usuario, complejo). Cloud-only |
| `autorizacion-retiro.ts` | `AutorizacionRetiroSchema` / `IAutorizacionRetiro` (D64, doc 51) — autorización para que un **visitante** retire objetos de una UF al egresar. `InstanciaRetiroSchema` (`Previa` la carga la UF y nace `Aprobada` / `Garita` la pide el guardia y nace `Pendiente` / `Posterior` sobre un egreso ya registrado), `EstadoRetiroSchema` (Pendiente/Aprobada/Rechazada/Vencida/Utilizada/Anulada — `Vencida` solo `Garita` por `TIMEOUT_RETIRO_GARITA_MIN`; una `Previa` fuera de vigencia se evalúa al leer), `items[]`, `fotos[]` (≤ `MAX_FOTOS_RETIRO`, bucket privado), `usos[]` (`UsoRetiroSchema`: `idIngresoEgreso` + `via` `Garita`/`Automática` + verificación). **La relación con el movimiento vive en `usos`**, no en `IIngresoEgreso` (bidireccional edge↔cloud). Bodies de acción: `AprobacionRetiroSchema`, `AprobacionForzadaRetiroSchema`, `VerificarUsoRetiroSchema`, `AnularRetiroSchema`. `CreateAutorizacionRetiroSchema` suma `idIngresoEgreso?` (lo que pide una `Posterior`). Cloud-only |
| `recorrido-visitante.ts` | `RecorridoVisitanteSchema` / `IRecorridoVisitante` (D65, doc 52). Es la estadía en el complejo de un visitante con credencial que va a dos o más UF: del ingreso por cara (`idIngreso`, único) al egreso (`idEgreso`). Campos: `estado` `Activo`/`Cerrado` (a lo sumo un `Activo` por permiso), `idsEventosCandidatos` (lo que el edge vinculó al ingreso) y `paradas[]` (`ParadaRecorridoSchema`: evento + UF + `llegada`/`salida`; `motivoSalida` `OtraParada`/`TermineAca`/`Egreso`/`Vencimiento`; `fueraDeCandidatos` cuando el lote se marcó ya adentro y no tiene vínculo de garita; `origen` `Visitante`/`Tracker` y motivo `FueraDelLote` — la tarjeta GPS registra paradas, y abre el recorrido de una visita sin app: sin `idPermiso`, con `idAsignacion`). Las paradas son **declaradas** por el visitante, no son movimientos. Lo crea acceso-api cuando llega un `IIngresoEgreso.recorridoVisitante`. Contratos del portal en `portal-visitante.ts`: `MarcarParadaRecorridoSchema`, `LoteRecorridoSchema`, `RecorridoDeVisitanteSchema`. Push `visitor_arrived_uf`, que usa la preferencia `visitor_entry`, y `visitor_left_uf`, que usa `visitor_exit`. Las acciones son las del destino (`Visitante - Marcar destino`). Cloud-only. |
| `empleado.ts` | `EmpleadoSchema` / `IEmpleado` — nómina explícita del complejo. Vínculo **1:1** a un permiso de nivel Complejo (`idPermiso`, índice único en acceso-datos); la categoría vive en el permiso (populate). Campos RRHH `legajo?`/`puesto?`/`fechaIngreso?`/`fechaEgreso?`. Soft-archive (`activo`). Cloud-only, gestión web nivel Complejo. Acciones rol `Administración - Ver/Crear/Editar/Eliminar empleados` |
| `rol.ts` | `RolSchema` / `IRol` — discriminated union por `alcance`. `AccionesRolSchema` enumera todas las acciones del catálogo. D53 suma `Hardware - Operar acceso` (abrir/cerrar/detener, rutina del guardia) y `Hardware - Cambiar modo operativo del acceso` (liberar/bloquear, decisión de supervisión que persiste) — separadas de `Hardware - Apertura remota dispositivo`, que es comando directo al device para mantenimiento. **Toda acción nueva hay que agregarla a `acciones-grupos.ts` de `acceso-web` en el mismo ciclo, o queda en 403 permanente** |
| `unidad-funcional.ts` | `UnidadFuncionalSchema` / `IUnidadFuncional`. Campo `imagenes?: string[]` con objectNames GCS (hasta 10 por UF, bucket público, carpeta `unidades-funcionales`). Atributos de expensas: `superficie?` (m²), `coeficiente?` (% de copropiedad, base del prorrateo), `facturableExpensas?` (default por `tipo`: Privada=true, Común=false) |
| `usuario.ts` | `UsuarioSchema` / `IUsuario`, `DatosPersonalesSchema` |
| `vehiculo.ts` | `VehiculoSchema` / `IVehiculo`, `DatosVehiculoSchema`. Campos `activo?: boolean` + `idPermisoCreador?: string` (soft-archive — índice único parcial sobre patente filtra por `activo: true`). Omitidos de Create/Update — los inyecta `acceso-api` |
| `mascota.ts` | `MascotaSchema` / `IMascota`, `VacunaMascotaSchema` / `IVacunaMascota` (subdoc `_id:true`: tipo/fechaAplicacion/fechaVencimiento?/veterinario?/comprobante?), enums `EspecieMascotaSchema` (Perro/Gato/Otro), `SexoMascotaSchema`, `EstadoMascotaSchema` (Activa/Fallecida/Retirada). Catálogo por UF estilo `IVehiculo`: tenancy + soft-archive (`activo`+`idPermisoCreador`, índice único parcial microchip por complejo). `fotos?: string[]` GCS carpeta `mascotas`. Cloud-only **con** cara mobile UF. Acciones `Mascotas - Ver/Crear/Editar/Eliminar` |
| `vinculo-vehiculo.ts` | `VinculoVehiculoSchema` / `IVinculoVehiculo` |
| `vinculo-evento-ingreso.ts` | `VinculoEventoIngresoSchema` / `IVinculoEventoIngreso` |
| `visitante.ts` | `VisitanteSchema` / `IVisitante`. Campos `activo?: boolean` + `idPermisoCreador?: string` (soft-archive — índices únicos parciales sobre teléfono/DNI filtran por `activo: true` **+ `ambito='UnidadFuncional'`**). Omitidos de Create/Update — los inyecta `acceso-api`. **`ambito: VisitanteAmbitoSchema` (`'UnidadFuncional' \| 'Complejo'`, default UF)** — modelo híbrido: privado de UF (requiere `idUnidadFuncional`) vs global del complejo (sin UF, seleccionable por todas las UF; DNI obligatorio = clave de dedup, índice único `(idComplejo, dni)` filtrado `ambito='Complejo'` en acceso-datos). **`descripcion?: string`** (detalle/comentario libre, ej. "Jardinero", sobre todo globales). `ambito`/`descripcion` SÍ van en Create/Update (web los manda; acceso-api valida "UF requerida si ámbito UF"). Campos `validadoPorInvitado?: boolean` + `fechaUltimaValidacionInvitado?: string` (el invitado completó sus datos vía link público — ver `invitacion-visita.ts`); omitidos de Create/Update, los setea el endpoint público. **`idPermisoVisitante?`** (D63): permiso `Visitante` de la persona; los privados de cada UF que la invitan apuntan al mismo, por DNI; omitido de Create/Update. **`licenciaConducir?`** (D69, `LicenciaConducirSchema`: `vencimiento` `YYYY-MM-DD` + quién/cuándo la cargó): system-managed, omitida de Create/Update — la escribe el alta del movimiento (`licenciaConductor`) y acceso-api/edge la copian a todos los visitantes activos del complejo con el mismo DNI. **No** va en `datosPersonales` porque los PUT del visitante reemplazan ese subdocumento entero. `estadoLicenciaConducir(vencimiento, hoy)` → `Vigente`/`Por vencer` (≤ `DIAS_AVISO_VENCIMIENTO_LICENCIA`)/`Vencida`; `hoy` lo arma el llamador en la zona del complejo |
| `portal-visitante.ts` | Contratos de `/portal-visitante/*` (D63, doc 50): `ReclamarPermisoVisitanteSchema` (token del link + DNI), `VisitaDeVisitanteSchema` (visita recurrente como la ve el visitante: número de UF, quién invitó, `enHorario`, `marcada`), `MarcarDestinoVisitanteSchema`, `LugarFacialSchema` (`min(capacidad)` de los terminales faciales − caras no revocadas), `CargarMiCredencialVisitanteSchema`, `CargarCredencialVisitantePorGuardiaSchema` |
| `invitacion-visita.ts` | Contratos del **link público de invitación de visita**. `INVITACION_VISITA_SCOPE` (`'completar-datos-visitante'`), `InvitacionVisitaClaimsSchema` / `IInvitacionVisitaClaims` (claims del JWT firmado stateless: `idVisitante`+`idEvento`+`scope`; acceso-api lo firma con `INVITACION_JWT_SECRET` y `INVITACION_TTL` propios), `InvitacionVisitaPublicaSchema` / `IInvitacionVisitaPublica` (respuesta `GET /invitaciones-visita/:token` — subset seguro: prefill `datosPersonales` + contexto del evento/complejo, sin tenancy), `CompletarInvitacionVisitaSchema` / `ICompletarInvitacionVisita` (cuerpo del `PUT` — `DatosPersonalesSchema` sin `telefono` (bloqueado) ni `foto` (va por multipart, upload server-side)). Flujo opcional, no bloqueante |
| `publicacion.ts` | `PublicacionSchema` / `IPublicacion`, `BloqueSchema`, enums (`TipoBloqueSchema`, `CategoriaPublicacionSchema`, `EstadoPublicacionSchema`) |
| `device-token.ts` | `DeviceTokenSchema` / `IDeviceToken`, `DevicePlatformSchema` |
| `canal-notificacion.ts` | `CanalNotificacionSchema` (`emergencia`, `operacion`, `urgente_vecino`, `vecino`), `CANALES_NOTIFICACION` (id del canal Android, `interruption-level` iOS, sonido), `TipoPushSchema` (todos los `data.type` que emite acceso-api), `TIPOS_PUSH_URGENTES`, `canalNotificacion(audiencia, tipo, data)`. **La audiencia la decide el nivel del permiso destinatario** (Complejo = `personal`, UF o sin permiso = `vecino`), no el tipo — `ticket_mensaje` va a los dos. La urgencia la decide el tipo. Cambiar sonido o importancia de un canal exige `idCanalAndroid` nuevo (Android no deja cambiarlos una vez creado). `emergencia` usa `time-sensitive` hasta tener el entitlement de critical alerts de Apple. `CATEGORIAS_NOTIFICACION_OBLIGATORIAS` suma `seguridad_evento` y `ticket_emergencia_recibido` (3.18.0) |
| `notificacion-preferencias.ts` | `NotificacionPreferenciasSchema` / `INotificacionPreferencias`, `CategoriaNotificacionSchema`, `CategoriasNotificacionMapSchema`, `CATEGORIAS_NOTIFICACION`, `NOTIF_PREFERENCIAS_DEFAULT`. Categorías de turnos: `turno_reservado`, `turno_pendiente_aprobacion`, `turno_aprobado`, `turno_rechazado`, `turno_cancelado`. Categorías de tickets para atendedores nivel Complejo: `ticket_emergencia_recibido` (guardia), `ticket_solicitud_recibido` (administración, cubre Solicitud + Reclamo). Categorías de encuestas para UF: `encuesta_abierta`, `encuesta_recordatorio`, `encuesta_cerrada`. Categorías de infracciones para UF: `multa_emitida`, `infraccion_emitida` (un toggle por entidad; cada uno cubre emisión Y anulación — el `data.type` del push distingue `multa_emitida`/`multa_anulada`/`infraccion_emitida`/`infraccion_anulada`). Categorías de obras: `obra_solicitud` (atendedores Complejo con `Obras - Revisar obras`: presentada + doc cargada), `obra_estado` (UF: aprobada/rechazada/suspendida/reanudada/finalizada/anulada), `obra_seguimiento` (UF: pedido de documentación, documento observado, inspecciones) — el `data.type` distingue el evento concreto. Recordatorio para UF: `credencial_recordatorio` (job diario de acceso-api a las 13 h ART; cada permiso lo recibe cada 2 días mientras no tenga credencial Facial y su complejo tenga un terminal facial habilitado) (3.19.0). Expensas para UF: `expensa_emitida` (acceso-api al emitir la liquidación, a los permisos UF con `Expensas - Ver mis expensas`; `data.idExpensaUF` abre ese recibo) (3.35.0). **`CategoriasMap` en `acceso-datos` debe declarar TODAS las keys del enum** (Mongoose strict dropea las no declaradas → el toggle de apagado no persistiría) |
| `boton-ticket.ts` | `BotonTicketSchema` / `IBotonTicket`, `ConfigBotonTicketSchema`. Campo discriminante `categoria: CategoriaTicket` (`Emergencia` \| `Solicitud` \| `Reclamo`) define el **lugar** de atención. **`atendidoPor: ICategoriaPermiso[]`** define **quién** atiende (configurable; default por categoría en acceso-api: Emergencia→[Guardia], Solicitud/Reclamo→[Administración]). Config incluye `permiteImagenes` y `requiereDentroDelComplejo` (geofence per-botón). `categoria` inmutable post-creación |
| `config-botones-ticket-complejo.ts` | `ConfigBotonesTicketComplejoSchema` / `IConfigBotonesTicketComplejo` — uno por complejo; `idsBotones[]` define orden mobile (cubre las 3 categorías en una sola grilla) |
| `ticket.ts` | `TicketSchema` / `ITicket`, `CategoriaTicketSchema` (`Emergencia` \| `Solicitud` \| `Reclamo`), `EstadoTicketSchema` (`Pendiente` \| `EnAtencion` \| `Resuelta` \| `Descartada`), `UbicacionTicketSchema`, `BotonTicketSnapshotSchema` (snapshot inmutable del botón con `categoria` denormalizada). `ITicket.categoria` denormalizada desde el botón al crear. **Botón BLE (D78, 3.64.0)**: `origen` (`App`/`BotonBle`), `idDispositivoBle`, `escuchas[]` (`EscuchaTicketSchema`, una por luminaria), `pulsaciones`, `fechaPulsacion`, `recibidaConDemora`, `botonSinAsignar` — los escribe acceso-api, omitidos de Create; un abierto (`ESTADOS_TICKET_ABIERTO`) por botón. El botón es `IDispositivo` `Botón BLE` / clase `BLE` / `mac` + `telemetriaBle`, asignado con destino `Permiso` (`idPermiso`); el edge emite `IEventoDispositivo` `panicoBle` (`detalle.botonBle`). `IConfigBotonesTicketComplejo.idBotonBle` elige el snapshot. Acción `Alumbrado - Administrar botones BLE` |
| `interaccion-ticket.ts` | `InteraccionTicketSchema` / `IInteraccionTicket`, `TipoInteraccionTicketSchema`, `AccionExternaTicketSchema`. Tipo `Comentario` con texto libre — usado para registrar acción en solicitudes/reclamos (admin) |
| `mensaje-ticket.ts` | `MensajeTicketSchema` / `IMensajeTicket` |
| `contacto-usuario.ts` | `ContactoUsuarioSchema` / `IContactoUsuario`, `EstadoContactoUsuarioSchema` |
| `preferencias-contactos.ts` | `PreferenciasContactosSchema` / `IPreferenciasContactos`, `PREFERENCIAS_CONTACTOS_DEFAULT` |
| `dashboard.ts` | `DashboardComplejoSchema` / `IDashboardComplejo`, `DashboardMantenimientoSchema` / `IDashboardMantenimiento` (`tipo: 'mantenimiento'`, permiso Complejo + categoría Mantenimiento: `tickets` por `atendidoPor`, `bombeo` estaciones+alertas abiertas, `personal` adentro; cada bloque `null` sin la acción que lo habilita — Obras no va, es de Administración) (3.53.0), `DashboardUFSchema` / `IDashboardUF`, `DashboardClienteSchema` / `IDashboardCliente`, `DashboardProveedorSchema` / `IDashboardProveedor`. Dos ejes ortogonales sobre la misma UF del mapa: `CoberturaUFMapaSchema` (vinculación + facial) y `DashboardComplejoPresenciaSchema` + `residentesUF`/`residentesAdentro` (quién está adentro, plegando estadías D58 — con gate `soportaPresencia` porque sin control de egreso la estadía no cierra nunca). `movimientos.personasDentroEstimado` queda deprecado: cortaba a medianoche |
| `tipo-actividad.ts` | `TipoActividadSchema` / `ITipoActividad` — catálogo de actividades por complejo (Tenis, Padel, Pileta, SUM…). Asocia un set de UFs Común como recursos. Campos: `nombre`, `descripcion`, `icono` (Material Symbol), `color`, `idsUnidadesFuncionales[]` |
| `plantilla-turno.ts` | `PlantillaTurnoSchema` / `IPlantillaTurno`, `ModalidadTurnoSchema`, `HorarioPlantillaSchema`. Define cómo se reserva: recursos (subset del tipo), modalidades (variantes c/ duración + cupo), horarios cortados por día, cupos por UF, anticipación, cancelación, no-show, datos participantes, max invitados. **Tarifas por tipo de día (3.68.0, GPE-95)**: `tarifas[]` (`TarifaPlantillaTurnoSchema`: `diasSemana` 0-6, `aplicaFeriados`, `costosModalidades[]` override de `costo`/`costoLuz` por `idModalidad`, `escalonesInvitados[]` = `EscalonInvitadosSchema` `{cantidad, precioTotal}` TOTAL por N invitados). Resolución (acceso-api `tarifa.helper.ts`): feriado → tarifa con `aplicaFeriados`; si no, la que incluye el día de la semana; si no, precios base. Invitados: escalón exacto; por encima del último (o entre escalones) = escalón inferior + extras × el unitario más barato de la escala; sin escalones = n × `costoPorInvitado` |
| `turno.ts` | `TurnoSchema` / `ITurno`, `EstadoTurnoSchema`, `EstadoAprobacionTurnoSchema`, `ParticipantePropietarioTurnoSchema`, `ParticipanteInvitadoTurnoSchema`, `PlantillaTurnoSnapshotSchema`, `RecurrenciaTurnoSchema`. **Populates pesados (`plantilla`, `permiso`, etc.) declarados como `z.any()`** para no inflar inferencia TS7056. Campo `idEventoVisita?` para link al evento auto-generado al aprobar. Cargos a expensas: `costoTotal` (ya existente) + `facturado?` / `idExpensaUF?` (los setea acceso-api al liquidar; evitan doble facturación). `tarifaAplicada?` (`idTarifa`/`nombre`/`esFeriado`/`nombreFeriado`, snapshot de la tarifa con que se cotizó). `CotizacionTurnoSchema` / `ICotizacionTurno` = respuesta de `GET /turnos/cotizacion` (costo base, luz, total de invitados 1..`MAX_COTIZACION_INVITADOS`) |
| `feriado.ts` | `FeriadoSchema` / `IFeriado` (3.68.0, GPE-95) — feriado por complejo: `fecha` `YYYY-MM-DD` (día local, único por complejo), `nombre`, `origen` (`Nacional` importado de argentinadatos.com / `Complejo` carga manual). `ImportarFeriadosNacionalesSchema` `{anio}` y `ResultadoImportarFeriadosSchema`. Acciones `Turnos - Ver/Crear/Editar/Eliminar feriados`. Cloud-only |
| `bloqueo-turnos.ts` | `BloqueoTurnosSchema` / `IBloqueoTurnos` — bloquea recursos en un rango horario (mantenimiento, eventos privados, feriados) |
| `config-expensa.ts` | `ConfigExpensaComplejoSchema` / `IConfigExpensaComplejo` — config de cálculo de expensas (1 por complejo, lazy create). `conceptos: IConceptoExpensa[]` (rubros con `metodo`: Fijo igual / Fijo por coeficiente / Prorrateo por coeficiente / Prorrateo por superficie / Fijo + variable por superficie) + `mora` (`IMoraConfig`: `tasas: ITasaMora[]` versionadas por período `vigenteDesde`, `tipoInteres` Simple/Compuesto, `base`, `diasGracia`). Cloud-only |
| `liquidacion-expensa.ts` | `LiquidacionExpensaSchema` / `ILiquidacionExpensa` — cabecera por (complejo, período `"YYYY-MM"`). `EstadoLiquidacionExpensaSchema` (Borrador/Emitida/Cerrada). `conceptosSnapshot` + `moraSnapshot` inmutables tras emitir. Índice único `(idComplejo, periodo)` |
| `expensa-unidad-funcional.ts` | `ExpensaUnidadFuncionalSchema` / `IExpensaUnidadFuncional` — recibo/cuenta por UF+período. `items: IItemExpensa[]` (`TipoItemExpensaSchema`: Concepto/Cargo turno/Saldo anterior/Interés/Ajuste), `ufSnapshot` inmutable, `estadoPago` (Pendiente/Parcial/Pagada), `montoPagado` denormalizado. Alto volumen — sin caché completa |
| `pago.ts` | `PagoSchema` / `IPago` — registro de pago genérico (sin pasarela). Discriminante `TipoPagoSchema` (`Expensa` \| `Multa`) + ref polimórfica (`idExpensaUF` para expensas, `idMulta` para multas cobradas aparte). `MedioPagoSchema` (Efectivo/Transferencia/Débito/Cheque/Otro). Soporta pagos parciales; acceso-api recalcula `montoPagado`/`estadoPago` del cargo al crear/borrar. El complejo configura por multa si se paga con la expensa (ítem, `tipo='Expensa'`) o aparte (`tipo='Multa'`) — la misma entidad sirve para ambos |
| `infraccion-multa-base.ts` | `InfraccionMultaBaseFields` (objeto de campos spreadeado en Multa+Infracción), `InfraccionMultaBaseOmit`, `OrigenInfraccionMultaSchema` (`Permiso` \| `Dispositivo`). Campos comunes: UF multada, numero correlativo, origen, idPermisoCreador/idDispositivo, titulo, detalles, imagenes (GCS), articuloReglamento (texto libre), anulación, **`idMascota?`** (pre-horneado para Fase 2 — multa/infracción asociada a una mascota; + populate `mascota?`), **`idObra?`** (módulo Obras — multa/infracción asociada a una obra, incl. apercibimiento automático por plazo vencido; + populate `obra?` como `z.any()`) |
| `obra.ts` | `ObraSchema` / `IObra` — obra en una UF (módulo Obras, doc 35 / D47). **Una sola entidad solicitud+ejecución**, `EstadoObraSchema` (Borrador/Presentada/En revisión/Documentación pendiente/Aprobada/En ejecución/Suspendida/Finalizada/Rechazada/Anulada — "Vencida" se deriva), `TipoObraSchema` (8 tipos), `numero` correlativo al presentar, subdocs `profesional`/`constructora`, `idsVisitantes` (personal = catálogo UF) + `idsVehiculos` + `idEventoVisita` (evento recurrente auto-generado al aprobar), **`derechoConstruccion: ITramoDerechoConstruccion[]`** (tarifa mensual versionada, patrón ITasaMora) + `periodosFacturados[]` (anti-doble-cobro recurrente), `etapas[]` (subdoc `_id:true` con `inspecciones[]` — Fase 2), `idInfraccionVencimiento?`. Create omite todo lo server-managed (transiciones por endpoints de acción). Cloud-only |
| `documento-obra.ts` | `DocumentoObraSchema` / `IDocumentoObra` — documento adjunto de obra. `TipoDocumentoObraSchema` (Planos/Memoria/ART/F931/etc., 10 tipos), `archivo` objectName GCS **privado** carpeta `obras/<idObra>`, **versionado por (idObra, tipo)** (`version`+`vigente`, acceso-api desmarca la anterior), `estadoValidacion` (Pendiente/Aprobado/Observado) + `observacion` del revisor. PDF + imágenes |
| `revision-obra.ts` | `RevisionObraSchema` / `IRevisionObra` — bitácora append-only de la obra (patrón interacción-ticket). `TipoRevisionObraSchema` (Cambio de estado/Observación/Pedido de documentación/Documentación cargada/Inspección/Comentario), `estadoAnterior`/`estadoNuevo`, `tiposDocumentoSolicitados[]`. Toda transición la escribe acceso-api acá |
| `config-obra.ts` | `ConfigObraComplejoSchema` / `IConfigObraComplejo` — config Obras por complejo (1/complejo, lazy, patrón config-multa). Defaults de aprobación (`derechoConstruccionMensualDefault`/`costoReinspeccion`/`plazoMaximoDiasDefault`/`montoGarantiaDefault`), `documentacionRequerida[]` (checklist **informativo** por tipo de obra, sin bloqueo), `horariosTrabajo` (default recurrencia del evento de acceso), `textoReglamento`. Endpoints `GET/PUT /config-obra/by-complejo/:idComplejo` |
| `multa.ts` | `MultaSchema` / `IMulta`, `EstadoMultaSchema` (Borrador/Emitida/Pagada/Liquidada/Anulada — "Vencida" NO es estado, se deriva de fechaVencimiento+estadoPago), `FormaCobroMultaSchema` (`Liquidar con expensa` \| `Pago aparte`). Liquidada = entró en una liquidación (`facturada`+`idExpensaUF`, patrón turno). Pago aparte: `estadoPago`/`montoPagado`/`recargoMora`/`totalAdeudado`. `idInfraccion?` (escaló desde). Cloud-only |
| `infraccion.ts` | `InfraccionSchema` / `IInfraccion`, `EstadoInfraccionSchema` (Borrador/Emitida/Anulada/Escalada). Apercibimiento **sin monto** — no se paga ni liquida. `idMulta?` (multa a la que escaló). Entidad separada de Multa a propósito (la lógica financiera no la ve) |
| `config-multa.ts` | `ConfigMultaComplejoSchema` / `IConfigMultaComplejo` — config de multas por complejo (1/complejo, lazy). Hoy solo `mora` (reusa `MoraConfigSchema` de config-expensa) aplicada a multas `Pago aparte` vencidas. Endpoints `GET/PUT /config-multa/by-complejo/:idComplejo`. Cloud-only |
| `proveedor.ts` | `ProveedorSchema` / `IProveedor` (módulo Egresos) — catálogo de proveedores por complejo. `razonSocial`, `cuit?`, `idCategoria?`, `condicionIva?` (`CondicionIvaSchema`), contacto. **Soft-archive** (`activo`+`idPermisoCreador`, índice único parcial `(idComplejo,cuit)` filtrado `activo:true`). Sin caché Redis. Cloud-only. (Nombre "Proveedor" solapa con nivel global GPE / `Prestador de Servicio` — namespaces distintos.) |
| `config-egreso.ts` | `ConfigEgresoComplejoSchema` / `IConfigEgresoComplejo` — config de egresos por complejo (1/complejo, lazy). `categorias: ICategoriaGasto[]` (subdoc `{nombre, tipo: TipoGastoSchema Ordinario/Extraordinario, montoPresupuestado?, habilitado?}`) + `fondoReserva?` (reservado). Endpoints `GET/PUT /config-egreso/by-complejo/:idComplejo`. `TipoGastoSchema` se exporta acá. Cloud-only |
| `gasto.ts` | `GastoSchema` / `IGasto` — gasto/egreso del complejo (**sin idUnidadFuncional**). `idProveedor?` **opcional** + `proveedorSnapshot?`, `idCategoria?`+`categoriaSnapshot?`, `tipoGasto`, `periodo "YYYY-MM"`, `monto`, `fechaGasto`/`fechaVencimiento?`, `estadoPago` (reusa `EstadoPagoExpensaSchema`)/`montoPagado`/`totalAdeudado` (mantiene acceso-api), `comprobantes?:string[]` (GCS, `<app-image-uploader multiple>`), `numero?` correlativo opcional, `recurrenteOrigen?` (reservado). Snapshots inmutables. Sin caché Redis. Cloud-only |
| `pago-egreso.ts` | `PagoEgresoSchema` / `IPagoEgreso` — pago a proveedor (**salida**, espejo de `IPago`). `idGasto`, `idProveedor?`, `monto`, `fecha`, `periodo`, `medio` (reusa `MedioPagoSchema`). Sin `idUnidadFuncional`. Parciales; acceso-api recalcula `montoPagado`/`estadoPago` del gasto. Separado del `IPago` genérico a propósito (no mezclar entradas/salidas). Cloud-only |
| `balance.ts` | `BalancePeriodoSchema` / `IBalancePeriodo` — **output-only**, cruce ingresos vs egresos por período (agregación read-time, sin entidad). `caja` (`IPago` vs `IPagoEgreso`), `devengado` (liquidado vs gastos), `presupuesto` (vs real por categoría), desgloses. Cloud-only |
| `grupo-unidad-funcional.ts` | `GrupoUnidadFuncionalSchema` / `IGrupoUnidadFuncional` — catálogo de grupos de UFs por complejo (cualquier tipo UF). Usado pa targeting de encuestas (alcance "Grupo"). Cache Redis completa. Acciones rol `Administración - Ver/Crear/Editar/Eliminar grupos UF` |
| `encuesta.ts` | `EncuestaSchema` / `IEncuesta`, `PreguntaEncuestaSchema` (embedded, hasta 50), `OpcionPreguntaEncuestaSchema` (embedded, hasta 20 por pregunta). Enums display-ready: `EstadoEncuestaSchema` (`Borrador`/`Abierta`/`Cerrada`), `AlcanceEncuestaSchema` (`Todas las UF`/`Grupo`), `SujetoRespuestaEncuestaSchema` (`Por permiso`/`Por UF`), `TipoPreguntaEncuestaSchema` (`Opción única`/`Opción múltiple`/`Escala`/`Texto libre`). Flags: `anonima` (render-only, DB persiste idPermiso+idUF), `permiteModificarRespuesta`, `resultadosVisiblesUF`, `obligatoria`, `recordatorioAntesDeCierreHs?`. Counter denormalizado `totalRespuestas`. Constantes `MAX_PREGUNTAS_ENCUESTA=50`, `MAX_OPCIONES_PREGUNTA=20`, `MAX_TEXTO_LIBRE_CHARS=2000` |
| `respuesta-encuesta.ts` | `RespuestaEncuestaSchema` / `IRespuestaEncuesta`, `RespuestaPreguntaSchema` (polimórfica por tipo: `idOpcion` / `idsOpciones[]` / `valorEscala` / `texto`). Siempre persiste `idPermiso` + `idUnidadFuncional` (anti-duplicación + auditoría) — `anonima` solo oculta en UI |
| `protocolo.ts` | `ProtocoloSchema` / `IProtocolo` — guía operativa configurable por complejo (catálogo N/complejo, NO singleton). **Combina** (todos opcionales) `descripcion` (texto plano), `archivo`+`archivoMeta` (PDF privado GCS `protocolos/<idComplejo>`, 1/protocolo) y `pasos[]` (`PasoProtocoloSchema` subdoc `_id:true`: `orden`/`titulo`/`descripcion?`/`obligatorio?`/`requiereComentario?`/`requiereFoto?`, max `MAX_PASOS_PROTOCOLO=50`, patrón `encuesta.preguntas`). `auditable` gatea si la ejecución se persiste (`IEjecucionProtocolo`) o es solo guía visual. `bloqueaCierre` (default off): obligatorios incompletos bloquean cierre del evento. **Asociación polimórfica** `aplicaA: AplicaAProtocoloSchema` (discriminated `tipo`: `Generico` \| `BotonTicket{idBoton}` \| `CategoriaTicket{categoria}` \| `IngresoEgreso{categoria}`), un solo target. `activo` filtra en `/protocolos/aplicables`. Cloud + mobile |
| `ejecucion-protocolo.ts` | `EjecucionProtocoloSchema` / `IEjecucionProtocolo` — traza de ejecución (solo si `protocolo.auditable`). `protocoloSnapshot` (`ProtocoloSnapshotSchema` = `pick` de nombre/descripcion/pasos/archivo/bloqueaCierre) congelado al iniciar → resuelve versionado sin versionar (patrón `botonSnapshot`). `origen: OrigenEjecucionProtocoloSchema` (discriminated `tipo`: `Ticket{idTicket}` \| `IngresoEgreso{idIngresoEgreso}` \| `Generico`). `EstadoEjecucionProtocoloSchema` (EnCurso/Completada/Abandonada). `pasos: PasoEjecutadoSchema[]` (`idPaso`+`titulo` snapshot, `completado`/`fechaCompletado`/`idPermiso`/`comentario`/`foto?` objectName). `idPermiso` = operador |

---

## Tipos utilitarios (`src/auxiliares/`)

### Catálogo de firmware (`auxiliares/firmware.ts`)

`CATALOGO_FIRMWARE` declara, por modelo, la `minimaSoportada` y la `minimaRecomendada`, con una `nota` que dice de dónde salen los números. `evaluarSoporteFirmware(modelo, version)` resuelve el nivel (`Soportado` / `Actualización recomendada` / `No soportado` / `Desconocido`) y si bloquea el enrolamiento.

**Fail-open**: un modelo sin entrada resuelve `Desconocido` y no bloquea nada — un modelo nuevo no puede quedar trabado por omisión del catálogo.

**Nunca bloquea la adopción**: un dispositivo que no se puede adoptar tampoco se puede actualizar. El único gate es el enrolamiento de credenciales.

Lo evalúa `acceso-api` al materializar el inventario que reporta el edge, y persiste el resultado en `IDispositivo.firmware`. El agent edge (Go) lo consume del documento replicado — no reimplementa la política.

```typescript
// Respuestas normalizadas de acceso-datos (genéricos)
DocumentoSchema(InnerSchema)            // builder de schemas runtime
ListadoSchema(InnerSchema)              // builder

interface IDocumento<T> { dato: T; duration?: number; }
interface IListado<T>   { datos: T[]; totalCount?: number; duration?: number; }

// Parámetros de consulta
QueryParamSchema                        // z.looseObject (loose mode)
interface IQueryParam { filter?: string; sort?: string; limit?: number; populate?: string; ... }

// Type-safety entre interface y clase Mongoose (acceso-datos)
type Exactly<T, U extends T> = T & { [K in Exclude<keyof U, keyof T>]: never };

// GeoJSON
GeoJSONPointSchema, GeoJSONPolygonSchema, GeoJSONMultiPolygonSchema, ...
```

---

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

## Snapshots inmutables — visitantes / vehículo / botón

Para que el historial sobreviva a edits o hard delete del catálogo UF, las entidades "consumidoras" persisten un snapshot inmutable de las referencias al momento de materializarse.

| Entidad | Campo snapshot | Cuándo se setea |
|---|---|---|
| `IIngresoEgreso` | `visitantesSnapshot[]` (`{ idVisitante, datosPersonales }`), `vehiculoSnapshot` (`{ idVehiculo, datosVehiculo }`) | `POST /ingresos-egresos` y `PUT /ingresos-egresos/:id/resolver` (si cambian visitantes/vehículo) |
| `ITicket` | `botonSnapshot` (`{ idBoton, texto, icono, color, categoria, atendidoPor }`) | `POST /tickets`. Snapshot incluye `categoria` (lugar) y `atendidoPor` (quién atiende) para que el render/filtro histórico no dependa del catálogo vivo |

Quien renderiza historial **siempre** debe usar el snapshot. `idsVisitantes` / `idVehiculo` / `idBoton` siguen como referencias de trazabilidad, pero el catálogo subyacente puede haberse eliminado o editado. `IEventoVisita` NO tiene snapshot — los eventos Pendientes/Activos referencian catálogo vivo (editable). Una vez generados los ingresos asociados, el snapshot vive en `IIngresoEgreso`.

## Soft-archive — visitantes / vehículos

`IVisitante` e `IVehiculo` llevan `activo?: boolean` + `idPermisoCreador?: string` para soportar rotación de dueños de UF sin chocar con unicidad (teléfono/DNI/patente). `acceso-datos` indexa unique parcial sobre `activo: true` → archivados quedan fuera del índice, un nuevo activo en la misma UF puede reusar el mismo valor sin colisión. `acceso-api.scope.helper` filtra listados con `{ activo: { $ne: false } }`; el archive masivo (`PUT /<entidad>/archivar-por-uf/:idUF`) lo dispara `PermisosService.deshabilitar` cuando se desactiva el último permiso UF activo. Campos omitidos de `Create*` y `Update*` — los inyecta `acceso-api` en el create (`activo=true`, `idPermisoCreador=user.idPermiso`) y nadie los edita directo.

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

## Tracking LoRaWAN — el eje `conectividad` (D54)

Diseño completo: `acceso-doc-general/38-tracking-lorawan.md`. Decisión: `DECISIONES.md` § D54.

**Un tracker LoRaWAN NO es una entidad nueva.** Es un `IDispositivo` con `formFactor: 'Tracker'` y `conectividad.clase: 'LoRaWAN'`. Lo mismo el gateway (`formFactor: 'Gateway LoRaWAN'`).

`IDispositivo` tiene **tres ejes ortogonales** y hay que respetarlos al sumar hardware:

| Eje | Campo | Cardinalidad |
|---|---|---|
| Familia física | `formFactor` | single-select |
| Qué HACE | `capacidades` | multivalor |
| Por dónde llegan los datos | `conectividad.clase` | single-select (`IP-LAN` / `LoRaWAN` / `Celular`) |

Nombrar una entidad por su **función** (`ITracker`) repite el error que el refactor de `formFactor` ya corrigió cuando sacó las modalidades de credencial del enum físico. Nombrarla por su **transporte** (`IDispositivoLoRaWAN`) rompe el día que el mismo tracker llegue por 4G. Con los ejes separados, **ningún dispositivo IoT nuevo vuelve a pedir entidad**: un medidor LoRaWAN es un `formFactor` más y una capacidad más.

`conectividad.clase` no es una etiqueta decorativa: **selecciona el pipeline de ingesta**. `LoRaWAN` entra por el ChirpStack local del edge; `Celular` entraría por un endpoint cloud y **no sobrevive un corte de internet**.

### Reglas al tocar estos schemas

- **`devEUI` y `gatewayEUI` van SIEMPRE en minúsculas.** Misma regla que `mac` y por la misma razón: el DevEUI llega en mayúsculas de la etiqueta / del fabricante y en minúsculas de ChirpStack, y tanto la comparación cloud-side como el filtro Mongo son case-sensitive. Con el case libre el matching falla en silencio — es el incidente de Chascomús (2026-08-23) con la MAC, que dejó dos terminales Offline 4,8 h. Normalizan el productor (edge) y el persistidor (`acceso-datos`, `lowercase: true`).
- **Claves LoRaWAN (D66.5, reemplaza la regla de D55).** La AppKey se carga en el alta y se guarda **cifrada** (`config.appKeyCifrada` en el equipo `PorDispositivo`; `appKeyCifrada` / `lotes[].llaveCifrada` en `IPerfilDecodificacion`), con el mismo mecanismo que la credencial del gateway: en claro solo en el body, `acceso-api` cifra con AES-256-GCM, **nunca** sale en un GET/WS/sync de entidades (se expone `tieneAppKey`), y el edge recibe la clave final por `/sync`. El método (`PorDispositivo` / `FijaPorModelo` / `DerivadaDeLote`) es del **perfil**, no un fallback: sin clave y sin método el alta se rechaza. El estado en el NS va en `aprovisionamientoLorawan` (owner edge), **no** dentro de `conectividad`: `conectividad` lo declara el operador y el `$set` del reporte lo pisaría.
- `estadoInventario` (`Registrado`→`Configurado`→`EnServicio`→`EnCarga`→`FueraDeServicio`→`Baja`) va **separado** de `estado` (`EstadoDispositivoSchema`): el primero lo decide el operador, el segundo es alcanzabilidad runtime con owner el edge. Si compartieran campo, un reporte del edge pisaría la decisión del operador.
- `telemetriaLorawan` (`TelemetriaLoRaWANSchema`: último uplink, señal, batería, última lectura, alarmas activas, uplinks sin decodificar) es owner **edge**, llega por outbox `dispositivo`/update con merge. Separado de `aprovisionamientoLorawan` (lo escribe el reconciliador) para que un reporte no pise al otro. No confundir con `inventario`, que es el relevo ISAPI de un device IP. Las alarmas por flanco van a `IEventoDispositivo` `tipo: 'alarma'` (subtipo = nombre del bit) y los uplinks ilegibles a `tipo: 'decodificacion'`.
- Entidades propias, dos y solo dos: **`IAsignacionDispositivo`** (Tipo A, nace en la garita, historial auditable del vínculo temporal tarjeta↔visita, con snapshot denormalizado de `idUnidadFuncionalDestino`) e **`IPosicionDispositivo`** (alto volumen, `expireAt`/TTL, `_id` determinístico para upsert idempotente — patrón `IDeteccion` / `ISaludStream`).
- En `IPosicionDispositivo` el populate de `dispositivo` va como **`z.any()`**: `IDispositivo` tiene cadena profunda de populate y tiparlo arriesga `TS7056` al sumar la entidad al barrel (mismo criterio que `vinculo-evento-ingreso.ts`).
- **`fechaDato` (el `collectTime` del propio device) es el eje temporal**, no `fechaRecepcion`. Los dos campos se persisten: sin ambos no se puede distinguir un dato viejo legítimo de un reloj roto.
- Acciones nuevas (recordar que van también al `GRUPOS` de `acceso-web/roles/acciones-grupos.ts`): `Hardware - Aprovisionar dispositivo LoRaWAN`, `Hardware - Ver claves de aprovisionamiento LoRaWAN`, `Hardware - Ver posición de dispositivo`, `Hardware - Ver recorrido histórico`, `Movimientos - Entregar y devolver dispositivos de seguimiento`.

## Convenciones

- **Campos populate** (virtuals): no se persisten en Mongo, solo para respuestas enriquecidas. En schemas Zod son `Schema.optional()` referenciando otros schemas.
- **`Create*`**: omite `_id`, `fechaCreacion` y campos populate.
- **`Update*`**: derivado de `Create*` con `.partial()`. Discriminated unions extienden con `nivel` / `alcance` literal requerido.
- **Fechas**: `string` ISO 8601.
- **MongoDB ObjectIds**: `string`.
- **`IPermiso` / `IRol`**: discriminated unions. No usar `Exactly<>` en sus schemas Mongoose en `acceso-datos`.
- **Snapshots** (`visitantesSnapshot`, `vehiculoSnapshot`, `botonSnapshot`): inmutables. Render histórico los usa siempre; populate vivo es fallback solo para datos pre-snapshot.

---

## Pipeline JSON Schema (D42 — spec subset autoritativo)

A partir de D42, cada bump de `acceso-modelos` regenera JSON Schemas a partir de los schemas Zod vía `z.toJSONSchema({ target: 'openapi-3.0' })`. El output alimenta `acceso-doc-general/spec/hub-edge-contract.yaml` (subset spec autoritativo) y se versiona junto al `dist/`.

### Output

- `dist/json-schema/<SchemaName>.json` — un archivo por schema Zod
- `dist/json-schema/index.json` — bundle único con `$defs.<SchemaName>` para `$ref` desde el spec

### Cómo correrlo

```bash
npm run gen:json-schema          # corre tras build via prepare hook
npm run gen:json-schema -- --only=Acceso,Permiso --verbose
```

El script vive en `scripts/gen-json-schema.mjs` (Node ESM nativo, sin dependencies adicionales — corre directo con `node`). Itera todos los `*Schema` exportados desde `dist/index.js` (requiere build previo). `DocumentoSchema` y `ListadoSchema` (factories genéricas `IDocumento<T>` / `IListado<T>`) se skipean — son builders, no instancias; el spec los template-iza por cada entity.

### Política de validación: estructural vs runtime

JSON Schema captura **forma estructural**: campos, tipos, opcional/requerido, enums, nested objects, discriminated unions (emitidas como `oneOf`). Esta capa basta para que el edge satisfaga el contrato del Hub edge sin re-implementar reglas a mano.

**Reglas custom** (`.refine()`, `.transform()`, validadores cross-field, async checks) **NO se exportan** a JSON Schema (Zod limitación, `transform` es irreversible). Estas viven cloud-side runtime únicamente:

- Hoy: cero `.refine()` y cero `.transform()` en `src/` (verificado al cierre de D42).
- Si se suman a futuro: la regla custom queda como deuda implícita; el edge puede aceptar payload que cloud rechaza luego al sync. **Mitigación**: convertir regla a validación estructural (regex, enum, min/max) cuando es viable; documentar en este archivo si no.

### Discriminated unions

Las 6 discriminated unions actuales (`PermisoSchema`, `CreatePermisoSchema`, `UpdatePermisoSchema` derivadas de `PermisoBaseFields` + `RolSchema` family) se emiten como `{"oneOf": [...]}` con cada variante embedded. Output válido OpenAPI 3.0. Si después se quiere el keyword `discriminator` OpenAPI completo (mapping variant→ref explícito), sumar `zod-to-openapi` lib en sprint separado — la lib requiere registration explícita pero produce discriminator-aware spec.

### CI

`prepare` corre `tsc && gen:json-schema`. Consumers (`acceso-api`, `acceso-web`, `acceso-datos`, `acceso-edge`) al `npm install` reciben JSON Schemas frescos en `node_modules/acceso-modelos/dist/json-schema/`. CI workflow `acceso-modelos/.github/workflows/build.yml` publica los schemas como parte del artifact (TODO Fase 1).

---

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
