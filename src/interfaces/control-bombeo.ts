import { z } from "zod";

/**
 * Control automático de una estación de bombeo por nivel (D79, etapa 2 de
 * D72; acceso-doc-general doc 63). El lazo corre en el worker de bombeo de
 * acceso-api: con cada F4 calcula el estado deseado de cada bomba (marcha +
 * Hz) y lo reconcilia por RS-485. Respaldo local por hardware: la plataforma
 * renueva pulsos de una DO del UC300 cuyo contacto NC conmuta los V20 a su
 * juego de mando por bornes (`P0811`, CDS2 = la boya). Sin renovación el
 * tablero vuelve solo a la boya.
 *
 * - `ControlEstacionBombeoSchema`: la configuración (la escribe el usuario con
 *   `Bombeo - Configurar control automático`), en `IEstacionBombeo.control`.
 * - `EstadoControlEstacionSchema`: lo que está haciendo el controlador (lo
 *   escribe el worker), en `IEstacionBombeo.estadoControl`.
 * - `OverrideControlBombaSchema`: una orden manual (F7) suspende el automático
 *   de esa bomba por `overrideMinutos`, en `IEstacionBombeo.overridesControl`.
 * - `EventoControlBombeoSchema`: bitácora de transiciones (TTL 90 días).
 *
 * Coherencia entre campos (arranque > parada, etapas ordenadas, hzMin < hzMax)
 * en `validarControlBombeo`, compartida por acceso-api y la web.
 */

export const ModoControlBombeoSchema = z.enum(["Manual", "Basico", "Avanzado"]);

export const RotacionBombeoSchema = z.enum(["PorCiclo", "PorHorasMarcha"]);

export const SalidaRespaldoBombeoSchema = z.enum(["DO1", "DO2"]);

/** «Hombre muerto»: pulso de `pulsoSegundos` renovado cada `renovarSegundos`. */
export const RespaldoControlBombeoSchema = z.object({
  salida: SalidaRespaldoBombeoSchema,
  pulsoSegundos: z.number().int().min(30).max(3600),
  renovarSegundos: z.number().int().min(10).max(1800),
});

/** Modo básico: arranque y parada comunes a todas las bombas. */
export const ControlBasicoBombeoSchema = z.object({
  /** Nivel ≥ ⇒ arrancan todas las bombas disponibles (escalonadas). */
  nivelArranqueM: z.number(),
  /** Nivel ≤ ⇒ paran todas. */
  nivelParadaM: z.number(),
  /** Frecuencia fija de marcha. */
  hz: z.number().min(0).max(60),
  /** Separación entre arranques de bombas. */
  escalonadoSegundos: z.number().int().min(0).max(300),
  minMarchaSegundos: z.number().int().min(0).max(3600),
  minParadaSegundos: z.number().int().min(0).max(3600),
});

/** Etapa N del modo avanzado = N bombas en marcha como mínimo. */
export const EtapaControlBombeoSchema = z.object({
  nivelEntradaM: z.number(),
  nivelSalidaM: z.number(),
});

/** Modo avanzado: etapas por nivel (respaldo duro) + PI de velocidad con
 *  entrada y salida de bombas a frecuencia común + rotación. */
export const ControlAvanzadoBombeoSchema = z.object({
  /** Ordenadas: [0] = 1 bomba, [1] = 2 bombas… Nivel ≤ salida de la etapa 1
   *  termina el ciclo (todas paradas). */
  etapas: z.array(EtapaControlBombeoSchema).min(1).max(8),
  /** Nivel al que el PI lleva el pozo dentro del ciclo. */
  nivelObjetivoM: z.number(),
  bandaMuertaM: z.number().min(0).max(2),
  /** Frecuencia mínima de autolimpieza (cloacal): no se baja de acá. */
  hzMin: z.number().min(0).max(60),
  hzMax: z.number().min(0).max(60),
  /** Ganancia proporcional, Hz por metro de error. */
  kp: z.number().min(0).max(1000),
  /** Tiempo integral. */
  tiSegundos: z.number().int().min(10).max(7200),
  /** Todas en hzMax y el nivel sube durante este tiempo ⇒ entra otra. */
  retardoEntradaSegundos: z.number().int().min(10).max(3600),
  /** Todas en hzMin y el nivel baja durante este tiempo ⇒ sale una. */
  retardoSalidaSegundos: z.number().int().min(10).max(3600),
  rotacion: RotacionBombeoSchema,
  /** Relevo forzado de la líder dentro de un ciclo largo. 0 = sin relevo. */
  maxMarchaContinuaMinutos: z.number().int().min(0).max(1440),
});

/** Vaciado periódico (cloacal): si no se llegó a `nivelVaciadoM` en las
 *  últimas `cadaHoras`, el ciclo siguiente vacía hasta ahí a velocidad plena. */
export const VaciadoControlBombeoSchema = z.object({
  nivelVaciadoM: z.number(),
  cadaHoras: z.number().int().min(1).max(168),
});

export const ControlEstacionBombeoSchema = z.object({
  modo: ModoControlBombeoSchema,
  respaldo: RespaldoControlBombeoSchema.optional(),
  basico: ControlBasicoBombeoSchema.optional(),
  avanzado: ControlAvanzadoBombeoSchema.optional(),
  /** Ausente = sin vaciado periódico. */
  vaciado: VaciadoControlBombeoSchema.optional(),
  /** `_id` de las bombas excluidas del automático (mantenimiento): el
   *  controlador las deja paradas. */
  bombasFueraDeServicio: z.array(z.string()).max(64).optional(),
  /** Sin nivel fresco durante este tiempo ⇒ el controlador suelta el control. */
  nivelSinActualizarSegundos: z.number().int().min(20).max(600),
  /** Una orden manual (F7) suspende el automático de esa bomba este tiempo. */
  overrideMinutos: z.number().int().min(1).max(1440),
  /** Diferencia de frecuencia que no justifica una orden. */
  toleranciaHz: z.number().min(0).max(10),
  /** Como máximo un cambio de velocidad por bomba cada este tiempo. */
  periodoVelocidadSegundos: z.number().int().min(10).max(600),
  /** Paso máximo de un cambio de velocidad. */
  pasoMaxHz: z.number().min(0.5).max(50),
  /** Órdenes sin confirmar seguidas para sacar la bomba de la rotación. */
  fallosParaIndisponible: z.number().int().min(1).max(10),
});

export const ModoEfectivoControlBombeoSchema = z.enum([
  /** La plataforma manda (respaldo renovándose). */
  "Automatico",
  /** Modo automático configurado, pero el controlador soltó el control: el
   *  tablero está con la boya (`motivoLocal`). */
  "Local",
  /** Modo Manual: órdenes F7, tablero con la boya. */
  "Manual",
]);

export const EstadoControlEstacionSchema = z.object({
  modoEfectivo: ModoEfectivoControlBombeoSchema,
  /** Por qué soltó el control, en español. */
  motivoLocal: z.string().nullish(),
  /** Bombas en marcha pedidas por el controlador (0 = ciclo terminado). */
  etapa: z.number().int().min(0).optional(),
  /** Frecuencia común pedida. */
  hz: z.number().nullish(),
  idBombaLider: z.string().nullish(),
  /** `_id` de las bombas que el controlador sacó por no confirmar órdenes. */
  bombasIndisponibles: z.array(z.string()).optional(),
  /** ISO. Último vaciado hasta `vaciado.nivelVaciadoM`. */
  ultimoVaciado: z.string().nullish(),
  /** ISO. Último pulso de respaldo publicado. */
  respaldoRenovadoEn: z.string().nullish(),
  /** ISO. */
  actualizadoEn: z.string(),
});

export const OverrideControlBombaSchema = z.object({
  idBomba: z.string(),
  /** ISO. Hasta cuándo el automático no toca esta bomba. */
  hasta: z.string(),
  idPermiso: z.string().optional(),
  /** Snapshot del nombre de quien dio la orden manual. */
  nombre: z.string().optional(),
});

/** Body de `PUT /estaciones-bombeo/:id/control`. */
export const PedidoControlBombeoSchema = ControlEstacionBombeoSchema;

export const TipoEventoControlBombeoSchema = z.enum([
  "Arranque",
  "Parada",
  "CambioEtapa",
  "Rotacion",
  "Velocidad",
  "Local",
  "Retoma",
  "BombaIndisponible",
  "BombaDisponible",
  "Override",
  "OverrideFin",
  "Vaciado",
  "ConfigCambiada",
]);

export const EventoControlBombeoSchema = z.object({
  _id: z.string().optional(),
  fechaCreacion: z.string().optional(),
  fechaActualizacion: z.string().optional(),
  idCliente: z.string().optional(),
  idComplejo: z.string().optional(),
  idEstacion: z.string(),
  /** ISO. */
  fecha: z.string(),
  tipo: TipoEventoControlBombeoSchema,
  idBomba: z.string().optional(),
  numeroBomba: z.number().int().optional(),
  /** Nivel del pozo en el momento (si estaba fresco). */
  nivelM: z.number().optional(),
  hz: z.number().optional(),
  /** Texto para la bitácora, en español. */
  detalle: z.string(),
  /** Quién (cambios de configuración, overrides). Ausente = el controlador. */
  porPermiso: z
    .object({ idPermiso: z.string().optional(), nombre: z.string().optional() })
    .optional(),
  /** `ConfigCambiada`: campos que cambiaron, `campo: antes → después`. */
  cambios: z.array(z.string()).optional(),
  /** ISO. TTL de `DIAS_RETENCION_EVENTO_CONTROL_BOMBEO`. */
  expireAt: z.string().optional(),
  // Populate
  estacion: z.any().optional(),
});

export const CreateEventoControlBombeoSchema = EventoControlBombeoSchema.omit({
  _id: true,
  fechaCreacion: true,
  fechaActualizacion: true,
  estacion: true,
});

export const DIAS_RETENCION_EVENTO_CONTROL_BOMBEO = 90;

export type IModoControlBombeo = z.infer<typeof ModoControlBombeoSchema>;
export type IRotacionBombeo = z.infer<typeof RotacionBombeoSchema>;
export type ISalidaRespaldoBombeo = z.infer<typeof SalidaRespaldoBombeoSchema>;
export type IRespaldoControlBombeo = z.infer<typeof RespaldoControlBombeoSchema>;
export type IControlBasicoBombeo = z.infer<typeof ControlBasicoBombeoSchema>;
export type IEtapaControlBombeo = z.infer<typeof EtapaControlBombeoSchema>;
export type IControlAvanzadoBombeo = z.infer<typeof ControlAvanzadoBombeoSchema>;
export type IVaciadoControlBombeo = z.infer<typeof VaciadoControlBombeoSchema>;
export type IControlEstacionBombeo = z.infer<typeof ControlEstacionBombeoSchema>;
export type IModoEfectivoControlBombeo = z.infer<typeof ModoEfectivoControlBombeoSchema>;
export type IEstadoControlEstacion = z.infer<typeof EstadoControlEstacionSchema>;
export type IOverrideControlBomba = z.infer<typeof OverrideControlBombaSchema>;
export type IPedidoControlBombeo = z.infer<typeof PedidoControlBombeoSchema>;
export type ITipoEventoControlBombeo = z.infer<typeof TipoEventoControlBombeoSchema>;
export type IEventoControlBombeo = z.infer<typeof EventoControlBombeoSchema>;
export type ICreateEventoControlBombeo = z.infer<typeof CreateEventoControlBombeoSchema>;

export const ETIQUETA_MODO_CONTROL_BOMBEO: Record<IModoControlBombeo, string> = {
  Manual: "Manual",
  Basico: "Automático básico",
  Avanzado: "Automático avanzado",
};

export const ETIQUETA_MODO_EFECTIVO_CONTROL_BOMBEO: Record<IModoEfectivoControlBombeo, string> = {
  Automatico: "Automático",
  Local: "Local (boya)",
  Manual: "Manual",
};

export const ETIQUETA_ROTACION_BOMBEO: Record<IRotacionBombeo, string> = {
  PorCiclo: "Por ciclo",
  PorHorasMarcha: "Por horas de marcha",
};

export const ETIQUETA_TIPO_EVENTO_CONTROL_BOMBEO: Record<ITipoEventoControlBombeo, string> = {
  Arranque: "Arranque",
  Parada: "Parada",
  CambioEtapa: "Cambio de etapa",
  Rotacion: "Rotación",
  Velocidad: "Velocidad",
  Local: "Pasó a local",
  Retoma: "Retomó el control",
  BombaIndisponible: "Bomba fuera de rotación",
  BombaDisponible: "Bomba de vuelta en rotación",
  Override: "Orden manual",
  OverrideFin: "Fin de orden manual",
  Vaciado: "Vaciado",
  ConfigCambiada: "Configuración",
};

/** Error de los sensores de nivel en uso (YLT327 0–20 m, ±0,5 % FS). Las
 *  histéresis menores que 3 veces este valor se rechazan. */
export const ERROR_SENSOR_NIVEL_M = 0.1;

/**
 * Valores de partida al activar el automático (doc 63 §4–§5). Niveles a
 * completar por estación: dependen del pozo.
 */
export const CONTROL_BOMBEO_DEFAULTS: Omit<IControlEstacionBombeo, "modo"> = {
  respaldo: { salida: "DO1", pulsoSegundos: 150, renovarSegundos: 60 },
  nivelSinActualizarSegundos: 60,
  overrideMinutos: 30,
  toleranciaHz: 1,
  periodoVelocidadSegundos: 30,
  pasoMaxHz: 3,
  fallosParaIndisponible: 2,
};

export const CONTROL_BASICO_BOMBEO_DEFAULTS: Omit<
  IControlBasicoBombeo,
  "nivelArranqueM" | "nivelParadaM"
> = {
  hz: 45,
  escalonadoSegundos: 10,
  minMarchaSegundos: 60,
  minParadaSegundos: 60,
};

export const CONTROL_AVANZADO_BOMBEO_DEFAULTS: Omit<
  IControlAvanzadoBombeo,
  "etapas" | "nivelObjetivoM"
> = {
  bandaMuertaM: 0.1,
  hzMin: 35,
  hzMax: 50,
  kp: 10,
  tiSegundos: 300,
  retardoEntradaSegundos: 60,
  retardoSalidaSegundos: 120,
  rotacion: "PorCiclo",
  maxMarchaContinuaMinutos: 120,
};

export interface IContextoValidacionControlBombeo {
  /** `_id` de las bombas de la estación. */
  idsBombas: string[];
  /** `_id` de las bombas con `telecontrol` y `esclavoModbus`. */
  idsBombasConTelecontrol: string[];
  profundidadM?: number;
}

/**
 * Coherencia de la configuración. Devuelve los errores en español (vacío =
 * válida). La forma de cada campo la valida el schema; acá van las relaciones
 * entre campos y con la estación.
 */
export function validarControlBombeo(
  c: IControlEstacionBombeo,
  ctx: IContextoValidacionControlBombeo,
): string[] {
  const errores: string[] = [];
  const histMin = 3 * ERROR_SENSOR_NIVEL_M;
  const fmt = (n: number) => n.toFixed(2).replace(".", ",");
  const fuera = new Set(c.bombasFueraDeServicio ?? []);

  for (const id of fuera) {
    if (!ctx.idsBombas.includes(id)) errores.push(`La bomba ${id} no es de la estación`);
  }
  if (c.respaldo && c.respaldo.renovarSegundos >= c.respaldo.pulsoSegundos) {
    errores.push("El respaldo se tiene que renovar antes de que venza el pulso");
  }

  const nivelEnPozo = (nombre: string, v: number) => {
    if (v < 0) errores.push(`${nombre}: no puede ser negativo`);
    if (ctx.profundidadM !== undefined && v > ctx.profundidadM)
      errores.push(`${nombre}: supera la profundidad del pozo (${fmt(ctx.profundidadM)} m)`);
  };

  if (c.modo === "Manual") return errores;

  if (!c.respaldo) {
    errores.push("El automático necesita el respaldo local configurado (salida del RTU al tablero)");
  }
  const enAutomatico = ctx.idsBombas.filter((id) => !fuera.has(id));
  if (enAutomatico.length === 0) errores.push("No queda ninguna bomba en el automático");
  for (const id of enAutomatico) {
    if (!ctx.idsBombasConTelecontrol.includes(id))
      errores.push("Todas las bombas del automático necesitan telecontrol y esclavo Modbus");
  }

  if (c.modo === "Basico") {
    const b = c.basico;
    if (!b) {
      errores.push("Falta la configuración del modo básico");
    } else {
      nivelEnPozo("Nivel de arranque", b.nivelArranqueM);
      nivelEnPozo("Nivel de parada", b.nivelParadaM);
      if (b.nivelArranqueM - b.nivelParadaM < histMin)
        errores.push(
          `El arranque tiene que estar al menos ${fmt(histMin)} m por encima de la parada (error del sensor)`,
        );
    }
  }

  if (c.modo === "Avanzado") {
    const a = c.avanzado;
    if (!a) {
      errores.push("Falta la configuración del modo avanzado");
    } else {
      a.etapas.forEach((e, i) => {
        const n = i + 1;
        nivelEnPozo(`Etapa ${n}, entrada`, e.nivelEntradaM);
        nivelEnPozo(`Etapa ${n}, salida`, e.nivelSalidaM);
        if (e.nivelEntradaM - e.nivelSalidaM < histMin)
          errores.push(
            `Etapa ${n}: la entrada tiene que estar al menos ${fmt(histMin)} m por encima de la salida`,
          );
        const prev = a.etapas[i - 1];
        if (prev && e.nivelEntradaM <= prev.nivelEntradaM)
          errores.push(`Etapa ${n}: la entrada tiene que ser mayor que la de la etapa ${i}`);
      });
      if (a.etapas.length > enAutomatico.length)
        errores.push(
          `Hay ${a.etapas.length} etapas y ${enAutomatico.length} bomba(s) en el automático`,
        );
      if (a.hzMin >= a.hzMax) errores.push("La frecuencia mínima tiene que ser menor que la máxima");
      const e1 = a.etapas[0];
      if (e1 && (a.nivelObjetivoM <= e1.nivelSalidaM || a.nivelObjetivoM >= e1.nivelEntradaM))
        errores.push("El nivel objetivo tiene que estar entre la salida y la entrada de la etapa 1");
      nivelEnPozo("Nivel objetivo", a.nivelObjetivoM);
    }
  }

  if (c.vaciado) {
    nivelEnPozo("Nivel de vaciado", c.vaciado.nivelVaciadoM);
    const parada =
      c.modo === "Basico" ? c.basico?.nivelParadaM : c.avanzado?.etapas[0]?.nivelSalidaM;
    if (parada !== undefined && c.vaciado.nivelVaciadoM >= parada)
      errores.push("El nivel de vaciado tiene que estar por debajo del nivel de parada");
  }

  return [...new Set(errores)];
}
