import { z } from "zod";
import { ClienteSchema } from "./cliente";
import { ComplejoSchema } from "./complejo";

export const AccionesRolSchema = z.enum([
  // MODULO ADMINISTRACIÓN
  // Clientes
  "Administración - Ver clientes",
  "Administración - Crear clientes",
  "Administración - Editar clientes",
  "Administración - Eliminar clientes",
  "Administración - Deshabilitar / habilitar clientes",
  // Complejos
  "Administración - Ver complejos",
  "Administración - Crear complejos",
  "Administración - Editar complejos",
  "Administración - Eliminar complejos",
  "Administración - Deshabilitar / habilitar complejos",
  "Administración - Editar configuración complejos",
  // Permisos — no se eliminan ('Administración - Eliminar permisos' no existe): solo se deshabilitan vía Editar.
  // Crear/Editar son granulares por categoriaPermiso para permitir que un admin de complejo
  // pueda dar de alta guardias/prestadores pero no otros administradores.
  "Administración - Ver permisos",
  "Administración - Crear permisos propietarios",
  "Administración - Crear permisos administración",
  "Administración - Crear permisos guardia",
  "Administración - Crear permisos prestadores",
  "Administración - Crear permisos mantenimiento",
  "Administración - Editar permisos propietarios",
  "Administración - Editar permisos administración",
  "Administración - Editar permisos guardia",
  "Administración - Editar permisos prestadores",
  "Administración - Editar permisos mantenimiento",
  // Solicitudes de permiso (ISolicitudPermiso): un usuario sin permisos, parado
  // dentro del polígono del complejo, pide acceso a una UF por texto libre.
  // Aprobar crea el IPermisoUnidadFuncional → además de "Resolver" se exige
  // "Crear permisos propietarios".
  "Administración - Ver solicitudes de permiso",
  "Administración - Resolver solicitudes de permiso",
  // Roles
  "Administración - Ver roles",
  "Administración - Crear roles",
  "Administración - Editar roles",
  "Administración - Eliminar roles",
  // Unidades funcionales
  "Administración - Ver unidades funcionales",
  "Administración - Crear unidades funcionales",
  "Administración - Editar unidades funcionales",
  "Administración - Eliminar unidades funcionales",
  "Administración - Deshabilitar / habilitar unidades funcionales",
  // Fusión de UF catastrales contiguas en una sola (lotes de una misma casa).
  // Separada de Editar: reapunta permisos, credenciales, catálogos e historial
  // de varias UF, y deja las absorbidas deshabilitadas.
  "Administración - Unificar unidades funcionales",
  // Inverso de la unificación: extrae uno o más polígonos de una UF multi-lote
  // a una UF nueva. Separada de Editar porque crea una UF y reparte superficie
  // y coeficiente; no mueve permisos, catálogos ni historial.
  "Administración - Dividir unidades funcionales",
  // Grupos de unidades funcionales (targeting para encuestas y futuros usos)
  "Administración - Ver grupos UF",
  "Administración - Crear grupos UF",
  "Administración - Editar grupos UF",
  "Administración - Eliminar grupos UF",
  // Notificaciones del complejo (push manual a residentes UF: complejo / grupo UF / UF / permiso)
  "Administración - Ver notificaciones",
  "Administración - Enviar notificaciones",
  // Usuarios
  "Administración - Ver usuarios",
  "Administración - Crear usuarios",
  "Administración - Editar usuarios",
  "Administración - Eliminar usuarios",
  "Administración - Deshabilitar / habilitar usuarios",
  // Empleados (nómina de personal del complejo — vincula 1:1 a un permiso de complejo)
  "Administración - Ver empleados",
  "Administración - Crear empleados",
  "Administración - Editar empleados",
  "Administración - Eliminar empleados",

  // MODULO HARDWARE
  "Hardware - Ver accesos",
  "Hardware - Crear accesos",
  "Hardware - Editar accesos",
  "Hardware - Eliminar accesos",
  "Hardware - Ver dispositivos",
  "Hardware - Crear dispositivos",
  "Hardware - Editar dispositivos",
  "Hardware - Eliminar dispositivos",
  "Hardware - Ver credenciales",
  "Hardware - Crear credenciales",
  "Hardware - Editar credenciales",
  "Hardware - Eliminar credenciales",
  // Verificación on-demand del enrolamiento contra el device + re-enrolar
  // (spec 32 §10.2, doc 29 §9).
  "Hardware - Sincronizar users/caras al dispositivo",
  "Hardware - Ver dispositivos acceso",
  "Hardware - Crear dispositivos acceso",
  "Hardware - Editar dispositivos acceso",
  "Hardware - Eliminar dispositivos acceso",
  // Vínculo canal de video → zona (D49, Capa 3): config de device análoga a
  // dispositivos acceso (qué canal mira qué zona + bloque detección).
  "Hardware - Ver dispositivos zona",
  "Hardware - Crear dispositivos zona",
  "Hardware - Editar dispositivos zona",
  "Hardware - Eliminar dispositivos zona",
  // Credenciales lógicas (capa ICredencial, spec 32 §3.5). Una sola acción cubre
  // crear/ver/editar/revocar: el propietario (nivel UF) opera solo lo suyo; el
  // admin (Complejo) on-behalf sobre cualquier propietario del complejo (por eso
  // el nombre NO dice "propia"). El enrolamiento al hardware es automático (edge);
  // su revisión/reintento usa las acciones `Hardware - *credenciales`.
  "Credencial - Cargar credencial",
  // Discovery LAN del edge (H-DEV-4). Doc 28-discovery-lan-edge.md.
  "Hardware - Ver dispositivos descubiertos",
  "Hardware - Adoptar dispositivo descubierto",
  "Hardware - Ignorar descubrimiento",
  // Adopción funcional terminal HIK (H-DEV-5). Doc 29-hik-terminal-adopcion.md.
  // Notas:
  //  - Bulk push initial + cron incremental 5min son automaticos del agent
  //    edge — no son decisión de operador, no hay acción de rol.
  //  - Resolución cara→dispositivos deriva del cruce permiso × IAcceso ×
  //    IDispositivoAcceso (sin overrides explicitos por permiso). Doc 29.
  // Comando directo al device, sin pasar por el acceso (mantenimiento / prueba
  // del relé). La operatoria del guardia usa las acciones de acceso de abajo.
  "Hardware - Apertura remota dispositivo",
  // Operatoria del actuador del acceso (D53, doc 42-actuadores-y-barreras.md).
  // Separadas a propósito: abrir/cerrar es rutina del guardia; dejar un acceso
  // liberado o bloqueado es decisión de supervisión y persiste en el tiempo.
  "Hardware - Operar acceso",
  "Hardware - Cambiar modo operativo del acceso",
  "Hardware - Test cred dispositivo",
  "Hardware - Ver eventos crudos del dispositivo",
  // Estado/conexión + métricas en vivo del dispositivo (H-DEV-8).
  // Doc 29-hik-terminal-adopcion.md § Monitoreo runtime.
  "Hardware - Ver estado/métricas dispositivo",
  // Configuración de operación del device (D51): declarar el deseado (perfil u
  // override) y forzar la reconciliación. Gate separado de "Editar dispositivos"
  // porque escribe en el hardware — no es master-data.
  // Doc 40-configuracion-dispositivos.md.
  "Hardware - Configurar dispositivos",
  // Catálogo de perfiles de configuración (entidad del cliente, no de GPE).
  "Hardware - Ver perfiles dispositivo",
  "Hardware - Crear perfiles dispositivo",
  "Hardware - Editar perfiles dispositivo",
  "Hardware - Eliminar perfiles dispositivo",
  // Bitácora de salud / eventos técnicos por device (IEventoDispositivo):
  // checks, fallas, self-heal de IP, lockout, enrolamiento.
  // Doc 12-dispositivos-y-accesos.md § Auditoría / salud por dispositivo.
  "Hardware - Ver bitácora del dispositivo",
  // Edición manual de red + credenciales del device en el form (ipAddress, mac,
  // username/password, protocolo, canales). Gate separado de "Editar
  // dispositivos" por sensibilidad (password). Doc 28-discovery-lan-edge.md
  // § Edición manual de red.
  "Hardware - Editar red y credenciales del dispositivo",
  // Revela el password de red del device en el form (render del campo sensible).
  "Hardware - Ver credenciales de red del dispositivo",
  // Catálogo de paquetes de firmware: subir/retirar los archivos que después se
  // aplican a los terminales. Separada de la acción de aplicar: quien consigue y
  // sube el binario no es necesariamente quien decide actualizar un equipo.
  "Hardware - Gestionar paquetes de firmware",
  // LoRaWAN (D55 §5.1 + D66, doc 53 §4.6). Aprovisionar escribe en un sistema
  // externo (el NS del edge) — mismo criterio que `Configurar dispositivos`.
  // Ver claves es la más sensible del set: devuelve la AppKey en claro.
  "Hardware - Aprovisionar dispositivo LoRaWAN",
  "Hardware - Ver claves de aprovisionamiento LoRaWAN",
  // Catálogo de plataforma: un perfil mal cargado corrompe la ingesta de todos
  // los equipos de ese modelo.
  "Hardware - Administrar perfiles de decodificación",
  // NS LoRaWAN externos del cliente (D74, doc 59): guarda el token de un NS
  // ajeno y escribe en su integración HTTP. Mismo nivel de sensibilidad que la
  // credencial del gateway.
  "Hardware - Administrar servidores de red LoRaWAN",
  // Serie de mediciones de un equipo LoRaWAN (D55 §5.1, D66 Etapa 3): ficha del
  // medidor/sensor. El consumo por UF tiene su propia acción (Etapa 4).
  "Hardware - Ver mediciones de dispositivo",
  // Posiciones de un tracker (D54, D66 Etapa 7): la ficha del equipo. Separada
  // de "Ver recorrido histórico" (Etapa 7b), que expone el trayecto de una
  // visita — dato personal de un tercero.
  "Hardware - Ver posición de dispositivo",
  // Recorrido de una visita con tracker y verificación de que llegó a la UF que
  // declaró (Etapa 7b). Se da con cuentagotas: es el trayecto de un tercero.
  "Hardware - Ver recorrido histórico",
  // MODULO SERVICIOS (telemetría de agua/gas, D66). Instalación del medidor en
  // la UF con su lectura inicial.
  "Servicios - Ver asignaciones de medidores",
  "Servicios - Asignar medidores",
  // Consumo de todas las unidades del complejo (D66 Etapa 4). El consumo
  // horario revela presencia: la UF solo ve el suyo (`Ver mi consumo`, Etapa 6).
  "Servicios - Ver consumos de todas las UF",
  // "Mi consumo" del residente (D66 Etapa 6): los medidores y el consumo de SU
  // unidad, desde el inicio de su vigencia. Gatea también el push de alarma
  // del medidor (`alarma_medidor`): no se avisa a quien no puede abrirlo.
  "Servicios - Ver mi consumo",
  // Exportar consumos a Excel (resumen + hoja por UF + lecturas/cierres).
  // Aparte de "Ver consumos de todas las UF": bajar el consumo de todo el
  // complejo a un archivo es sacar el dato del sistema (revela presencia).
  "Servicios - Exportar consumos",
  // Facturación de servicios en expensas (D66 Etapa 5): tarifas y corte del
  // período, y el cierre mensual (completar lecturas, confirmar). Un cierre
  // confirmado entra en la próxima liquidación de expensas.
  "Servicios - Ver configuración de servicios",
  "Servicios - Editar configuración de servicios",
  "Servicios - Cerrar período de consumos",
  "Servicios - Cargar lectura manual",

  // MODULO BOMBEO (D72, doc 58): estaciones de bombeo de saneamiento con RTU
  // celular. Lo usa sobre todo la categoría Mantenimiento (nivel Complejo).
  // Ver = estado, histórico, ciclos y alertas; los reportes crudos (auditoría,
  // 90 días) van aparte.
  "Bombeo - Ver estaciones",
  "Bombeo - Ver reportes crudos",
  // ABM de estaciones, RTU y plantillas del cliente. Las plantillas globales
  // las administra un Proveedor.
  "Bombeo - Gestionar estaciones",
  // Ver la password MQTT del RTU para cargarla en el ToolBox (como la
  // credencial del gateway LoRaWAN, gate propio).
  "Bombeo - Ver credenciales de RTU",
  // Push `alerta_bombeo` (nivel alto, falla de variador, sin reportar).
  "Bombeo - Recibir alertas",
  // Arrancar/parar/rearmar bombas por RS-485. Escribe en el variador: gate
  // propio, nunca incluido en Ver ni en Gestionar.
  "Bombeo - Comandar bombas",
  // Control automático por nivel (D79, doc 63): cambiar el modo (Manual /
  // Básico / Avanzado) y sus parámetros, sacar bombas del automático y
  // reanudar las suspendidas por una orden manual. Gate propio: decide cómo
  // se mueven las bombas sin nadie mirando.
  "Bombeo - Configurar control automático",

  // MODULO ALUMBRADO (D77, doc 61): luminarias con nodo LoRaWAN GPE. Lo usa
  // sobre todo la categoría Mantenimiento (nivel Complejo).
  // Ver = mapa, listado, ficha, telemetría y órdenes.
  "Alumbrado - Ver",
  // Encender/apagar a mano una luminaria o un sector hasta una fecha.
  "Alumbrado - Ordenar encendido",
  // ABM de sectores y su config (modo, umbrales, calendario): viaja al nodo.
  "Alumbrado - Configurar sectores",
  // ABM de luminarias, vínculo con el nodo, ubicación.
  "Alumbrado - Administrar luminarias",
  // Push `alerta_alumbrado` (corte de energía, relé sin consumo, golpe…).
  "Alumbrado - Recibir alertas",
  // D78 (doc 62): botones de pánico BLE que escuchan las luminarias: asignar
  // a un permiso, desasignar, renombrar, dar de baja. Verlos = `Alumbrado - Ver`.
  "Alumbrado - Administrar botones BLE",
  // Dispara la actualización de firmware de UN dispositivo. Operación
  // irreversible (el fabricante bloquea el downgrade) y con riesgo de dejar el
  // equipo inutilizable: gate propio, nunca incluida en "Editar dispositivos".
  "Hardware - Actualizar firmware dispositivo",

  // MODULO VISITAS
  "Visitas - Ver eventos",
  "Visitas - Crear eventos",
  "Visitas - Editar eventos",
  "Visitas - Eliminar eventos",
  "Visitas - Aprobar eventos",
  "Visitas - Aprobar eventos recurrentes",
  // Aprobación forzada desde la garita: el guardia crea el evento (queda
  // Pendiente y se notifica al responsable de la UF como siempre) y acto
  // seguido lo autoriza él mismo, para el caso del propietario que autoriza
  // la visita verbalmente estando en la garita. NO es "Aprobar eventos":
  // esa aprueba en nombre de la UF y además autoaprueba en el alta; ésta
  // deja el evento marcado como `aprobacionForzada` y avisa a la UF.
  "Visitas - Forzar aprobación de eventos",
  "Visitas - Ver visitantes",
  "Visitas - Crear visitantes",
  "Visitas - Editar visitantes",
  "Visitas - Eliminar visitantes",
  // Visitantes globales del complejo (pool seleccionable por todas las UF).
  // Gestión exclusiva nivel Complejo. Cualquier UF con "Ver visitantes" los ve
  // por scope; estas acciones gatean alta/edición/baja del pool global.
  "Visitas - Crear visitantes globales",
  "Visitas - Editar visitantes globales",
  "Visitas - Eliminar visitantes globales",
  // Visitante recurrente con credencial (D63, doc 50 §5.2): el guardia le carga
  // la credencial facial en el momento de la visita. Crea el permiso
  // `Visitante` sin cuenta si la persona todavía no lo tiene.
  "Visitas - Cargar credencial de visitante",
  // D66 Etapa 7b.2 — la UF ve dónde anda su visita que lleva tarjeta GPS
  // (última posición y si llegó a su lote, nunca el recorrido).
  "Visitas - Ver ubicación de mis visitas",

  // MODULO RETIROS (D64, doc 51) — autorización para que un visitante retire
  // objetos de una UF al egresar. "Crear" cubre la previa (nivel UF) y la
  // solicitud en garita o posterior (nivel Complejo): la instancia la deriva
  // acceso-api del nivel. "Aprobar" responde en nombre de la UF; "Forzar" es la
  // aprobación de garita sin respuesta, mismo criterio que en Visitas.
  "Retiros - Ver",
  "Retiros - Crear",
  "Retiros - Aprobar",
  "Retiros - Forzar aprobación",
  "Retiros - Verificar",

  // MODULO VISITANTE (D63, doc 50) — acciones del propio visitante con
  // credencial. NO se asignan por rol: son las de `ACCIONES_PERMISO_VISITANTE`,
  // fijas para todo permiso de categoría `Visitante`.
  "Visitante - Ver mis visitas",
  "Visitante - Marcar destino",
  "Visitante - Ver mis movimientos",
  "Visitante - Cargar mi credencial",

  // MODULO VEHÍCULOS
  "Vehículos - Ver vehículos",
  "Vehículos - Crear vehículos",
  "Vehículos - Editar vehículos",
  "Vehículos - Eliminar vehículos",
  "Vehículos - Ver vínculos",
  "Vehículos - Crear vínculos",
  "Vehículos - Editar vínculos",
  "Vehículos - Eliminar vínculos",

  // MODULO MASCOTAS (registro por UF — alta del residente, censo del admin)
  // "Crear" se asigna al rol UF en el rollout (igual que "Turnos - Crear turno").
  // La gestión de vacunas va dentro de "Editar" (subdoc de la mascota).
  "Mascotas - Ver mascotas",
  "Mascotas - Crear mascotas",
  "Mascotas - Editar mascotas",
  "Mascotas - Eliminar mascotas",

  // MODULO MOVIMIENTOS
  "Movimientos - Ver panel de guardia",
  "Movimientos - Ver ingresos egresos",
  "Movimientos - Registrar ingreso egreso",
  // Entregar y recibir la tarjeta GPS de una visita en la garita (D66 Etapa 7b,
  // rutas `/trackers-visita`, edge + cloud).
  "Movimientos - Entregar y devolver dispositivos de seguimiento",
  // Invalidar un movimiento ya registrado (doc 47). Separada de "Registrar"
  // a propósito: registrar es la rutina de la garita, anular es corregir el
  // registro histórico — incluido el falso positivo del terminal, que con
  // aprobación automática es el único lazo de cierre que tiene el sistema.
  "Movimientos - Anular ingreso egreso",
  "Movimientos - Ver propietarios",
  "Movimientos - Ver administración",
  "Movimientos - Ver guardia",
  "Movimientos - Ver prestadores",
  "Movimientos - Ver mantenimiento",
  "Movimientos - Ver visitas activas",
  "Movimientos - Buscar visitantes",
  "Movimientos - Buscar vehiculos",
  "Movimientos - Ver vinculos evento ingreso",
  "Movimientos - Crear vinculos evento ingreso",
  "Movimientos - Eliminar vinculos evento ingreso",
  // Egreso de menores (D57, doc 44). UNA sola acción para autorizar: el alcance
  // lo da el NIVEL del permiso que la lleva — nivel UF resuelve sólo su UF,
  // nivel Complejo (administración / guardia) resuelve cualquier egreso de menor
  // del complejo. Mismo criterio que la aprobación de eventos de visita.
  "Movimientos - Autorizar egreso de menor",
  // Marca de menor + excepciones (permanente, franjas) y alta/anulación de
  // vouchers. La lleva el responsable de la UF; el endpoint acotado evita darle
  // el ABM completo de permisos (que exige acciones de Administración).
  "Movimientos - Configurar egreso de menores",

  // MODULO PUBLICACIONES
  "Publicaciones - Ver publicaciones",
  "Publicaciones - Crear publicaciones",
  "Publicaciones - Editar publicaciones",
  "Publicaciones - Eliminar publicaciones",

  // MODULO ENCUESTAS
  // Creación / gestión (Complejo)
  "Encuestas - Ver encuestas",
  "Encuestas - Crear encuestas",
  "Encuestas - Editar encuestas", // solo estado=Borrador
  "Encuestas - Eliminar encuestas", // hard delete solo Borrador
  "Encuestas - Cerrar encuestas", // cierre manual antes de fechaCierre
  "Encuestas - Ver resultados",
  "Encuestas - Exportar resultados",
  // Respuesta (UF) — no migrada al rol UF default, admin asigna manual
  "Encuestas - Responder encuestas",

  // MODULO TICKETS (emergencias + solicitudes + reclamos)
  // Botones — catálogo común
  "Tickets - Ver botones",
  "Tickets - Crear botones",
  "Tickets - Editar botones",
  "Tickets - Eliminar botones",
  // Configuración por complejo (qué botones y orden ve la app mobile)
  "Tickets - Ver configuración",
  "Tickets - Editar configuración",
  // Envío desde mobile (UF) — separados por categoría
  "Tickets - Enviar emergencia",
  "Tickets - Enviar solicitud",
  // Atención emergencias (guardia del complejo)
  "Tickets - Ver emergencias",
  "Tickets - Atender emergencias", // tomar caso, cambiar estado, registrar interacciones, chatear
  "Tickets - Eliminar emergencias",
  // Atención solicitudes / reclamos (administración del complejo)
  "Tickets - Ver solicitudes",
  "Tickets - Atender solicitudes",
  "Tickets - Eliminar solicitudes",
  // Supervisión: ve TODOS los tickets del complejo sin importar `atendidoPor`
  // (el lugar sigue gateado por Ver emergencias / Ver solicitudes). No habilita
  // atender lo ajeno — atender exige categoríaPermiso ∈ atendidoPor del botón.
  "Tickets - Supervisar tickets",

  // MODULO TURNOS
  // Catálogo + plantillas (admin del complejo)
  "Turnos - Ver tipos actividad",
  "Turnos - Crear tipos actividad",
  "Turnos - Editar tipos actividad",
  "Turnos - Eliminar tipos actividad",
  "Turnos - Ver plantillas",
  "Turnos - Crear plantillas",
  "Turnos - Editar plantillas",
  "Turnos - Eliminar plantillas",
  // Bloqueos de disponibilidad
  "Turnos - Ver bloqueos",
  "Turnos - Crear bloqueos",
  "Turnos - Editar bloqueos",
  "Turnos - Eliminar bloqueos",
  // Feriados del complejo (resuelven la tarifa del día de los turnos)
  "Turnos - Ver feriados",
  "Turnos - Crear feriados",
  "Turnos - Editar feriados",
  "Turnos - Eliminar feriados",
  // Operación turnos
  "Turnos - Ver turnos",
  "Turnos - Crear turno", // mobile UF, default en rol UF
  "Turnos - Cancelar turnos", // admin cancela cualquier turno
  "Turnos - Editar turnos", // admin edita turno tomado
  "Turnos - Aprobar turnos", // permiso UF aprueba a otro de la misma UF (paralelo Visitas)
  "Turnos - Aprobar turnos recurrentes", // típicamente nivel Complejo
  "Turnos - Marcar no-show", // guardia
  "Turnos - Marcar completado", // guardia confirma que el turno se cumplió
  "Turnos - Marcar luz", // guardia activa flag luzActivada

  // MODULO RONDAS (rondas de vigilancia — guardia ejecuta en mobile, supervisor configura)
  "Rondas - Ver puntos de control",
  "Rondas - Crear puntos de control",
  "Rondas - Editar puntos de control",
  "Rondas - Eliminar puntos de control", // soft-archive
  "Rondas - Ver plantillas",
  "Rondas - Crear plantillas",
  "Rondas - Editar plantillas",
  "Rondas - Eliminar plantillas",
  "Rondas - Ver rondas", // listado / reporte de cumplimiento (supervisor)
  "Rondas - Realizar rondas", // guardia: iniciar, marcar puntos, reportar novedades, cerrar
  "Rondas - Cancelar rondas", // supervisor anula una ronda programada / en curso

  // MODULO EXPENSAS (administración del complejo — cloud-only)
  // Configuración de cálculo (conceptos + mora)
  "Expensas - Ver configuración",
  "Expensas - Editar configuración",
  // Liquidaciones (cabecera por complejo+período)
  "Expensas - Ver liquidaciones",
  "Expensas - Generar liquidaciones", // genera/recalcula en Borrador
  "Expensas - Emitir liquidaciones", // Borrador → Emitida/Cerrada
  "Expensas - Eliminar liquidaciones", // hard delete solo Borrador
  // Recibos + estado de cuentas
  "Expensas - Ver recibos",
  "Expensas - Ver estado de cuentas",
  // Mobile UF: ver las expensas propias de su unidad
  "Expensas - Ver mis expensas",
  // Pagos (sin pasarela — solo registro)
  "Expensas - Registrar pagos",
  "Expensas - Ver pagos",
  "Expensas - Eliminar pagos",

  // MODULO INFRACCIONES (multas + apercibimientos — administración del complejo, cloud-only)
  // Multas
  "Infracciones - Ver multas",
  "Infracciones - Crear multas", // crea en Borrador
  "Infracciones - Emitir multas", // Borrador → Emitida (asigna nro correlativo)
  "Infracciones - Anular multas",
  "Infracciones - Eliminar multas", // hard delete solo Borrador
  // Pagos de multas (cobro aparte — sin pasarela)
  "Infracciones - Registrar pagos",
  // Mobile UF: ver las multas propias de su unidad (futuro)
  "Infracciones - Ver mis multas",
  // Configuración (política de mora de multas)
  "Infracciones - Ver configuración",
  "Infracciones - Editar configuración",
  // Apercibimientos / infracciones (sin monto)
  "Infracciones - Ver infracciones",
  "Infracciones - Crear infracciones",
  "Infracciones - Anular infracciones",
  "Infracciones - Escalar a multa", // crea una multa Borrador desde la infracción
  "Infracciones - Eliminar infracciones", // hard delete solo Borrador

  // MODULO EGRESOS (proveedores + gastos — administración del complejo, cloud-only)
  // Configuración (categorías de gasto + presupuesto por categoría)
  "Egresos - Ver configuración",
  "Egresos - Editar configuración",
  // Proveedores (catálogo por complejo, soft-archive)
  "Egresos - Ver proveedores",
  "Egresos - Crear proveedores",
  "Egresos - Editar proveedores",
  "Egresos - Eliminar proveedores",
  // Gastos
  "Egresos - Ver gastos",
  "Egresos - Crear gastos",
  "Egresos - Editar gastos",
  "Egresos - Eliminar gastos",
  // Pagos a proveedores (sin pasarela — solo registro)
  "Egresos - Registrar pagos",
  "Egresos - Ver pagos",
  "Egresos - Eliminar pagos",
  // Reportes
  "Egresos - Ver balance", // cruce ingresos vs egresos por período
  "Egresos - Ver cuenta corriente", // saldo por proveedor

  // MODULO OBRAS (seguimiento y aprobación de obras en UFs — cloud-only, doc 35 / D47)
  // Gestión (Complejo). Revisar ≠ Aprobar a propósito (revisor y aprobador
  // pueden ser roles distintos; un mismo rol puede llevar ambas).
  "Obras - Ver obras",
  "Obras - Revisar obras", // tomar en revisión, validar/observar docs, pedir documentación, comentar
  "Obras - Aprobar obras", // aprobar / rechazar
  "Obras - Suspender obras", // suspender / reanudar (cancela/regenera el evento de acceso)
  "Obras - Registrar inspecciones", // etapas + inspecciones (Fase 2)
  "Obras - Finalizar obras", // final de obra
  "Obras - Anular obras", // anula en cualquier estado no terminal (post-aprobación solo admin)
  "Obras - Eliminar obras", // hard delete solo Borrador
  "Obras - Ver configuración",
  "Obras - Editar configuración",
  // Residente (UF, mobile). "Crear" cubre editar Borrador, cargar documentación,
  // presentar y anular la solicitud propia pre-aprobación.
  "Obras - Ver mis obras",
  "Obras - Crear obras",

  // MODULO PROTOCOLOS (guías operativas configurables por complejo: texto + PDF + checklist)
  // Configuración (Complejo): catálogo de protocolos.
  "Protocolos - Ver protocolos",
  "Protocolos - Crear protocolos",
  "Protocolos - Editar protocolos",
  "Protocolos - Eliminar protocolos",
  // Ejecución: el operador consulta el protocolo y, si es auditable, marca pasos
  // (traza IEjecucionProtocolo). Gate propio multi-dominio (tickets + ingreso/egreso),
  // independiente de "Atender emergencias/solicitudes" y "Registrar ingreso egreso".
  "Protocolos - Ejecutar protocolos",
  "Protocolos - Ver ejecuciones",

  // MODULO EDGE APPLIANCES (control de accesos on-premise)
  // Típicamente Cliente nivel 1 (integrador). El complejo no las ve.
  "EdgeAppliance - Ver appliances",
  "EdgeAppliance - Provisionar appliance",
  // Cubre decomiso reversible (revoca credenciales del agent, marca
  // estado='Decomisado') y purge físico (hard delete + cascade FKs + snapshot
  // a edge-appliance-purges). Un solo permiso por destructividad: si tenés
  // alcance para decomisar, lo tenés para borrar.
  "EdgeAppliance - Decomisar / borrar",
  "EdgeAppliance - Ver telemetría / sync status",
  "EdgeAppliance - Forzar resync",
  "EdgeAppliance - Acceso debug",
  "EdgeAppliance - Asignar dispositivo",
  "EdgeAppliance - Reasignar shard",
  "EdgeAppliance - Ver capacidad y utilización",
  "EdgeAppliance - Ver hardware detectado",
  "EdgeAppliance - Re-detectar hardware",
  // E.S1c / D30 — dispara comandos operativos NATS (sync-snapshot,
  // restart-service, cert-renew, update-image, rekey). Acción
  // separada de "Provisionar" para granularidad: operadores que solo
  // despachan comandos sin permisos de creación/borrado de appliances.
  "EdgeAppliance - Enviar comandos",
  // E.S1d / D32 — lee logs unitarios del appliance vía NATS request/reply
  // (journalctl + install.log). Separada de "Ver appliances" porque los
  // logs contienen IPs, stack traces y otros datos sensibles.
  "EdgeAppliance - Ver logs",
  // 25-hub-edge-arquitectura.md — sección "Estado / Integridad" del Hub
  // edge servida por GET /diagnostico del agent local. Granularidad
  // distinta a "Ver telemetría / sync status" (admin integrador
  // cross-edge): esta es la vista operativa del propio edge del complejo,
  // típicamente asignada al operador del complejo.
  "EdgeAppliance - Ver integridad",
  // Auditoría de comandos cloud→edge (IComandoEdge): qué comando se mandó,
  // quién, cuándo, a qué edge, con qué resultado. Doc
  // 17-sincronizacion-edge-cloud.md § persistencia + auditoría de comandos.
  "EdgeAppliance - Ver auditoría de comandos",

  // Catálogos curados por GPE (master data Tipo B)
  "EdgeApplianceModelo - Ver catálogo certificado",
  "PerfilCamara - Ver catálogo",
  // Zonas geográficas + semántica de detección (D49, Capa 3). Entidad del
  // complejo (perímetro/acceso/amenity/registro), no hardware. El Panel de
  // Seguridad + IEventoSeguridad de F3 colgarán de su propio módulo.
  "Zonas - Ver zonas",
  "Zonas - Crear zonas",
  "Zonas - Editar zonas",
  "Zonas - Eliminar zonas",
  // Panel de seguridad — eventos de intrusión/perímetro materializados por el
  // correlador (D49, Capa 3 / F3). Módulo propio (no Hardware ni Zonas):
  // Ver = listar/leer; Atender = tomar (Nuevo→EnRevision); Resolver/Descartar =
  // cerrar el evento.
  "Seguridad - Ver eventos",
  "Seguridad - Atender eventos",
  "Seguridad - Resolver eventos",
  "Seguridad - Descartar eventos",

  // MODULO ASISTENTE (D70/D81, doc 56). Habilita el chat del asistente IA para
  // el permiso; el complejo además tiene que tenerlo habilitado para su nivel
  // (`config.asistente.habilitado` residentes, `habilitadoPersonal` personal).
  // Una sola acción para los dos: el nivel del permiso decide qué asistente ve.
  "Asistente - Usar asistente",
]);

export const AlcanceRolSchema = z.enum(["Global", "Cliente", "Complejo"]);

const RolBaseFields = {
  _id: z.string().optional(),
  fechaCreacion: z.string().optional(),
  nombre: z.string().optional(),
  acciones: z.array(AccionesRolSchema).optional(),
};

export const RolGlobalSchema = z.object({
    ...RolBaseFields,
    alcance: z.literal("Global"),
  });

export const RolClienteSchema = z.object({
    ...RolBaseFields,
    alcance: z.literal("Cliente"),
    idCliente: z.string(),
    cliente: ClienteSchema.optional(),
  });

export const RolComplejoSchema = z.object({
    ...RolBaseFields,
    alcance: z.literal("Complejo"),
    idCliente: z.string(),
    idComplejo: z.string(),
    cliente: ClienteSchema.optional(),
    complejo: ComplejoSchema.optional(),
  });

export const RolSchema = z.discriminatedUnion("alcance", [
  RolGlobalSchema,
  RolClienteSchema,
  RolComplejoSchema,
]);

const VirtualesRolKeys = {
  _id: true,
  fechaCreacion: true,
  cliente: true,
  complejo: true,
} as const;

export const CreateRolSchema = z.discriminatedUnion("alcance", [
  RolGlobalSchema.omit({ _id: true, fechaCreacion: true }),
  RolClienteSchema.omit({ _id: true, fechaCreacion: true, cliente: true }),
  RolComplejoSchema.omit({
    _id: true,
    fechaCreacion: true,
    cliente: true,
    complejo: true,
  }),
]);

export const UpdateRolSchema = z.discriminatedUnion("alcance", [
  RolGlobalSchema.omit({ _id: true, fechaCreacion: true }).partial().extend({
    alcance: z.literal("Global"),
  }),
  RolClienteSchema.omit({ _id: true, fechaCreacion: true, cliente: true })
    .partial()
    .extend({ alcance: z.literal("Cliente") }),
  RolComplejoSchema.omit({
    _id: true,
    fechaCreacion: true,
    cliente: true,
    complejo: true,
  })
    .partial()
    .extend({ alcance: z.literal("Complejo") }),
]);

void VirtualesRolKeys;

export type AccionesRol = z.infer<typeof AccionesRolSchema>;
export type IAlcanceRol = z.infer<typeof AlcanceRolSchema>;
export type IRolGlobal = z.infer<typeof RolGlobalSchema>;
export type IRolCliente = z.infer<typeof RolClienteSchema>;
export type IRolComplejo = z.infer<typeof RolComplejoSchema>;
export type IRol = z.infer<typeof RolSchema>;
export type ICreateRol = z.infer<typeof CreateRolSchema>;
export type IUpdateRol = z.infer<typeof UpdateRolSchema>;

/**
 * Acciones de todo permiso de categoría `Visitante` (D63, doc 50 §4.1). Fijas:
 * acceso-api las resuelve por la categoría e ignora `idsRoles`, así nadie puede
 * ampliarle el alcance a un visitante asignándole un rol.
 */
export const ACCIONES_PERMISO_VISITANTE: readonly AccionesRol[] = [
  "Visitante - Ver mis visitas",
  "Visitante - Marcar destino",
  "Visitante - Ver mis movimientos",
  "Visitante - Cargar mi credencial",
];
