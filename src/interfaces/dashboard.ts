import { z } from "zod";
import {
  GeoJSONMultiPolygonSchema,
  GeoJSONPointSchema,
} from "../auxiliares/geojson";
import { ClienteSchema } from "./cliente";
import { ComplejoSchema } from "./complejo";
import { TicketSchema } from "./ticket";
import { EventoVisitaSchema } from "./evento-visita";
import { IngresoEgresoSchema } from "./ingreso-egreso";
import { PublicacionSchema } from "./publicacion";
import { VehiculoSchema } from "./vehiculo";
import { TipoUnidadFuncionalSchema } from "./unidad-funcional";
import { VinculoVehiculoSchema } from "./vinculo-vehiculo";
import { TipoAlertaBombeoSchema } from "./alerta-bombeo";

// ─── Dashboard nivel Complejo ────────────────────────────────────────────────

export const DashboardComplejoMovimientosPorCategoriaSchema = z.object({
  Propietario: z.number(),
  Visita: z.number(),
  "Administración": z.number(),
  Guardia: z.number(),
  "Prestador de Servicio": z.number(),
});

export const DashboardComplejoMovimientosPorHoraSchema = z.object({
  /** ISO inicio de hora */
  hora: z.string(),
  ingresos: z.number(),
  egresos: z.number(),
  /** Ingresos discriminados por categoría (suma == ingresos) */
  ingresosPorCategoria: DashboardComplejoMovimientosPorCategoriaSchema,
});

export const DashboardComplejoMovimientosPorDiaSchema = z.object({
  /** ISO inicio del día */
  dia: z.string(),
  ingresos: z.number(),
  egresos: z.number(),
});

export const DashboardComplejoMovimientosSchema = z.object({
  hoyIngresos: z.number(),
  hoyEgresos: z.number(),
  /**
   * @deprecated Usar `presencia.personasDentro`, que pliega estadías (D58) en
   * vez de restar los movimientos del día.
   *
   * Este número corta a medianoche: el residente que entró ayer y sale hoy
   * resta sin haber sumado, así que la diferencia se va a negativo y queda
   * clampeada en 0. En un complejo residencial eso pasa todos los días —
   * tiende a cero sin que haya nada roto. Se mantiene porque lo emiten cloud y
   * edge; la UI ya no lo consume.
   */
  personasDentroEstimado: z.number(),
  esperandoResolucion: z.number(),
  porHora: z.array(DashboardComplejoMovimientosPorHoraSchema),
  /** Últimos 7 días (incluye hoy) ordenados ascendente */
  tendenciaSemana: z.array(DashboardComplejoMovimientosPorDiaSchema),
  /** Mismo rango de la semana anterior — para comparar tendencia */
  tendenciaSemanaAnterior: z.array(DashboardComplejoMovimientosPorDiaSchema),
  ultimos: z.array(IngresoEgresoSchema),
});

/**
 * Personas de visita que están dentro del complejo ahora (una por persona, no
 * por invitación: la misma persona esperada por dos UF cuenta 1). `puntuales`
 * y `recurrentes` según la visita por la que entró; una persona adentro por
 * las dos clases cuenta en las dos, así que pueden sumar más que `total`.
 */
export const DashboardComplejoVisitasAdentroSchema = z.object({
  total: z.number(),
  puntuales: z.number(),
  recurrentes: z.number(),
});

/**
 * Visitas que todavía pueden llegar, sin nadie adentro, aprobadas:
 *  - `puntuales`: no recurrentes con vigencia que toca hoy (hora del complejo);
 *  - `recurrentes`: recurrentes en su día y horario de ahora, salvo las
 *    permanentes;
 *  - `permanentes`: recurrentes de todos los días a toda hora (personal,
 *    familiares) — se cuentan aparte porque son casi fijas y taparían la cifra
 *    que cambia.
 * Una por persona, igual que `adentro`.
 */
export const DashboardComplejoVisitasEsperadasSchema = z.object({
  puntuales: z.number(),
  recurrentes: z.number(),
  permanentes: z.number(),
});

export const DashboardComplejoVisitasSchema = z.object({
  /** @deprecated (3.69.0) mezcla gente adentro con visitas en horario. Usar
   *  `adentro` y `esperadas`; se mantiene para clientes viejos. */
  activas: z.number(),
  /** Visitas abiertas y no vencidas que esperan una aprobación (la de la UF
   *  o la recurrente). Las vencidas sin aprobar no cuentan (3.69.0). */
  pendientesAprobacion: z.number(),
  /** Opcionales: un backend anterior a 3.69.0 no los manda. */
  adentro: DashboardComplejoVisitasAdentroSchema.optional(),
  esperadas: DashboardComplejoVisitasEsperadasSchema.optional(),
  proximas: z.array(EventoVisitaSchema),
});

export const DashboardComplejoEmergenciasSchema = z.object({
  activas: z.number(),
  porEstado: z.object({
    Pendiente: z.number(),
    EnAtencion: z.number(),
  }),
  lista: z.array(TicketSchema),
});

export const DashboardComplejoSolicitudesSchema = z.object({
  activas: z.number(),
  porEstado: z.object({
    Pendiente: z.number(),
    EnAtencion: z.number(),
  }),
  porCategoria: z.object({
    Solicitud: z.number(),
    Reclamo: z.number(),
  }),
  lista: z.array(z.any()),
});

export const DashboardComplejoHardwareItemSchema = z.object({
  _id: z.string(),
  nombre: z.string().optional(),
  tipo: z.string().optional(),
  ultimoEvento: z.string().optional(),
});

export const DashboardComplejoHardwareSchema = z.object({
  dispositivosTotal: z.number(),
  dispositivosOnline: z.number(),
  dispositivosOffline: z.array(DashboardComplejoHardwareItemSchema),
});

export const DashboardComplejoPublicacionesSchema = z.object({
  activas: z.number(),
  proximaAVencer: PublicacionSchema.optional(),
  /** Top N recientes activas. `z.any()` para evitar TS7056. */
  lista: z.array(z.any()),
});

export const DashboardComplejoArchivadosSchema = z.object({
  /** Total visitantes con activo=false (soft-archive) */
  visitantes: z.number(),
  /** Total vehículos con activo=false */
  vehiculos: z.number(),
});

export const DashboardComplejoTurnosSchema = z.object({
  hoy: z.number(),
  pendientesAprobacion: z.number(),
  enUso: z.number(),
  bloqueosVigentes: z.number(),
  /** Próximos turnos confirmados (top N). `any` para evitar TS7056. */
  proximos: z.array(z.any()),
});

/**
 * Cobertura de vinculación de las UF del complejo: cuántas tienen permisos
 * vigentes y, de esas, cuántas tienen las credenciales faciales enroladas.
 *
 * Denominador = UF `tipo: 'Privada'`. Las `Común` (pádel, SUM, portería) no
 * tienen propietarios, así que contarlas como "sin vincular" sería ruido; salen
 * de los porcentajes y en el mapa/tabla se marcan `no-aplica`.
 *
 * Los conteos faciales solo tienen sentido con `soportaFacial: true` — si el
 * complejo no tiene ningún terminal con `capacidades.credencial.face`, pedirle
 * al residente que cargue la cara es pedirle algo que no puede funcionar.
 */
export const DashboardComplejoCoberturaSchema = z.object({
  /** UF `tipo: 'Privada'` del complejo — denominador de todo lo de acá. */
  ufsPrivadas: z.number(),
  /** UF privadas con ≥1 permiso UF vigente. */
  ufsVinculadas: z.number(),
  /** `ufsPrivadas - ufsVinculadas`. Redundante, pero es EL número que se mira. */
  ufsSinVincular: z.number(),
  /** UF `tipo: 'Común'` — informativas, fuera de los porcentajes. */
  ufsComunes: z.number(),
  /** Permisos nivel UF vigentes en el complejo (los "integrantes"). */
  permisosVigentes: z.number(),
  /** ≥1 dispositivo del complejo con `capacidades.credencial.face`. Con `false`
   *  la UI oculta la métrica facial y toda UF vinculada cuenta como completa
   *  (nada que enrolar ⇒ nada faltante). Ojo: `permisosConFacial*` puede venir
   *  > 0 con `soportaFacial: false` si el complejo tenía un terminal facial y
   *  lo dio de baja — es el dato honesto, no una inconsistencia. */
  soportaFacial: z.boolean(),
  /** Permisos vigentes con credencial Facial en estado `Activa` (enrolada y
   *  verificada en TODOS sus terminales — ver `IEstadoCredencial`). */
  permisosConFacialActiva: z.number(),
  /** Permisos con Facial en `Pendiente | Capturada | Enrolando`. NO cuentan como
   *  cobertura: hasta que no está `Activa` el residente no pasa. */
  permisosConFacialEnProceso: z.number(),
  /** Permisos con Facial en `Fallida` — requieren acción, no solo espera. */
  permisosConFacialFallida: z.number(),
  /** UF vinculadas donde TODOS los permisos vigentes tienen Facial `Activa`
   *  (o todas las vinculadas si `soportaFacial: false`). Invariante:
   *  `ufsFacialCompleta + ufsFacialParcial + ufsSinFacial === ufsVinculadas`. */
  ufsFacialCompleta: z.number(),
  /** UF vinculadas con algunos permisos con Facial `Activa` y otros sin. */
  ufsFacialParcial: z.number(),
  /** UF vinculadas sin ningún permiso con Facial `Activa`. */
  ufsSinFacial: z.number(),
});

/**
 * Personas adentro por categoría del movimiento que abrió la estadía.
 *
 * A diferencia de `DashboardComplejoMovimientosPorCategoriaSchema`, incluye
 * `Mantenimiento`: acá la suma de las categorías tiene que dar
 * `personasDentro`, y dejar una afuera hace que el desglose no cierre.
 */
export const DashboardComplejoPresenciaPorCategoriaSchema = z.object({
  Propietario: z.number(),
  Visita: z.number(),
  "Administración": z.number(),
  Guardia: z.number(),
  "Prestador de Servicio": z.number(),
  Mantenimiento: z.number(),
});

/**
 * Quién está adentro del complejo ahora, plegando el stream de movimientos en
 * estadías (D58, `acceso-doc-general/45-estadias-y-presencia.md`). No hay
 * entidad detrás: es el mismo fold que sirve el padrón del guardia, agregado.
 *
 * Dos límites que el número arrastra por diseño y que la UI tiene que
 * comunicar, no esconder:
 *
 * - **Ventana** (`ventanaHoras`): quien entró antes de la ventana no está.
 *   Sin materializar `IEstadia` el fold se acota o es un scan del histórico —
 *   ningún motor indexa por sujeto. El residente que no pasa por un terminal
 *   en la ventana desaparece del padrón aunque viva ahí.
 * - **Egreso no registrado** (salida a pie por un portón sin terminal, guardia
 *   que no lo carga): la estadía no cierra nunca y la persona queda contada
 *   adentro. El cierre por política llega con la entidad (fase 3).
 *
 * Por eso `soportaPresencia`: sin ningún acceso de egreso con dispositivo el
 * número sólo puede subir, y la UI oculta la métrica entera en vez de mostrar
 * un complejo que se llena y no se vacía nunca. Mismo criterio que
 * `soportaFacial` en la cobertura.
 */
export const DashboardComplejoPresenciaSchema = z.object({
  /** ≥1 acceso `tipo: 'Egreso' | 'Ambos'` con al menos un dispositivo. Con
   *  `false` el resto viene en 0 y la UI oculta la métrica. */
  soportaPresencia: z.boolean(),
  /** Ventana del fold en horas — es el "desde cuándo" del número. */
  ventanaHoras: z.number(),
  /** Estadías abiertas, todas las categorías. */
  personasDentro: z.number(),
  porCategoria: DashboardComplejoPresenciaPorCategoriaSchema,
  /** Estadías abiertas de categoría `Propietario` (== `porCategoria.Propietario`,
   *  repetido acá porque es el número de la card). */
  residentesAdentro: z.number(),
  /** Denominador: permisos nivel UF vigentes con `categoriaPermiso:
   *  'Propietario'`. NO incluye empleados de la UF ni Mantenimiento. */
  residentesTotal: z.number(),
  /** UF con al menos un residente adentro — lo que se ve en el mapa. */
  ufsOcupadas: z.number(),
});

// Type annotation explícita: los sub-schemas referencian populates profundos
// (Ticket → Permiso → Rol → AccionesRolSchema) cuya inferencia, agregada,
// supera el límite de serialización de TS (TS7056). Anotando como ZodObject
// con shape laxo se corta la cadena. Mismo patrón pragmático que `z.any()`
// usado en `proximos` arriba — dashboards son schemas de salida read-only.
export const DashboardComplejoSchema: z.ZodObject<z.ZodRawShape> = z.object({
  idComplejo: z.string(),
  /** ISO timestamp del cálculo */
  generadoEn: z.string(),
  movimientos: DashboardComplejoMovimientosSchema,
  visitas: DashboardComplejoVisitasSchema,
  emergencias: DashboardComplejoEmergenciasSchema,
  solicitudes: DashboardComplejoSolicitudesSchema,
  hardware: DashboardComplejoHardwareSchema,
  publicaciones: DashboardComplejoPublicacionesSchema,
  turnos: DashboardComplejoTurnosSchema,
  archivados: DashboardComplejoArchivadosSchema,
  cobertura: DashboardComplejoCoberturaSchema,
  presencia: DashboardComplejoPresenciaSchema,
});

// ─── Dashboard mapa nivel Complejo ───────────────────────────────────────────

export const EstadoUFMapaSchema = z.enum([
  "sin",
  "pendiente",
  "activa",
  "emergencia",
]);

/**
 * Estado de cobertura de una UF — segundo eje de coloreado del mapa del
 * dashboard, ortogonal a `EstadoUFMapaSchema` (que es el eje OPERATIVO: visitas
 * y emergencias del momento). Son dos escalas sobre el mismo polígono, así que
 * la UI elige una a la vez; no se superponen.
 *
 * - `no-aplica`: UF `tipo: 'Común'` — sin propietarios que vincular.
 * - `sin-permisos`: privada sin ningún permiso UF vigente. El hueco real.
 * - `sin-facial`: vinculada, ningún permiso con Facial `Activa`.
 * - `facial-parcial`: algunos integrantes enrolados, otros no.
 * - `facial-completa`: todos los permisos vigentes con Facial `Activa`.
 *
 * Con `soportaFacial: false` en el complejo, una UF vinculada queda siempre en
 * `facial-completa` (nada que enrolar ⇒ nada faltante): así el mapa no pinta de
 * ámbar un complejo entero por una capacidad que no tiene instalada.
 */
export const CoberturaUFMapaSchema = z.enum([
  "no-aplica",
  "sin-permisos",
  "sin-facial",
  "facial-parcial",
  "facial-completa",
]);

export const DashboardMapaUFSchema = z.object({
  _id: z.string(),
  nombre: z.string().optional(),
  ubicacion: GeoJSONMultiPolygonSchema.optional(),
  tipo: TipoUnidadFuncionalSchema.optional(),
  estado: EstadoUFMapaSchema,
  visitasActivas: z.number(),
  visitasPendientes: z.number(),
  emergenciasActivas: z.number(),
  /** Permisos nivel UF vigentes (habilitado + sin fechaFinVigencia pasada). */
  permisosVigentes: z.number(),
  /** De `permisosVigentes`, cuántos tienen credencial Facial `Activa`. */
  facialActiva: z.number(),
  /** Facial en `Pendiente | Capturada | Enrolando`. */
  facialEnProceso: z.number(),
  /** Facial en `Fallida` — requiere recaptura o arreglo del terminal. */
  facialFallida: z.number(),
  cobertura: CoberturaUFMapaSchema,
  /** Integrantes de la UF: permisos vigentes con `categoriaPermiso:
   *  'Propietario'`. Es un subconjunto de `permisosVigentes` (que cuenta
   *  también al empleado de la UF y al de Mantenimiento asignado) — el
   *  denominador del "1 de 3" del popup es este, no aquel. */
  residentesUF: z.number(),
  /** De `residentesUF`, cuántos tienen una estadía abierta ahora (D58). Con
   *  `soportaPresencia: false` en el complejo viene siempre 0. */
  residentesAdentro: z.number(),
});

export const DashboardMapaAccesoSchema = z.object({
  _id: z.string(),
  nombre: z.string().optional(),
  tipo: z.enum(["Ingreso", "Egreso", "Ambos"]).optional(),
  ubicacion: GeoJSONPointSchema.optional(),
  dispositivosTotal: z.number(),
  dispositivosOnline: z.number(),
});

export const DashboardMapaEmergenciaSchema = z.object({
  _id: z.string(),
  ubicacion: GeoJSONPointSchema.optional(),
  idUnidadFuncional: z.string().optional(),
  idBoton: z.string().optional(),
  fechaCreacion: z.string().optional(),
  estado: z.enum(["Pendiente", "EnAtencion"]),
});

export const DashboardMapaComplejoSchema = z.object({
  idComplejo: z.string(),
  generadoEn: z.string(),
  ubicacion: GeoJSONMultiPolygonSchema.optional(),
  /** ≥1 dispositivo del complejo con `capacidades.credencial.face`. Gatea la
   *  métrica facial en la UI: sin terminal facial no hay nada que enrolar. */
  soportaFacial: z.boolean(),
  /** ≥1 acceso `tipo: 'Egreso' | 'Ambos'` con al menos un dispositivo. Gatea
   *  la capa de presencia en la UI: sin control de egreso la estadía no cierra
   *  nunca y el mapa mostraría un complejo que se llena y no se vacía. */
  soportaPresencia: z.boolean(),
  unidadesFuncionales: z.array(DashboardMapaUFSchema),
  accesos: z.array(DashboardMapaAccesoSchema),
  emergenciasActivas: z.array(DashboardMapaEmergenciaSchema),
});

// ─── Dashboard nivel Unidad Funcional ────────────────────────────────────────

export const DashboardUFVisitasSchema = z.object({
  /** Eventos creados por mí, estado in [Pendiente, Activa] */
  misActivas: z.number(),
  /** Eventos creados por mí con estadoAprobacion = Pendiente */
  misPendientesAprobacion: z.number(),
  /** Eventos pendientes destinados a mi UF (acción aprobar) */
  paraAprobarPorMi: z.number(),
  /** Mis próximas (top N) */
  proximas: z.array(EventoVisitaSchema),
});

export const DashboardUFMovimientosSchema = z.object({
  /** Ingresos donde idPermiso = mi permiso */
  misRecientes: z.array(IngresoEgresoSchema),
});

export const DashboardUFVehiculosSchema = z.object({
  total: z.number(),
  lista: z.array(VehiculoSchema),
  /** Populated con vehiculo */
  vinculos: z.array(VinculoVehiculoSchema),
});

export const DashboardUFPublicacionesSchema = z.object({
  activas: z.number(),
  /** Top N del complejo */
  recientes: z.array(PublicacionSchema),
});

export const DashboardUFContactosSchema = z.object({
  /** Contactos aceptados (red de emergencia) */
  activos: z.number(),
  /** Invitaciones recibidas con estado Pendiente */
  invitacionesRecibidasPendientes: z.number(),
  /** Invitaciones enviadas con estado Pendiente */
  invitacionesEnviadasPendientes: z.number(),
});

export const DashboardUFTicketsSchema = z.object({
  /** Tickets emitidos por el usuario, abiertos (Pendiente | EnAtencion) */
  misAbiertos: z.number(),
  porCategoria: z.object({
    Emergencia: z.number(),
    Solicitud: z.number(),
    Reclamo: z.number(),
  }),
  /** Lista compacta top N */
  recientes: z.array(z.any()),
});

export const DashboardUFTurnosSchema = z.object({
  /** Turnos donde el usuario participa (creador o participante propietario) en estado Reservado, futuros. */
  misProximos: z.array(z.any()),
  /** Mis turnos con estadoAprobacion=Pendiente */
  misPendientes: z.number(),
  /** Turnos de la UF para aprobar (cuando el permiso tiene Aprobar turnos) */
  paraAprobarPorMi: z.number(),
});

// Type annotation explícita (mismo motivo que DashboardComplejoSchema): los
// sub-schemas referencian populates profundos (turnos/visitas → Permiso → Rol →
// AccionesRolSchema) cuya inferencia agregada supera el límite de serialización
// de TS (TS7056). Anotar como ZodObject con shape laxo corta la cadena.
export const DashboardUFSchema: z.ZodObject<z.ZodRawShape> = z.object({
  idPermiso: z.string(),
  idUnidadFuncional: z.string(),
  idComplejo: z.string(),
  generadoEn: z.string(),
  visitas: DashboardUFVisitasSchema,
  movimientos: DashboardUFMovimientosSchema,
  vehiculos: DashboardUFVehiculosSchema,
  publicaciones: DashboardUFPublicacionesSchema,
  turnos: DashboardUFTurnosSchema,
  tickets: DashboardUFTicketsSchema,
  contactos: DashboardUFContactosSchema,
});

// ─── Dashboard nivel Complejo, categoría Mantenimiento ──────────────────────
//
// Vista propia del permiso `nivel: 'Complejo'` + `categoriaPermiso:
// 'Mantenimiento'` (`tipo: 'mantenimiento'` en `GET /dashboard/resumen`). El
// dashboard general del complejo es operación de garita y administración —
// visitas, residentes, cobertura— y no le sirve a quien atiende tickets y
// estaciones de bombeo.
//
// Cada bloque es `null` cuando el rol no tiene la acción que lo habilita: el
// gate lo decide acceso-api antes de pedir el agregado, no la UI.

/**
 * Tickets que atiende Mantenimiento: mismo criterio que el listado
 * (`buildCategoriaFilter` + `atendidoPor`), así el número coincide con lo que
 * el usuario puede abrir.
 */
export const DashboardMantenimientoTicketsSchema = z.object({
  /** Pendiente + EnAtencion. */
  abiertos: z.number(),
  porEstado: z.object({
    Pendiente: z.number(),
    EnAtencion: z.number(),
  }),
  porCategoria: z.object({
    Emergencia: z.number(),
    Solicitud: z.number(),
    Reclamo: z.number(),
  }),
  /** `estado: 'Resuelta'` con `fechaResolucion` desde las 00:00 (hora AR). */
  resueltosHoy: z.number(),
  /** Abiertos más recientes, top N. `ITicket` como `z.any()` (TS7056). */
  recientes: z.array(z.any()),
});

/** Una alerta abierta de una estación, con el nombre resuelto para la lista. */
export const DashboardMantenimientoAlertaSchema = z.object({
  _id: z.string().optional(),
  idEstacion: z.string(),
  nombreEstacion: z.string().optional(),
  tipo: TipoAlertaBombeoSchema,
  numeroBomba: z.number().int().optional(),
  /** ISO. */
  desde: z.string(),
  mensaje: z.string(),
});

export const DashboardMantenimientoBombeoSchema = z.object({
  /** Estaciones activas del complejo, por `conexion`. */
  estaciones: z.object({
    total: z.number(),
    Online: z.number(),
    Offline: z.number(),
    SinDatos: z.number(),
  }),
  alertasActivas: z.number(),
  /** Alertas abiertas, más recientes primero, top N. */
  alertas: z.array(DashboardMantenimientoAlertaSchema),
});

/**
 * Personal de mantenimiento adentro del complejo. Sale del fold de presencia,
 * con el mismo gate que la card del dashboard general (`soportaPresencia`):
 * sin egresos registrados el número sólo sube y no se muestra.
 */
export const DashboardMantenimientoPersonalSchema = z.object({
  soportaPresencia: z.boolean(),
  ventanaHoras: z.number(),
  /** Permisos de categoría Mantenimiento vigentes y habilitados. */
  plantel: z.number(),
  adentro: z.number(),
  /** Estadías abiertas de categoría Mantenimiento (`IEstadiaCalculada`), top N. */
  lista: z.array(z.any()),
});

/** Luminarias del complejo por `estadoLuminaria()` (D77). */
export const DashboardMantenimientoAlumbradoSchema = z.object({
  total: z.number(),
  Encendida: z.number(),
  Apagada: z.number(),
  Manual: z.number(),
  ConAlarma: z.number(),
  SinComunicacion: z.number(),
  Mantenimiento: z.number(),
  SinNodo: z.number(),
  SinDatos: z.number(),
});

export const DashboardMantenimientoSchema = z.object({
  idComplejo: z.string(),
  generadoEn: z.string(),
  tickets: DashboardMantenimientoTicketsSchema.nullable(),
  bombeo: DashboardMantenimientoBombeoSchema.nullable(),
  personal: DashboardMantenimientoPersonalSchema.nullable(),
  /** `null` sin `Alumbrado - Ver`. Opcional: una api vieja no lo manda. */
  alumbrado: DashboardMantenimientoAlumbradoSchema.nullable().optional(),
});

// ─── Dashboard nivel Cliente (Cliente final) ─────────────────────────────────

export const DashboardClienteComplejoRowSchema = z.object({
  _id: z.string(),
  nombre: z.string().optional(),
  ingresosHoy: z.number(),
  visitasActivas: z.number(),
  emergenciasAbiertas: z.number(),
  solicitudesAbiertas: z.number(),
  turnosHoy: z.number(),
  dispositivosTotal: z.number(),
  dispositivosOffline: z.number(),
  /** Ingresos últimos 7 días (incluye hoy), ascendente, para sparkline */
  tendencia7d: z.array(z.number()),
});

export const DashboardClientePermisosPorCategoriaSchema = z.object({
  Propietario: z.number(),
  "Administración": z.number(),
  Guardia: z.number(),
  "Prestador de Servicio": z.number(),
});

export const DashboardClienteSchema = z.object({
  idCliente: z.string(),
  generadoEn: z.string(),
  totales: z.object({
    complejos: z.number(),
    unidadesFuncionales: z.number(),
    unidadesPrivadas: z.number(),
    unidadesComunes: z.number(),
    dispositivos: z.number(),
    permisosActivos: z.number(),
    permisosPorCategoria: DashboardClientePermisosPorCategoriaSchema,
    ufsSinPermisoActivo: z.number(),
  }),
  pendientes: z.object({
    emergenciasActivas: z.number(),
    visitasPendientesAprobacion: z.number(),
  }),
  porComplejo: z.array(DashboardClienteComplejoRowSchema),
});

// ─── Dashboard Proveedor (visión global GPE Sistemas) ────────────────────────

export const DashboardProveedorClienteRowSchema = z.object({
  _id: z.string(),
  nombre: z.string().optional(),
  complejos: z.number(),
  ingresosHoy: z.number(),
  emergenciasAbiertas: z.number(),
  solicitudesAbiertas: z.number(),
});

export const DashboardProveedorSchema = z.object({
  generadoEn: z.string(),
  totales: z.object({
    clientes: z.number(),
    complejos: z.number(),
    unidadesFuncionales: z.number(),
    dispositivos: z.number(),
    permisosActivos: z.number(),
    turnosHoy: z.number(),
    complejosConOffline: z.number(),
  }),
  pendientes: z.object({
    emergenciasActivas: z.number(),
    solicitudesActivas: z.number(),
    visitasPendientesAprobacion: z.number(),
  }),
  topClientes: z.array(DashboardProveedorClienteRowSchema),
  emergenciasRecientes: z.array(TicketSchema),
  clientesRecientes: z.array(ClienteSchema),
  complejosRecientes: z.array(ComplejoSchema),
  /** Permisos creados últimos 7d — señal onboarding. `z.any()` para evitar TS7056. */
  permisosRecientes: z.array(z.any()),
});

// ─── Type exports ───────────────────────────────────────────────────────────

export type IDashboardComplejoMovimientosPorHora = z.infer<
  typeof DashboardComplejoMovimientosPorHoraSchema
>;
export type IDashboardComplejoMovimientosPorCategoria = z.infer<
  typeof DashboardComplejoMovimientosPorCategoriaSchema
>;
export type IDashboardComplejoMovimientosPorDia = z.infer<
  typeof DashboardComplejoMovimientosPorDiaSchema
>;
export type IDashboardComplejoMovimientos = z.infer<
  typeof DashboardComplejoMovimientosSchema
>;
export type IDashboardComplejoVisitasAdentro = z.infer<
  typeof DashboardComplejoVisitasAdentroSchema
>;
export type IDashboardComplejoVisitasEsperadas = z.infer<
  typeof DashboardComplejoVisitasEsperadasSchema
>;
export type IDashboardComplejoVisitas = z.infer<
  typeof DashboardComplejoVisitasSchema
>;
export type IDashboardComplejoEmergencias = z.infer<
  typeof DashboardComplejoEmergenciasSchema
>;
export type IDashboardComplejoSolicitudes = z.infer<
  typeof DashboardComplejoSolicitudesSchema
>;
export type IDashboardComplejoHardwareItem = z.infer<
  typeof DashboardComplejoHardwareItemSchema
>;
export type IDashboardComplejoHardware = z.infer<
  typeof DashboardComplejoHardwareSchema
>;
export type IDashboardComplejoPublicaciones = z.infer<
  typeof DashboardComplejoPublicacionesSchema
>;
export type IDashboardComplejoTurnos = z.infer<
  typeof DashboardComplejoTurnosSchema
>;
export type IDashboardComplejoArchivados = z.infer<
  typeof DashboardComplejoArchivadosSchema
>;
export type IDashboardComplejoCobertura = z.infer<
  typeof DashboardComplejoCoberturaSchema
>;
export type IDashboardComplejoPresenciaPorCategoria = z.infer<
  typeof DashboardComplejoPresenciaPorCategoriaSchema
>;
export type IDashboardComplejoPresencia = z.infer<
  typeof DashboardComplejoPresenciaSchema
>;
// `DashboardComplejoSchema` está anotado como `z.ZodObject<z.ZodRawShape>` (ver
// arriba) para evitar TS7056 — eso colapsa `z.infer<>` a `Record<string, unknown>`.
// Re-declaramos el tipo manualmente componiéndolo de los sub-tipos, que sí
// conservan inferencia precisa. La forma debe seguir el shape del schema.
export interface IDashboardComplejo {
  idComplejo: string;
  generadoEn: string;
  movimientos: IDashboardComplejoMovimientos;
  visitas: IDashboardComplejoVisitas;
  emergencias: IDashboardComplejoEmergencias;
  solicitudes: IDashboardComplejoSolicitudes;
  hardware: IDashboardComplejoHardware;
  publicaciones: IDashboardComplejoPublicaciones;
  turnos: IDashboardComplejoTurnos;
  archivados: IDashboardComplejoArchivados;
  cobertura: IDashboardComplejoCobertura;
  presencia: IDashboardComplejoPresencia;
}
export type IEstadoUFMapa = z.infer<typeof EstadoUFMapaSchema>;
export type ICoberturaUFMapa = z.infer<typeof CoberturaUFMapaSchema>;
export type IDashboardMapaUF = z.infer<typeof DashboardMapaUFSchema>;
export type IDashboardMapaAcceso = z.infer<typeof DashboardMapaAccesoSchema>;
export type IDashboardMapaEmergencia = z.infer<
  typeof DashboardMapaEmergenciaSchema
>;
export type IDashboardMapaComplejo = z.infer<typeof DashboardMapaComplejoSchema>;
export type IDashboardUFVisitas = z.infer<typeof DashboardUFVisitasSchema>;
export type IDashboardUFMovimientos = z.infer<
  typeof DashboardUFMovimientosSchema
>;
export type IDashboardUFVehiculos = z.infer<typeof DashboardUFVehiculosSchema>;
export type IDashboardUFPublicaciones = z.infer<
  typeof DashboardUFPublicacionesSchema
>;
export type IDashboardUFTurnos = z.infer<typeof DashboardUFTurnosSchema>;
export type IDashboardUFTickets = z.infer<typeof DashboardUFTicketsSchema>;
export type IDashboardUFContactos = z.infer<typeof DashboardUFContactosSchema>;
// `DashboardUFSchema` está anotado como `z.ZodObject<z.ZodRawShape>` (ver arriba)
// para evitar TS7056 — eso colapsa `z.infer<>` a `Record<string, unknown>`.
// Re-declaramos el tipo manualmente componiéndolo de los sub-tipos, que sí
// conservan inferencia precisa. Mismo patrón que `IDashboardComplejo`. La forma
// debe seguir el shape del schema.
export interface IDashboardUF {
  idPermiso: string;
  idUnidadFuncional: string;
  idComplejo: string;
  generadoEn: string;
  visitas: IDashboardUFVisitas;
  movimientos: IDashboardUFMovimientos;
  vehiculos: IDashboardUFVehiculos;
  publicaciones: IDashboardUFPublicaciones;
  turnos: IDashboardUFTurnos;
  tickets: IDashboardUFTickets;
  contactos: IDashboardUFContactos;
}
export type IDashboardClienteComplejoRow = z.infer<
  typeof DashboardClienteComplejoRowSchema
>;
export type IDashboardClientePermisosPorCategoria = z.infer<
  typeof DashboardClientePermisosPorCategoriaSchema
>;
export type IDashboardCliente = z.infer<typeof DashboardClienteSchema>;
export type IDashboardProveedorClienteRow = z.infer<
  typeof DashboardProveedorClienteRowSchema
>;
export type IDashboardProveedor = z.infer<typeof DashboardProveedorSchema>;
export type IDashboardMantenimientoTickets = z.infer<
  typeof DashboardMantenimientoTicketsSchema
>;
export type IDashboardMantenimientoAlerta = z.infer<
  typeof DashboardMantenimientoAlertaSchema
>;
export type IDashboardMantenimientoAlumbrado = z.infer<typeof DashboardMantenimientoAlumbradoSchema>;
export type IDashboardMantenimientoBombeo = z.infer<
  typeof DashboardMantenimientoBombeoSchema
>;
export type IDashboardMantenimientoPersonal = z.infer<
  typeof DashboardMantenimientoPersonalSchema
>;
export type IDashboardMantenimiento = z.infer<
  typeof DashboardMantenimientoSchema
>;
