import { z } from "zod";
import { OrigenCapturaCredencialSchema } from "./credencial";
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
 *
 * D80: si la cuenta ya tiene un permiso `Visitante` en ese complejo y el DNI de
 * la invitación coincide con el de su credencial, la visita se suma a ese permiso
 * sin esperar al guardia: lo que une es la cuenta, no sólo el DNI. Sumarla no
 * cuenta como confirmación (`identidadVisitante` queda como estaba). Con otra
 * cuenta, otro complejo u otro DNI queda separada hasta que el guardia confirme.
 *
 * `IVisitante.permisoVisitantePorDni` no frena a la cuenta que ya tiene ese
 * permiso: esa suma la visita. Frena a las que todavía no lo tienen.
 *
 * Una cuenta que el guardia liberó de ese permiso
 * (`identidadVisitante.cuentasLiberadas`) no lo reclama ni le suma visitas, desde
 * ningún link: 409 con `codigo` `CuentaLiberada`
 * (`MotivoRechazoReclamarPermisoVisitanteSchema`), sin datos de la persona.
 */
export const ReclamarPermisoVisitanteSchema = z.object({
  token: z.string().min(1),
  dni: z.string().min(1),
});

/** Códigos de rechazo (campo `codigo` del error 409) de reclamar. */
export const MotivoRechazoReclamarPermisoVisitanteSchema = z.enum([
  /**
   * El guardia liberó esta cuenta de la credencial. La respuesta lleva sólo
   * `codigo` y un mensaje genérico: si fue un error, lo corrige el guardia
   * volviendo a confirmar a la persona.
   */
  "CuentaLiberada",
]);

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
  idsEventosVisita: z.array(z.string()).min(1).max(500),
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
 * La pantalla las pide antes (`CuentasParaConfirmarRespuestaSchema`) y el guardia
 * elige cuál es de la persona, o ninguna.
 *  - La elegida queda en el permiso que sigue en uso. Las demás se liberan en el
 *    mismo paso: dejan de estar asociadas, ya no ven las visitas ni la foto y
 *    quedan en `identidadVisitante.cuentasLiberadas`.
 *  - Un error se corrige confirmando otra vez: la pantalla muestra también las
 *    liberadas y, si el guardia elige una, sale de la lista y queda como la
 *    cuenta de la persona. Las que no elige siguen liberadas.
 *  - `cuentasVistas` lleva todas las mostradas, asociadas y liberadas, y
 *    `cuentasLiberadasVistas` cuáles de ellas estaban marcadas como liberadas.
 *  - Si hoy cambió cualquiera de los dos conjuntos (una cuenta nueva, una que ya
 *    no está, o una que pasó de asociada a liberada o al revés): 409
 *    `CuentasCambiadas`, no se modifica nada.
 *  - `cuentaVerificada` tiene que ser `null` o una de `cuentasVistas` (400).
 *
 * La foto es de la persona y no de la cuenta: si el guardia verificó una que
 * había cargado una cuenta liberada, se conserva. Si la foto no es de la persona,
 * primero se carga otra (`credencial-por-guardia`) y después se confirma.
 *
 * Los demás visitantes que quedan en ese permiso pasan a
 * `permisoVisitantePorDni`: desde sus links no se activa la credencial en una
 * cuenta que todavía no la tenga.
 */
export const ConfirmarCredencialVisitanteSchema = z.object({
  idEventoVisita: z.string().min(1),
  idVisitante: z.string().min(1),
  /**
   * La foto que el guardia tiene a la vista, de cualquiera de los permisos de la
   * persona. Ausente sólo si no tiene ninguna.
   */
  idCredencial: z.string().min(1).optional(),
  /**
   * Los `usuario` de todas las cuentas que la pantalla le mostró al guardia,
   * incluidas las liberadas. Vacío si no había ninguna.
   */
  cuentasVistas: z.array(z.string().min(1)),
  /** Las de `cuentasVistas` que se mostraron como liberadas. */
  cuentasLiberadasVistas: z.array(z.string().min(1)),
  /**
   * La cuenta que el guardia verificó que es de la persona. `null` = ninguna, y
   * se liberan todas las asociadas. Obligatorio: si falta se rechaza.
   */
  cuentaVerificada: z.string().min(1).nullable(),
});

/**
 * `GET /portal-visitante/confirmar-credencial` — las cuentas asociadas hoy a la
 * persona y las que se le liberaron, para que el guardia las reconozca antes de
 * confirmar, y sus fotos faciales. Misma acción que la confirmación.
 */
export const CuentasParaConfirmarQuerySchema = z.object({
  idEventoVisita: z.string().min(1),
  idVisitante: z.string().min(1),
});

export const CuentaDeVisitanteSchema = z.object({
  /** Identifica la cuenta: es lo que se devuelve al confirmar. */
  usuario: z.string(),
  nombre: z.string().optional(),
  email: z.string().optional(),
  /** El guardia la liberó antes: elegirla la vuelve a asociar. */
  liberada: z.boolean(),
});

export const FotoDeVisitanteSchema = z.object({
  /** Es lo que se devuelve al confirmar. */
  idCredencial: z.string(),
  /** URL firmada de la foto: vence, no se guarda. */
  url: z.string(),
  origen: OrigenCapturaCredencialSchema.optional(),
  /** Timestamp ISO de cuando se cargó la foto. */
  fecha: z.string().optional(),
});

export const CuentasParaConfirmarRespuestaSchema = z.object({
  cuentas: z.array(CuentaDeVisitanteSchema),
  /**
   * Las fotos faciales de todos los permisos de la persona: las mismas contra
   * las que valida la confirmación. Vacío si no tiene ninguna. Con varias, el
   * guardia elige una (`idCredencial`) y al confirmar se borran las demás.
   */
  fotos: z.array(FotoDeVisitanteSchema),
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
  /** Las cuentas, asociadas o liberadas, ya no son las que vio el guardia. */
  "CuentasCambiadas",
]);

export type IReclamarPermisoVisitante = z.infer<
  typeof ReclamarPermisoVisitanteSchema
>;
export type IMotivoRechazoReclamarPermisoVisitante = z.infer<
  typeof MotivoRechazoReclamarPermisoVisitanteSchema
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
export type ICuentasParaConfirmarQuery = z.infer<
  typeof CuentasParaConfirmarQuerySchema
>;
export type ICuentaDeVisitante = z.infer<typeof CuentaDeVisitanteSchema>;
export type IFotoDeVisitante = z.infer<typeof FotoDeVisitanteSchema>;
export type ICuentasParaConfirmarRespuesta = z.infer<
  typeof CuentasParaConfirmarRespuestaSchema
>;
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
