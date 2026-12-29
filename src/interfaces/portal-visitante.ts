import { z } from "zod";
import {
  RecurrenciaEventoVisitaSchema,
  TipoEventoVisitaSchema,
} from "./evento-visita";
import { RecorridoVisitanteSchema } from "./recorrido-visitante";

/**
 * Contratos del portal del visitante recurrente con credencial (D63, doc 50).
 * Rutas `/portal-visitante/*` de acceso-api.
 */

/**
 * `POST /portal-visitante/reclamar` — el visitante, ya logueado (Google/Apple),
 * asocia su cuenta al permiso `Visitante` usando el token del link de invitación
 * de una visita (puntual o recurrente) aprobada y sin terminar. El DNI tiene que
 * coincidir con el del visitante de ese link: el link viaja por WhatsApp y podría
 * reenviarse.
 */
export const ReclamarPermisoVisitanteSchema = z.object({
  token: z.string().min(1),
  dni: z.string().min(1),
});

/**
 * Una visita del visitante, tal como la ve él (§9): recurrente vigente, o
 * puntual aprobada y sin terminar (D80; sin `recurrencia`).
 */
export const VisitaDeVisitanteSchema = z.object({
  idEventoVisita: z.string(),
  /** El `IVisitante` de esa UF que apunta al permiso. */
  idVisitante: z.string(),
  idUnidadFuncional: z.string().optional(),
  /** Número de la UF de destino (decisión 11). */
  numeroUnidadFuncional: z.number().optional(),
  nombreUnidadFuncional: z.string().optional(),
  /** Nombre de quien creó la visita (decisión 11). */
  invitadoPor: z.string().optional(),
  tipo: TipoEventoVisitaSchema.optional(),
  recurrencia: RecurrenciaEventoVisitaSchema.optional(),
  fechaDesde: z.string().optional(),
  fechaHasta: z.string().optional(),
  /**
   * Si la franja de la visita contiene el momento de la consulta: la de la
   * recurrencia, o `fechaDesde`–`fechaHasta` en una puntual.
   */
  enHorario: z.boolean(),
  /** Si está dentro del destino marcado vigente. */
  marcada: z.boolean(),
});

/**
 * `PUT /portal-visitante/destino`. Reemplaza la lista completa: para sumar o
 * quitar un lote la app reenvía todos los marcados (D65 decisión 9). `hasta`
 * ausente = el fin de franja de hoy más tardío entre las visitas marcadas (o
 * fin del día si alguna no tiene horario).
 */
export const MarcarDestinoVisitanteSchema = z.object({
  idsEventosVisita: z.array(z.string()).min(1),
  hasta: z.string().optional(),
});

/**
 * `POST /portal-visitante/recorrido/paradas` — "Voy a este lote" (D65, doc 52).
 * Cierra la parada abierta (push de salida a esa UF) y abre una en este evento
 * (push de llegada). Mismo lote que la parada abierta = no-op.
 */
export const MarcarParadaRecorridoSchema = z.object({
  idEventoVisita: z.string().min(1),
});

/** Un lote que el visitante puede elegir estando adentro en modo recorrido. */
export const LoteRecorridoSchema = VisitaDeVisitanteSchema.extend({
  /** Estaba vinculado al ingreso. `false` = "Otros lotes en horario". */
  candidato: z.boolean(),
});

/**
 * `GET /portal-visitante/recorrido`. `recorrido` = `null` cuando no está
 * adentro en modo recorrido (afuera, o adentro con una sola UF): la app
 * muestra entonces "Mis lugares" como antes.
 */
export const RecorridoDeVisitanteSchema = z.object({
  recorrido: RecorridoVisitanteSchema.nullable(),
  /** Candidatos primero; vacío si `recorrido` es `null`. */
  lotes: z.array(LoteRecorridoSchema),
});

/**
 * Lugar en los terminales faciales del complejo (§6): `capacidad` es la menor
 * entre los terminales faciales habilitados; `ocupadas`, las credenciales
 * faciales no revocadas del complejo, contadas en el cloud.
 */
export const LugarFacialSchema = z.object({
  capacidad: z.number().int().nonnegative(),
  ocupadas: z.number().int().nonnegative(),
  disponibles: z.number().int(),
});

/** `POST /portal-visitante/credencial` — el propio visitante, desde su app. */
export const CargarMiCredencialVisitanteSchema = z.object({
  /** objectName en el bucket privado (`credenciales-faciales/...`). */
  fotoCredencial: z.string().min(1),
});

/**
 * `POST /portal-visitante/credencial-por-guardia` — el guardia, en el momento
 * de la visita (§5.2). Crea el permiso sin cuenta si la persona no lo tiene.
 */
export const CargarCredencialVisitantePorGuardiaSchema = z.object({
  idEventoVisita: z.string().min(1),
  idVisitante: z.string().min(1),
  fotoCredencial: z.string().min(1),
});

/**
 * `POST /portal-visitante/confirmar-credencial` — el guardia verificó, con el
 * documento, que la persona que tiene adelante es la del visitante (D80). Vale
 * para quien cargó la foto por link o desde la app, y para quien activó la app y
 * todavía no tiene foto. Acción `Visitas - Cargar credencial de visitante`.
 *
 * acceso-api une al visitante con los demás permisos de esa persona (por DNI) y
 * queda uno solo en uso, con una sola foto facial: la que el guardia verificó.
 *
 * Cuentas: ninguna recibe una credencial sin que el guardia la haya verificado.
 *  - Dos cuentas distintas: 409 `CuentasDistintas`, no se modifica nada. El
 *    complejo libera la que no sea de la persona y se vuelve a confirmar.
 *  - Una cuenta: queda en el permiso que sigue en uso, y `cuentaVerificada`
 *    tiene que ser su usuario; si falta o no coincide, 409 `CuentaSinVerificar`.
 */
export const ConfirmarCredencialVisitanteSchema = z.object({
  idEventoVisita: z.string().min(1),
  idVisitante: z.string().min(1),
  /**
   * La foto que el guardia tiene a la vista, de cualquiera de los permisos de la
   * persona. Ausente sólo si no tiene ninguna.
   */
  idCredencial: z.string().min(1).optional(),
  /** Usuario de la cuenta que el guardia verificó que es de la persona. */
  cuentaVerificada: z.string().min(1).optional(),
});

export const ConfirmarCredencialVisitanteRespuestaSchema = z.object({
  idPermisoVisitante: z.string(),
  /** Ausente si la persona todavía no cargó ninguna foto. */
  idCredencial: z.string().optional(),
});

/** Códigos de rechazo (campo `codigo` del error 409) de la confirmación. */
export const MotivoRechazoConfirmarCredencialVisitanteSchema = z.enum([
  /** El visitante no tiene DNI, o la visita no está aprobada o ya terminó. */
  "VisitaNoAdmite",
  /** La foto enviada ya no es la vigente, o hay una foto y no se envió. */
  "FotoCambiada",
  /** La persona figura con dos cuentas distintas. */
  "CuentasDistintas",
  /** Hay una cuenta y `cuentaVerificada` falta o no coincide. */
  "CuentaSinVerificar",
]);

export type IReclamarPermisoVisitante = z.infer<
  typeof ReclamarPermisoVisitanteSchema
>;
export type IVisitaDeVisitante = z.infer<typeof VisitaDeVisitanteSchema>;
export type IMarcarDestinoVisitante = z.infer<
  typeof MarcarDestinoVisitanteSchema
>;
export type IMarcarParadaRecorrido = z.infer<
  typeof MarcarParadaRecorridoSchema
>;
export type ILoteRecorrido = z.infer<typeof LoteRecorridoSchema>;
export type IRecorridoDeVisitante = z.infer<typeof RecorridoDeVisitanteSchema>;
export type ILugarFacial = z.infer<typeof LugarFacialSchema>;
export type ICargarMiCredencialVisitante = z.infer<
  typeof CargarMiCredencialVisitanteSchema
>;
export type ICargarCredencialVisitantePorGuardia = z.infer<
  typeof CargarCredencialVisitantePorGuardiaSchema
>;
export type IConfirmarCredencialVisitante = z.infer<
  typeof ConfirmarCredencialVisitanteSchema
>;
export type IConfirmarCredencialVisitanteRespuesta = z.infer<
  typeof ConfirmarCredencialVisitanteRespuestaSchema
>;
export type IMotivoRechazoConfirmarCredencialVisitante = z.infer<
  typeof MotivoRechazoConfirmarCredencialVisitanteSchema
>;
