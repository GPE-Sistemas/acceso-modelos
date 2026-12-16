import { z } from "zod";

/**
 * Origen del feriado: `Nacional` = importado del calendario oficial
 * (acceso-api, `POST /feriados/importar-nacionales`); `Complejo` = cargado a
 * mano por el admin (día no laborable propio, puente, etc.).
 */
export const OrigenFeriadoSchema = z.enum(["Nacional", "Complejo"]);

/**
 * Día feriado de un complejo. Lo usan los turnos para resolver la tarifa del
 * día (`ITarifaPlantillaTurno.aplicaFeriados`). Un feriado por fecha y
 * complejo (índice único en acceso-datos).
 *
 * Al crear, editar o borrar un feriado, acceso-api recalcula los costos de los
 * turnos activos y no facturados de esa fecha. Cloud-only.
 */
export const FeriadoSchema = z.object({
  _id: z.string().optional(),
  idCliente: z.string().optional(),
  idComplejo: z.string().optional(),
  fechaCreacion: z.string().optional(),
  /** "YYYY-MM-DD", día calendario en la zona del complejo. */
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  nombre: z.string().optional(),
  origen: OrigenFeriadoSchema.optional(),
  creadoPorIdPermiso: z.string().optional(),
  // Populate
  cliente: z.any().optional(),
  complejo: z.any().optional(),
});

export const CreateFeriadoSchema = FeriadoSchema.omit({
  _id: true,
  fechaCreacion: true,
  cliente: true,
  complejo: true,
});

export const UpdateFeriadoSchema = CreateFeriadoSchema.partial();

/** Body de `POST /feriados/importar-nacionales`. */
export const ImportarFeriadosNacionalesSchema = z.object({
  anio: z.number().int().min(2020).max(2100),
});

/** Respuesta de `POST /feriados/importar-nacionales`. */
export const ResultadoImportarFeriadosSchema = z.object({
  anio: z.number().int(),
  creados: z.number().int().nonnegative(),
  existentes: z.number().int().nonnegative(),
});

export type IOrigenFeriado = z.infer<typeof OrigenFeriadoSchema>;
export type IFeriado = z.infer<typeof FeriadoSchema>;
export type ICreateFeriado = z.infer<typeof CreateFeriadoSchema>;
export type IUpdateFeriado = z.infer<typeof UpdateFeriadoSchema>;
export type IImportarFeriadosNacionales = z.infer<typeof ImportarFeriadosNacionalesSchema>;
export type IResultadoImportarFeriados = z.infer<typeof ResultadoImportarFeriadosSchema>;
