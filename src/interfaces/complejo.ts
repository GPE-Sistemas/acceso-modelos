import { z } from "zod";
import { ClienteSchema } from "./cliente";
import { GeoJSONMultiPolygonSchema } from "../auxiliares/geojson";
import { ZonaHorariaMinutosSchema } from "./perfil-decodificacion";

/**
 * Esquema de identificador de PIN del complejo (terminales de teclado HIK, ej.
 * DS-K1T502DBFWX-C). El `employeeNo` del device-user de teclado se compone como
 * `pad(IUnidadFuncional.numero, digitosUF) + pad(ICredencial.datos.numeroUsuarioUF, digitosUsuario)`.
 * El vecino tipea ese identificador en el teclado. Configurable por barrio.
 *
 * Modo:
 *  - `IdentificadorComoPin` (C, CONFIRMADO en vivo 2026-07-08): el código ES el
 *    PIN. `codigo = pad(UF.numero, digitosUF) + pad(permiso.identificador, digitosUsuario)`
 *    (6 díg) se enrola a la vez como `employeeNo` Y como `password` del device-user.
 *    El vecino tipea solo el código + `#` (el terminal HIK autentica por password-solo,
 *    matchea el user por password → concede). Único por construcción (UF.numero único +
 *    identificador único en la UF), sin secreto. `identificador` es auto-asignado por
 *    acceso-api en el permiso; NO usa `ICredencial.datos.numeroUsuarioUF` ni `digitosPin`.
 *    Es el modo estándar cuando la única credencial es PIN (sin tarjeta/huella).
 *  - `IdentificadorYPin` (B): tipea `id + # + PIN` personal. verifyMode con `Pw`.
 *  - `IdentificadorSolo` (A, a verificar contra el device): tipea solo el `id`, sin PIN.
 *    Depende de que el terminal conceda por employeeNo-only (no confirmado aún).
 */
export const PinModoSchema = z.enum([
  "IdentificadorSolo",
  "IdentificadorYPin",
  "IdentificadorComoPin",
]);

export const PinSchemeSchema = z.object({
  modo: PinModoSchema,
  /** Dígitos del nº de UF en el identificador (left-pad). Las UF productivas
   *  relevadas son de 3 díg; default 4 deja margen. */
  digitosUF: z.number().int().min(1).max(8).optional(),
  /** Dígitos del nº de integrante dentro de la UF (`00`–`99`). 0 = un único
   *  PIN por UF (sin discriminar integrante). */
  digitosUsuario: z.number().int().min(0).max(4).optional(),
  /** Largo del PIN/password que define el vecino (default 4). El K1T502 acepta
   *  4 dígitos (verificado contra el device 2026-06-19). acceso-api valida
   *  `datos.pin` contra este largo al crear/editar la credencial PIN. */
  digitosPin: z.number().int().min(4).max(8).optional(),
});

/**
 * Defaults del complejo para el egreso de menores (D57, doc 44). Sólo valores
 * iniciales y una política dura: la configuración efectiva vive en
 * `IPermisoUnidadFuncional.politicaEgreso`, por menor, y la edita el responsable
 * de la UF. No hay configuración por acceso ni modo de solicitud configurable —
 * la notificación al responsable sale siempre.
 */
export const ConfigEgresoMenoresSchema = z.object({
  /** Se copia al marcar un permiso como menor. */
  politicaEgresoDefault: z
    .object({ requiereAutorizacion: z.boolean() })
    .optional(),
  /** Minutos hasta que la solicitud vence y queda en manos del guardia. */
  timeoutSolicitudMin: z.number().int().positive().optional(),
  /** Edad a partir de la cual la UI deja de sugerir la marca de menor. */
  edadSugerida: z.number().int().positive().optional(),
  /**
   * Si la marca se levanta sola al alcanzar `edadSugerida`. Default `false`: el
   * control de acceso no cambia solo un martes a la medianoche.
   */
  vencimientoAutomaticoAlCumplir: z.boolean().optional(),
});

/** `[lng, lat]`. */
const EsquinaPlanoSchema = z.tuple([z.number(), z.number()]);

/**
 * Plano georreferenciado del complejo (D55 §9 / D66 Etapa 7b.2): una imagen
 * (objectName del bucket público, carpeta `complejos`: se sube al cloud y el Hub edge la resuelve de su cache) y dónde caen sus cuatro
 * esquinas, en el orden superior izquierda, superior derecha, inferior
 * derecha, inferior izquierda (el de la fuente `image` de mapbox-gl).
 *
 * Es el fondo del mapa del Hub edge sin internet: los tiles satelitales los
 * pide el navegador, y sin internet en la garita no hay mapa. La imagen la
 * guarda el appliance en su cache la primera vez que se abre con internet.
 */
export const PlanoComplejoSchema = z.object({
  imagen: z.string().min(1),
  esquinas: z.tuple([
    EsquinaPlanoSchema,
    EsquinaPlanoSchema,
    EsquinaPlanoSchema,
    EsquinaPlanoSchema,
  ]),
  /** 0-1, sobre el satelital cuando hay internet. Default 0.85. */
  opacidad: z.number().min(0).max(1).optional(),
});

/**
 * Asistente IA de ColivingApp (D70, doc 56). Ausente o `habilitado: false` = sin
 * asistente. `mensajesDiarios` por residente; sin valor rige
 * `MENSAJES_DIARIOS_ASISTENTE_DEFAULT` (asistente.ts).
 *
 * `habilitadoPersonal`: el asistente de la web para el personal del complejo
 * (permisos nivel Complejo: guardia, administración). Va aparte porque
 * habilitarlo para los residentes no decide nada sobre la garita, y al revés.
 * `mensajesDiariosPersonal` por permiso; sin valor rige
 * `MENSAJES_DIARIOS_ASISTENTE_PERSONAL_DEFAULT`.
 *
 * El flag del complejo no alcanza: el permiso además necesita la acción
 * `Asistente - Usar asistente` en alguno de sus roles (D81). Así el complejo
 * puede tenerlo habilitado y darlo solo a algunos usuarios.
 */
export const ConfigAsistenteComplejoSchema = z.object({
  habilitado: z.boolean().optional(),
  mensajesDiarios: z.number().int().positive().optional(),
  habilitadoPersonal: z.boolean().optional(),
  mensajesDiariosPersonal: z.number().int().positive().optional(),
});

/**
 * Equipos LoRaWAN del complejo (D76, doc 53 §5.2). Viaja al edge con el
 * complejo (`config` entero, jsonb). `zonaHorariaMinutos`: zona en la que
 * reportan los relojes de los equipos del complejo, en minutos respecto de UTC.
 * Pisa la del perfil; la pisa la del equipo (`conectividad.lora`).
 */
export const ConfigLorawanComplejoSchema = z.object({
  zonaHorariaMinutos: ZonaHorariaMinutosSchema.optional(),
});

/** D80: minutos de ventana de la credencial facial del visitante cuando no se configuró. */
export const CREDENCIAL_VISITANTE_MINUTOS_VENTANA_DEFAULT = 60;

/**
 * D80 (doc 64 §4): ventana de enrolamiento de la credencial facial del visitante.
 * `minutosVentana` vale como anticipación (antes del inicio de la visita) y como
 * margen (después del fin). Ausente = 60.
 */
export const ConfigCredencialVisitanteSchema = z.object({
  minutosVentana: z.number().int().min(0).max(24 * 60).optional(),
});

export const ConfigComplejoSchema = z.object({
  imagenes: z.object({
      logo: z.string().optional(),
      banner: z.string().optional(),
    })
    .optional(),
  /** Política de identificador de PIN para terminales de teclado (opcional —
   *  ausente = el complejo no usa PIN). */
  pinScheme: PinSchemeSchema.optional(),
  /** Defaults de egreso de menores (D57). Ausente = el complejo no lo usa. */
  egresoMenores: ConfigEgresoMenoresSchema.optional(),
  /** Plano georreferenciado (mapa sin internet del Hub edge). */
  plano: PlanoComplejoSchema.optional(),
  asistente: ConfigAsistenteComplejoSchema.optional(),
  /** Equipos LoRaWAN del complejo (D76). Ausente = rigen los perfiles. */
  lorawan: ConfigLorawanComplejoSchema.optional(),
  /** Ventana de la credencial facial del visitante (D80). Ausente = 60 min. */
  credencialVisitante: ConfigCredencialVisitanteSchema.optional(),
});

export const TipoComplejoSchema = z.enum(["Barrio", "Edificio", "Condominio"]);

export const ComplejoSchema = z.object({
    _id: z.string().optional(),
    idCliente: z.string().optional(),
    fechaCreacion: z.string().optional(),
    habilitado: z.boolean().optional(),
    nombre: z.string().optional(),
    tipo: TipoComplejoSchema.optional(),
    /**
     * Polígono(s) que delimita(n) el complejo. Usado para geo-fence de tickets
     * cuyo botón tenga `config.requiereDentroDelComplejo = true`.
     */
    ubicacion: GeoJSONMultiPolygonSchema.optional(),
    config: ConfigComplejoSchema.optional(),
    // Populate
    cliente: ClienteSchema.optional(),
  });

export const CreateComplejoSchema = ComplejoSchema.omit({
  _id: true,
  fechaCreacion: true,
  cliente: true,
});

export const UpdateComplejoSchema = ComplejoSchema.omit({
  _id: true,
  fechaCreacion: true,
  cliente: true,
}).partial();

export type IPinModo = z.infer<typeof PinModoSchema>;
export type IPinScheme = z.infer<typeof PinSchemeSchema>;
export type IConfigEgresoMenores = z.infer<typeof ConfigEgresoMenoresSchema>;
export type IConfigAsistenteComplejo = z.infer<typeof ConfigAsistenteComplejoSchema>;
export type IConfigLorawanComplejo = z.infer<typeof ConfigLorawanComplejoSchema>;
export type IConfigCredencialVisitante = z.infer<
  typeof ConfigCredencialVisitanteSchema
>;
export type IConfigComplejo = z.infer<typeof ConfigComplejoSchema>;
export type ITipoComplejo = z.infer<typeof TipoComplejoSchema>;
export type IComplejo = z.infer<typeof ComplejoSchema>;
export type ICreateComplejo = z.infer<typeof CreateComplejoSchema>;
export type IUpdateComplejo = z.infer<typeof UpdateComplejoSchema>;

export type IPlanoComplejo = z.infer<typeof PlanoComplejoSchema>;
