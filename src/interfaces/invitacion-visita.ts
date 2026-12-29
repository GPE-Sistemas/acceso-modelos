import { z } from "zod";
import { DatosPersonalesSchema } from "./usuario";
import { TipoEventoVisitaSchema } from "./evento-visita";

/**
 * Contratos del link público de invitación de visita.
 *
 * El invitado recibe (junto al QR de WhatsApp) un link con un JWT firmado y
 * stateless cuyos claims son `{ idVisitante, idEvento, scope }`. La ruta pública
 * en acceso-api (`@Public`) verifica la firma + expiración y expone/actualiza
 * SOLO los datos de ese visitante. Flujo opcional y no bloqueante: si el invitado
 * no lo completa, la visita opera igual.
 */

/** `scope` esperado dentro del JWT del link (defensa contra reuso de otros tokens). */
export const INVITACION_VISITA_SCOPE = "completar-datos-visitante" as const;

/**
 * Claims del JWT del link. acceso-api los firma con un secreto propio
 * (`INVITACION_JWT_SECRET`, distinto del de sesión) y TTL propio (`INVITACION_TTL`).
 */
export const InvitacionVisitaClaimsSchema = z.object({
  idVisitante: z.string(),
  idEvento: z.string(),
  scope: z.literal(INVITACION_VISITA_SCOPE),
});

/**
 * Respuesta del `GET /invitaciones-visita/:token` — subset SEGURO para mostrarle
 * al invitado el contexto y prellenar el formulario. No expone tenancy, otros
 * visitantes ni datos del propietario.
 */
export const InvitacionVisitaPublicaSchema = z.object({
  /** Nombre del complejo (display). */
  complejoNombre: z.string().optional(),
  /** Nombre de la unidad de destino (display). */
  unidadDestinoNombre: z.string().optional(),
  /** Tipo de evento (Particular / Servicio / Retiro / Entrega). */
  tipoEvento: TipoEventoVisitaSchema.optional(),
  fechaDesde: z.string().optional(),
  fechaHasta: z.string().optional(),
  permiteAccesoMultiple: z.boolean().optional(),
  /** Datos actuales del visitante (prefill). `telefono` se muestra read-only. */
  datosPersonales: DatosPersonalesSchema.optional(),
  /** Si el invitado ya confirmó sus datos alguna vez con este visitante. */
  validadoPorInvitado: z.boolean().optional(),
  /**
   * D63 (doc 50 §5.1): el evento es una recurrente vigente, así que la página
   * ofrece "Activá tu credencial en la app". El mismo token del link se usa en
   * `POST /portal-visitante/reclamar`.
   */
  permiteActivarCredencial: z.boolean().optional(),
  /**
   * D80 (doc 64 §7): la página ofrece cargar la foto de la credencial facial sin
   * cuenta. `false` si el visitante es global, la visita no está aprobada o ya
   * terminó, o el complejo no tiene terminal facial en un acceso de visitas.
   */
  permiteCargarCredencialFacial: z.boolean().optional(),
  /**
   * D80 decisión 14 (doc 64 §7): el visitante ya tiene credencial facial cargada,
   * así que la página ofrece "Borrar mi foto". `false`/ausente si es global o no
   * tiene credencial. No depende de que la visita siga aprobada o vigente: sólo
   * del token vigente.
   */
  permiteBorrarCredencialFacial: z.boolean().optional(),
});

/**
 * Cuerpo (campos de texto) del `PUT /invitaciones-visita/:token`.
 * Gana el invitado sobre lo que cargó la UF, EXCEPTO:
 * - `telefono`: bloqueado (a ese número llegó el mensaje; es la key única por UF).
 * - `foto`: NO viaja acá como string — el archivo va por multipart y acceso-api
 *   hace el upload a GCS internamente y setea el `objectName`.
 */
export const CompletarInvitacionVisitaSchema = DatosPersonalesSchema.omit({
  telefono: true,
  foto: true,
}).partial();

export type IInvitacionVisitaClaims = z.infer<typeof InvitacionVisitaClaimsSchema>;
export type IInvitacionVisitaPublica = z.infer<
  typeof InvitacionVisitaPublicaSchema
>;
export type ICompletarInvitacionVisita = z.infer<
  typeof CompletarInvitacionVisitaSchema
>;

/**
 * D80 (doc 64 §7): campos de texto del `POST /invitaciones-visita/:token/credencial`
 * (público, multipart). La foto va como archivo (`foto`); acceso-api la sube al
 * bucket PRIVADO (`credenciales-faciales/...`), no al público de perfil.
 * El token viaja en el path (mismo JWT del link, scope `INVITACION_VISITA_SCOPE`).
 *
 * Respuestas: 401/410 token inválido o vencido; 403 visitante global; 409 visita
 * no aprobada por la UF y el complejo o ya terminada; 409 DNI distinto del
 * visitante; 409 DNI de un residente con facial; 409 complejo sin terminal facial
 * en un acceso de visitas; 201 con `CredencialPorLinkRespuestaSchema`.
 */
export const CargarCredencialPorLinkSchema = z.object({
  dni: z.string().min(1),
  /**
   * Consentimiento biométrico explícito: incluye que la foto se conserva para
   * futuras visitas (decisión 6). Multipart manda strings: acepta "true".
   */
  consentimientoBiometrico: z.union([z.literal(true), z.literal("true")]),
});

/** Códigos de rechazo del endpoint (campo `codigo` del error 409). */
export const MotivoRechazoCredencialPorLinkSchema = z.enum([
  "VisitaNoAprobada",
  "VisitaTerminada",
  "DniDistinto",
  "ResidenteConFacial",
  "ComplejoSinTerminalVisitas",
]);

export const CredencialPorLinkRespuestaSchema = z.object({
  idPermisoVisitante: z.string(),
  idCredencial: z.string(),
  /** `true` si la persona ya tenía el permiso `Visitante` y se reusó. */
  permisoReusado: z.boolean(),
});

export type ICargarCredencialPorLink = z.infer<
  typeof CargarCredencialPorLinkSchema
>;
export type IMotivoRechazoCredencialPorLink = z.infer<
  typeof MotivoRechazoCredencialPorLinkSchema
>;
export type ICredencialPorLinkRespuesta = z.infer<
  typeof CredencialPorLinkRespuestaSchema
>;

/**
 * D80 decisión 14 (doc 64 §7): "Borrar mi foto". `POST /invitaciones-visita/:token/credencial/borrar`
 * (público, JSON; POST y no DELETE para no mandar el DNI en la URL ni depender de
 * body en DELETE). Mismo token del link. Hace el `delete()` real de la credencial
 * del permiso `Visitante`: borra credencial y foto, y el edge saca la cara de los
 * terminales y del cache.
 *
 * Respuestas: 200 con `BorrarCredencialPorLinkRespuestaSchema`; 401/410 token
 * inválido o vencido; 403 visitante global; 409 `DniDistinto`; 404 `SinCredencial`
 * (la persona no tiene credencial cargada). No exige visita aprobada ni vigente.
 */
export const BorrarCredencialPorLinkSchema = z.object({
  dni: z.string().min(1),
});

/** Códigos de rechazo (campo `codigo` del error) de "Borrar mi foto". */
export const MotivoRechazoBorrarCredencialPorLinkSchema = z.enum([
  "DniDistinto",
  "SinCredencial",
]);

export const BorrarCredencialPorLinkRespuestaSchema = z.object({
  /** Siempre `true`: la credencial y la foto ya no existen. */
  borrada: z.literal(true),
});

export type IBorrarCredencialPorLink = z.infer<
  typeof BorrarCredencialPorLinkSchema
>;
export type IMotivoRechazoBorrarCredencialPorLink = z.infer<
  typeof MotivoRechazoBorrarCredencialPorLinkSchema
>;
export type IBorrarCredencialPorLinkRespuesta = z.infer<
  typeof BorrarCredencialPorLinkRespuestaSchema
>;
