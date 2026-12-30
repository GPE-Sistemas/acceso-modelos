import { z } from "zod";
import { ClienteSchema } from "./cliente";
import { ComplejoSchema } from "./complejo";
import { PermisoSchema } from "./permiso";
import { UnidadFuncionalSchema } from "./unidad-funcional";
import { VehiculoSchema } from "./vehiculo";
import { VisitanteSchema } from "./visitante";

export const TipoEventoVisitaSchema = z.enum([
  "Particular",
  "Servicio",
  "Retiro",
  "Entrega",
]);
export const EstadoEventoVisitaSchema = z.enum([
  "Pendiente",
  "Activa",
  "Parcial",
  "Cerrada",
  "Vencida",
]);
export const CreadoPorEventoVisitaSchema = z.enum(["Propietario", "Guardia"]);

/**
 * Canal por el que se cargó el evento. Ausente = formulario de la app/web.
 * `Asistente`: lo confirmó el residente desde una propuesta del asistente IA
 * (D70) — métricas de adopción y auditoría de errores del modelo.
 */
export const OrigenEventoVisitaSchema = z.enum(["Asistente"]);
export const EstadoAprobacionEventoVisitaSchema = z.enum([
  "Pendiente",
  "Aprobado",
  "Rechazado",
]);

export const RecurrenciaEventoVisitaSchema = z.object({
  /** 0..6 (0=domingo). Si incluye los 7, equivale a "todos los días". */
  diasSemana: z.array(z.number()).max(7),
  /** 'HH:mm' — ventana intra-día opcional */
  horaDesde: z.string().optional(),
  /** 'HH:mm' — si horaHasta < horaDesde se interpreta cruzando medianoche. */
  horaHasta: z.string().optional(),
});

export type ITipoEventoVisita = z.infer<typeof TipoEventoVisitaSchema>;
export type IEstadoEventoVisita = z.infer<typeof EstadoEventoVisitaSchema>;
export type ICreadoPorEventoVisita = z.infer<typeof CreadoPorEventoVisitaSchema>;
export type IOrigenEventoVisita = z.infer<typeof OrigenEventoVisitaSchema>;
export type IEstadoAprobacionEventoVisita = z.infer<
  typeof EstadoAprobacionEventoVisitaSchema
>;
export type IRecurrenciaEventoVisita = z.infer<
  typeof RecurrenciaEventoVisitaSchema
>;

export const EventoVisitaSchema = z.object({
  _id: z.string().optional(),
  fechaCreacion: z.string().optional(),
  /**
   * Timestamp de la última mutación (ISO 8601). Anti-eco cross-edge:
   * el caller (edge) puede setearlo explícito para preservar el momento
   * exacto del write original a través del bridge; si se omite, el
   * server (acceso-datos) lo defaultea a `new Date().toISOString()`.
   * Doc 17 § Tipo A — último-write-wins por este campo.
   */
  fechaActualizacion: z.string().optional(),
  idCliente: z.string().optional(),
  idComplejo: z.string().optional(),
  /** Unidad del propietario que autoriza (contexto del creador) */
  idUnidadFuncional: z.string().optional(),
  /** Destino real de la visita (puede diferir de idUnidadFuncional) */
  idUnidadFuncionalDestino: z.string().optional(),
  /** Quien creó el evento (propietario o guardia) */
  idPermiso: z.string().optional(),
  creadoPor: CreadoPorEventoVisitaSchema.optional(),
  tipo: TipoEventoVisitaSchema.optional(),
  idsVisitantes: z.array(z.string()).optional(),
  idsVehiculos: z.array(z.string()).optional(),
  fechaDesde: z.string().optional(),
  fechaHasta: z.string().optional(),
  estado: EstadoEventoVisitaSchema.optional(),
  /** Si true: egreso no cierra el evento; cierre solo por vencimiento de ventana */
  permiteAccesoMultiple: z.boolean().optional(),
  /** Cache: unión de idsVisitantesAplicados de los vínculos tipo 'Ingreso' */
  idsVisitantesIngresados: z.array(z.string()).optional(),
  /** Cache: idsVisitantesIngresados − idsVisitantesEgresados */
  idsVisitantesAdentro: z.array(z.string()).optional(),
  observaciones: z.string().optional(),
  /** Recurrencia (presencia => evento recurrente). Reusa fechaDesde/fechaHasta del evento. */
  recurrencia: RecurrenciaEventoVisitaSchema.optional(),
  // Aprobación UF (regla actual)
  estadoAprobacion: EstadoAprobacionEventoVisitaSchema.optional(),
  aprobadoPorIdPermiso: z.string().optional(),
  fechaAprobacion: z.string().optional(),
  motivoRechazo: z.string().optional(),
  /**
   * `true` cuando la aprobación la forzó un permiso con
   * `Visitas - Forzar aprobación de eventos` (típicamente el guardia en la
   * garita, con el propietario autorizando de palabra) en lugar del
   * responsable de la UF. El quién/cuándo siguen en `aprobadoPorIdPermiso` /
   * `fechaAprobacion`: este flag sólo marca el origen del acto.
   */
  aprobacionForzada: z.boolean().optional(),
  /** Texto libre opcional que deja el guardia al forzar (ej. "autorizó el propietario en garita"). */
  motivoAprobacionForzada: z.string().optional(),
  // Aprobación recurrente (admin Complejo). Sólo aplica si recurrencia presente.
  estadoAprobacionRecurrente: EstadoAprobacionEventoVisitaSchema.optional(),
  aprobadoRecurrentePorIdPermiso: z.string().optional(),
  fechaAprobacionRecurrente: z.string().optional(),
  motivoRechazoRecurrente: z.string().optional(),
  /**
   * Baja lógica de una visita RECURRENTE (`PUT /eventos-visita/:id/eliminar-recurrente`,
   * acción `Visitas - Aprobar eventos recurrentes`). Al eliminarla acceso-api
   * además pone `estado: 'Cerrada'`, así sale sola del panel y de las cachés de
   * activos; el flag es lo que la saca de los listados y conserva el motivo.
   * Se rechaza con gente adentro. Lo setea sólo el endpoint (omitido de Create/Update).
   */
  eliminado: z.boolean().optional(),
  /** Motivo obligatorio de la baja: se le notifica a la UF (push `visita_eliminada`). */
  motivoEliminacion: z.string().optional(),
  eliminadoPorIdPermiso: z.string().optional(),
  fechaEliminacion: z.string().optional(),
  /**
   * Link al turno que originó este evento (cuando se auto-genera al aprobar
   * un turno con invitados). `null`/ausente = evento creado manualmente.
   */
  idTurno: z.string().optional(),
  /**
   * Link a la obra que originó este evento (acceso del personal de obra,
   * auto-generado al aprobar la obra — módulo Obras, doc 35). Suspender /
   * anular / finalizar la obra cancela el evento.
   */
  idObra: z.string().optional(),
  origen: OrigenEventoVisitaSchema.optional(),
  // Populate
  cliente: ClienteSchema.optional(),
  complejo: ComplejoSchema.optional(),
  unidadFuncional: UnidadFuncionalSchema.optional(),
  unidadFuncionalDestino: UnidadFuncionalSchema.optional(),
  permiso: PermisoSchema.optional(),
  visitantes: z.array(VisitanteSchema).optional(),
  vehiculos: z.array(VehiculoSchema).optional(),
  aprobadoPorPermiso: PermisoSchema.optional(),
  aprobadoRecurrentePorPermiso: PermisoSchema.optional(),
});

export const CreateEventoVisitaSchema = EventoVisitaSchema.omit({
  _id: true,
  fechaCreacion: true,
  cliente: true,
  complejo: true,
  unidadFuncional: true,
  unidadFuncionalDestino: true,
  permiso: true,
  visitantes: true,
  vehiculos: true,
  aprobadoPorPermiso: true,
  aprobadoRecurrentePorPermiso: true,
  eliminado: true,
  motivoEliminacion: true,
  eliminadoPorIdPermiso: true,
  fechaEliminacion: true,
});

export const UpdateEventoVisitaSchema = CreateEventoVisitaSchema.partial();

/** Body de `PUT /eventos-visita/:id/eliminar-recurrente`. El motivo es obligatorio. */
export const EliminarRecurrenteEventoVisitaSchema = z.object({
  motivo: z.string().min(1).max(500),
});

export type IEventoVisita = z.infer<typeof EventoVisitaSchema>;
export type ICreateEventoVisita = z.infer<typeof CreateEventoVisitaSchema>;
export type IUpdateEventoVisita = z.infer<typeof UpdateEventoVisitaSchema>;
export type IEliminarRecurrenteEventoVisita = z.infer<typeof EliminarRecurrenteEventoVisitaSchema>;
