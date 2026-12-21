# Tracking LoRaWAN

Movido desde `CLAUDE.md` el 2026-12-21 (GPE-353), sin cambios de contenido.

## Tracking LoRaWAN — el eje `conectividad` (D54)

Diseño completo: `acceso-doc-general/38-tracking-lorawan.md`. Decisión: `DECISIONES.md` § D54.

**Un tracker LoRaWAN NO es una entidad nueva.** Es un `IDispositivo` con `formFactor: 'Tracker'` y `conectividad.clase: 'LoRaWAN'`. Lo mismo el gateway (`formFactor: 'Gateway LoRaWAN'`).

`IDispositivo` tiene **tres ejes ortogonales** y hay que respetarlos al sumar hardware:

| Eje | Campo | Cardinalidad |
|---|---|---|
| Familia física | `formFactor` | single-select |
| Qué HACE | `capacidades` | multivalor |
| Por dónde llegan los datos | `conectividad.clase` | single-select (`IP-LAN` / `LoRaWAN` / `Celular`) |

Nombrar una entidad por su **función** (`ITracker`) repite el error que el refactor de `formFactor` ya corrigió cuando sacó las modalidades de credencial del enum físico. Nombrarla por su **transporte** (`IDispositivoLoRaWAN`) rompe el día que el mismo tracker llegue por 4G. Con los ejes separados, **ningún dispositivo IoT nuevo vuelve a pedir entidad**: un medidor LoRaWAN es un `formFactor` más y una capacidad más.

`conectividad.clase` no es una etiqueta decorativa: **selecciona el pipeline de ingesta**. `LoRaWAN` entra por el ChirpStack local del edge; `Celular` entraría por un endpoint cloud y **no sobrevive un corte de internet**.

### Reglas al tocar estos schemas

- **`devEUI` y `gatewayEUI` van SIEMPRE en minúsculas.** Misma regla que `mac` y por la misma razón: el DevEUI llega en mayúsculas de la etiqueta / del fabricante y en minúsculas de ChirpStack, y tanto la comparación cloud-side como el filtro Mongo son case-sensitive. Con el case libre el matching falla en silencio — es el incidente de Chascomús (2026-08-23) con la MAC, que dejó dos terminales Offline 4,8 h. Normalizan el productor (edge) y el persistidor (`acceso-datos`, `lowercase: true`).
- **Claves LoRaWAN (D66.5, reemplaza la regla de D55).** La AppKey se carga en el alta y se guarda **cifrada** (`config.appKeyCifrada` en el equipo `PorDispositivo`; `appKeyCifrada` / `lotes[].llaveCifrada` en `IPerfilDecodificacion`), con el mismo mecanismo que la credencial del gateway: en claro solo en el body, `acceso-api` cifra con AES-256-GCM, **nunca** sale en un GET/WS/sync de entidades (se expone `tieneAppKey`), y el edge recibe la clave final por `/sync`. El método (`PorDispositivo` / `FijaPorModelo` / `DerivadaDeLote`) es del **perfil**, no un fallback: sin clave y sin método el alta se rechaza. El estado en el NS va en `aprovisionamientoLorawan` (owner edge), **no** dentro de `conectividad`: `conectividad` lo declara el operador y el `$set` del reporte lo pisaría.
- `estadoInventario` (`Registrado`→`Configurado`→`EnServicio`→`EnCarga`→`FueraDeServicio`→`Baja`) va **separado** de `estado` (`EstadoDispositivoSchema`): el primero lo decide el operador, el segundo es alcanzabilidad runtime con owner el edge. Si compartieran campo, un reporte del edge pisaría la decisión del operador.
- `telemetriaLorawan` (`TelemetriaLoRaWANSchema`: último uplink, señal, batería, última lectura, alarmas activas, uplinks sin decodificar) es owner **edge**, llega por outbox `dispositivo`/update con merge. Separado de `aprovisionamientoLorawan` (lo escribe el reconciliador) para que un reporte no pise al otro. No confundir con `inventario`, que es el relevo ISAPI de un device IP. Las alarmas por flanco van a `IEventoDispositivo` `tipo: 'alarma'` (subtipo = nombre del bit) y los uplinks ilegibles a `tipo: 'decodificacion'`.
- Entidades propias, dos y solo dos: **`IAsignacionDispositivo`** (Tipo A, nace en la garita, historial auditable del vínculo temporal tarjeta↔visita, con snapshot denormalizado de `idUnidadFuncionalDestino`) e **`IPosicionDispositivo`** (alto volumen, `expireAt`/TTL, `_id` determinístico para upsert idempotente — patrón `IDeteccion` / `ISaludStream`).
- En `IPosicionDispositivo` el populate de `dispositivo` va como **`z.any()`**: `IDispositivo` tiene cadena profunda de populate y tiparlo arriesga `TS7056` al sumar la entidad al barrel (mismo criterio que `vinculo-evento-ingreso.ts`).
- **`fechaDato` (el `collectTime` del propio device) es el eje temporal**, no `fechaRecepcion`. Los dos campos se persisten: sin ambos no se puede distinguir un dato viejo legítimo de un reloj roto.
- Acciones nuevas (recordar que van también al `GRUPOS` de `acceso-web/roles/acciones-grupos.ts`): `Hardware - Aprovisionar dispositivo LoRaWAN`, `Hardware - Ver claves de aprovisionamiento LoRaWAN`, `Hardware - Ver posición de dispositivo`, `Hardware - Ver recorrido histórico`, `Movimientos - Entregar y devolver dispositivos de seguimiento`.
