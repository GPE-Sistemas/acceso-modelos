import { z } from "zod";
import { TipoActividadSchema } from "./tipo-actividad";

/**
 * Ventana de disponibilidad. Soporta horarios cortados (lunes 8-12 + 15-20) usando
 * múltiples bloques con los mismos `diasSemana` o bloques separados por día.
 */
export const HorarioPlantillaTurnoSchema = z.object({
  /** Días aplicables al bloque. 0 = Domingo ... 6 = Sábado. */
  diasSemana: z.array(z.number().int().min(0).max(6)),
  /** "HH:mm" local, inclusive. */
  horaDesde: z.string(),
  /** "HH:mm" local, exclusive. */
  horaHasta: z.string(),
});

/**
 * Modalidad de uso del recurso. Una plantilla puede ofrecer varias
 * (ej.: pádel 2 = 60 min, pádel 4 = 90 min). Subdoc con `_id` propio
 * para que `ITurno` referencie la modalidad concreta usada.
 */
export const ModalidadTurnoSchema = z.object({
  _id: z.string().optional(),
  nombre: z.string(),
  duracionMin: z.number().int().positive(),
  /** Cantidad estándar de participantes de la modalidad. */
  cantidadParticipantes: z.number().int().positive(),
  /** Capacidad simultánea para actividades grupales (gimnasio, clase). Si ausente = 1 grupo/turno. */
  cupoPersonasMaxSimultaneas: z.number().int().positive().optional(),
  costo: z.number().nonnegative().optional(),
  costoLuz: z.number().nonnegative().optional(),
  requiereLuz: z.boolean().optional(),
  requiereInstructor: z.boolean().optional(),
  idPermisoInstructorDefault: z.string().optional(),
});

/**
 * Escalón de precio de invitados: precio TOTAL cobrado cuando el turno lleva
 * exactamente `cantidad` invitados (no es un unitario).
 * Ej.: `{cantidad: 1, precioTotal: 7300}`, `{cantidad: 2, precioTotal: 14100}`.
 *
 * Si el turno lleva más invitados que el último escalón, cada invitado extra
 * se cobra al unitario más barato de la escala (`min(precioTotal / cantidad)`).
 */
export const EscalonInvitadosSchema = z.object({
  cantidad: z.number().int().positive(),
  precioTotal: z.number().nonnegative(),
});

/**
 * Precio de una modalidad dentro de una tarifa. Lo que no se define cae al
 * `costo` / `costoLuz` de la modalidad.
 */
export const CostoModalidadTarifaSchema = z.object({
  /** `_id` del subdoc en `IPlantillaTurno.modalidades`. */
  idModalidad: z.string(),
  costo: z.number().nonnegative().optional(),
  costoLuz: z.number().nonnegative().optional(),
});

/**
 * Tarifa por tipo de día. Permite cobrar distinto, por ejemplo, de lunes a
 * viernes y los sábados, domingos y feriados.
 *
 * Resolución (acceso-api): si la fecha local del turno es feriado del
 * complejo, aplica la primera tarifa con `aplicaFeriados`; si no, la primera
 * cuyos `diasSemana` incluyan el día. Sin tarifa que aplique, rigen los
 * precios base de la plantilla (`modalidades[].costo/costoLuz`,
 * `costoPorInvitado`). Un feriado tiene prioridad sobre el día de la semana.
 */
export const TarifaPlantillaTurnoSchema = z.object({
  _id: z.string().optional(),
  /** Ej.: "Días hábiles", "Fin de semana y feriados". */
  nombre: z.string().optional(),
  /** 0 = Domingo ... 6 = Sábado. */
  diasSemana: z.array(z.number().int().min(0).max(6)),
  /** Si true, la tarifa aplica a los feriados del complejo (ver `IFeriado`). */
  aplicaFeriados: z.boolean().optional(),
  /** Precio por modalidad para este tipo de día. */
  costosModalidades: z.array(CostoModalidadTarifaSchema).optional(),
  /**
   * Escala de precios de invitados para este tipo de día. Si está vacía o
   * ausente, los invitados se cobran `cantidad × costoPorInvitado`.
   */
  escalonesInvitados: z.array(EscalonInvitadosSchema).optional(),
});

/**
 * Plantilla de turnos configurada por el admin del complejo.
 * Define qué tipo de actividad ofrece, sobre qué recursos, en qué horarios,
 * con qué modalidades y reglas (cupos, anticipación, cancelación).
 *
 * La aprobación NO se modela acá — sigue el patrón de `IEventoVisita`:
 * si el creador del turno tiene la acción `Turnos - Aprobar turnos`, queda Aprobado;
 * si no, queda Pendiente y otro permiso UF de la misma UF con la acción lo aprueba.
 */
export const PlantillaTurnoSchema = z.object({
  _id: z.string().optional(),
  idCliente: z.string().optional(),
  idComplejo: z.string().optional(),
  fechaCreacion: z.string().optional(),
  habilitado: z.boolean().optional(),
  nombre: z.string().optional(),
  idTipoActividad: z.string().optional(),
  /** Subset de `tipoActividad.idsUnidadesFuncionales` donde aplica esta plantilla. */
  idsUnidadesFuncionales: z.array(z.string()).optional(),
  /** Ventanas de disponibilidad. Soporta horarios cortados. */
  horarios: z.array(HorarioPlantillaTurnoSchema).optional(),
  modalidades: z.array(ModalidadTurnoSchema).optional(),
  /** Si true, los turnos creados con esta plantilla pueden tener `recurrencia`. */
  permiteRecurrencia: z.boolean().optional(),
  /** Si true, al reservar se exigen datos de participantes (no anónimos). */
  requiereDatosParticipantes: z.boolean().optional(),
  permiteInvitados: z.boolean().optional(),
  maxInvitados: z.number().int().nonnegative().optional(),
  /** Precio lineal por invitado. Rige cuando la tarifa del día no define `escalonesInvitados`. */
  costoPorInvitado: z.number().nonnegative().optional(),
  /** Tarifas por tipo de día (hábil / fin de semana / feriado). Opcional. */
  tarifas: z.array(TarifaPlantillaTurnoSchema).optional(),
  /** Cupos por UF reservante. */
  cupoMaxPorDia: z.number().int().positive().optional(),
  cupoMaxPorSemana: z.number().int().positive().optional(),
  cupoMaxPorMes: z.number().int().positive().optional(),
  /** Antelación mínima en horas para reservar (no se puede sacar a menos de X horas). */
  horasMinAnticipacion: z.number().nonnegative().optional(),
  /** Antelación máxima en días para reservar (no se puede sacar a más de X días). */
  diasMaxAnticipacion: z.number().nonnegative().optional(),
  /** Horas previas a `fechaInicio` dentro de las cuales cancelar cuenta como no-show. */
  horasLimiteCancelacionGratis: z.number().nonnegative().optional(),
  /** Días que la UF queda bloqueada para esta plantilla tras un no-show. */
  bloqueoDiasPorNoShow: z.number().int().nonnegative().optional(),
  // Populate — los pesados (UF, populates anidados) van como `z.any()` para no inflar inferencia.
  tipoActividad: TipoActividadSchema.optional(),
  cliente: z.any().optional(),
  complejo: z.any().optional(),
  unidadesFuncionales: z.any().optional(),
});

export const CreatePlantillaTurnoSchema = PlantillaTurnoSchema.omit({
  _id: true,
  fechaCreacion: true,
  cliente: true,
  complejo: true,
  tipoActividad: true,
  unidadesFuncionales: true,
});

export const UpdatePlantillaTurnoSchema = CreatePlantillaTurnoSchema.partial();

export type IHorarioPlantillaTurno = z.infer<typeof HorarioPlantillaTurnoSchema>;
export type IModalidadTurno = z.infer<typeof ModalidadTurnoSchema>;
export type IEscalonInvitados = z.infer<typeof EscalonInvitadosSchema>;
export type ICostoModalidadTarifa = z.infer<typeof CostoModalidadTarifaSchema>;
export type ITarifaPlantillaTurno = z.infer<typeof TarifaPlantillaTurnoSchema>;
export type IPlantillaTurno = z.infer<typeof PlantillaTurnoSchema>;
export type ICreatePlantillaTurno = z.infer<typeof CreatePlantillaTurnoSchema>;
export type IUpdatePlantillaTurno = z.infer<typeof UpdatePlantillaTurnoSchema>;
