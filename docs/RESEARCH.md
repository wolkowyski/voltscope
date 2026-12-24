# Investigación: UPS TRV NEO 850 por USB

Relevamiento del 23-12-2026 sobre un solo equipo, sin tocar drivers. Lo que se hizo con esto está en [ARCHITECTURE.md](ARCHITECTURE.md), y las grabaciones, en [`data/`](../data/README.md). Las órdenes al UPS se probaron con la PC enchufada directo a la pared. Cada dato dice si está **medido**, **deducido** o **sin probar**.

## Resumen

- El UPS se puede leer directo desde un programa común: con el driver que Windows instala solo, sin administrador y sin UPSMON. Mientras el enlace USB está sano, no falla ninguna consulta (medido).
- UPSMON da «Connection Error» porque su servicio, `UPSMONProService`, está deshabilitado. La ventana solo muestra lo que ese servicio lee.
- Los «USB rotos» no parecen rotos. El que falla de a ratos es el enlace del UPS: su cable, su conector o su propia placa USB.
- Varios datos que informa el UPS son falsos o fijos: autonomía, temperatura, fecha de batería y número de serie. El porcentaje de carga es muy grueso.
- Jugando, la PC usa casi todo lo que el UPS puede entregar (510 W).
- **La batería está muerta y el UPS no lo avisa.** En un corte real apagó la PC al instante, y hasta medio segundo antes informaba 100 % de carga, 13,7 V y ninguna alerta de reemplazo.
- El autotest tampoco sirve para saberlo: con la batería muerta dio «aprobado».
- Cualquier programa puede silenciar la alarma, pedir el autotest y apagar la salida, sin administrador. Ya se sabe cómo se programan los tiempos, pero falta probarlo. VoltScope solo manda las dos primeras, y si el usuario las pide o las programa.
- Hasta cambiar la batería, el UPS solo estabiliza la tensión. No cubre ni un microcorte. Por eso VoltScope empieza por la tensión.

## Equipo

| Parte | Dato |
|---|---|
| UPS | TRV NEO 850: 850 VA, factor de potencia 0,6, o sea **510 W**. Batería de 12 V y 7,2 Ah según el manual (7,5 Ah según la tienda) |
| Electrónica | Powercom, `VID 0D9F` / `PID 0004`. TRV le pone la marca |
| Drivers | `HidUsb` + `HidBatt`, los de Microsoft |
| Puerto actual | `Port_#0008.Hub_#0004`, controlador USB del chipset |
| Batería | Más de 3 años según el usuario; el UPS tiene más de 5. Con unos 100 W conectados no aguanta nada |
| Tomas con batería | La PC y dos monitores (el día del relevamiento, uno solo) |
| Toma sin batería | Un alargue con tiras RGB, parlantes y extras |
| PC | Ryzen 5 7600, RTX 3090, B650 Gaming X AX, fuente de 1000 W, Windows 11 26200 |

## Cómo se comunica

Es un dispositivo HID de la clase «Power Device». Se abre su ruta, se pide un reporte con `HidD_GetFeature` y contesta en 4 ms. Pueden leer varios programas a la vez (medido con dos).

No se puede esperar a que avise: `HidBatt` rechaza `ReadFile` (error 1), así que hay que preguntarle.

Hay documentación oficial de Powercom: el [protocolo USB](https://www.upspowercom.com/pcm-download/USB-Protocol1.pdf), con el significado de cada reporte de este `VID`/`PID`, y el [protocolo serie](https://www.upspowercom.com/pcm-download/UPS-Protocol.pdf), que es el que habla el inversor por dentro.

El conector USB del UPS es de baja velocidad (1,5 Mbit/s) y su chip se alimenta **de la PC, por el mismo cable**. Un cable malo le corta datos y energía a la vez.

Ese chip le pregunta al inversor `Q1`, `DQ1` y `F` por turno, y traduce las respuestas a HID. Los reportes `0xA0` a `0xA7` dejan ver la última respuesta original del inversor:

```
(222.0 222.0 220.0 010 49.7 13.8 25.0 00001000     entrada, falla, salida, carga %, Hz, batería V, temp., estado
(222.0 222.0 222.0 010 49.7 0100 49.7 00001000     la misma, con la carga de la batería en vez de los volts
#220.0 004 12.00 50.0                              valores nominales
```

El ciclo completo tarda 3,05 s, con dos mediciones por ciclo. Cada una queda legible unos 0,4 s: consultando cada 0,5 s se perdió una de cada tres, y cada 0,2 s casi ninguna.

**Los microcortes no se pierden, según el protocolo.** En un UPS off-line, el segundo valor («falla») guarda la tensión del pico o la caída que pasó entre dos consultas, y se borra en la siguiente. Por eso hay que leer cada respuesta: la que se saltea no vuelve. Falta verlo en un evento real.

El último campo son ocho bits: sin red, batería baja, elevador o reductor activo, falla del UPS, tipo off-line, autotest en curso, apagado en curso y alarma habilitada.

El primer byte cuenta cuánto llegó de la respuesta: 47 es una completa. Con otro valor hay restos de la anterior, y aparecen números que nunca existieron (`13.0` V, `018.0` V). La sonda descarta esas lecturas.

## Qué datos sirven

| Dato | De dónde | Confianza |
|---|---|---|
| Con red / a batería, batería baja | respuesta original | Buena: la tensión de entrada pasa a 0 en la primera medición. **No usar los campos HID solos**: al agotarse la batería dijeron «con red» sin haber red |
| Sobrecarga | `0x0A`, `0x26` | Sin probar. Dio una falsa alarma en el autotest |
| Tensión de entrada y salida | respuesta original | Buena, en pasos de 2 V |
| Frecuencia | respuesta original | Casi no se mueve: 49,7 Hz a la mañana y 50,0 a la tarde. El HID corta los decimales |
| Tensión de batería | respuesta original | Mide el cargador, 13,7 a 13,9 V. Con red **no dice si la batería está sana**; a batería cae enseguida y ahí sí |
| Autotest | `0x15` | **Engañoso**: 5 = en curso, 1 = aprobado, aun con la batería muerta |
| Carga de la batería | `0x0E` | **Engañosa con red**: 97 a 100 % con la batería muerta. A batería bajó de 96 a 0 % en 3 s |
| Reemplazar batería | `0x0A` | **No avisó** con la batería muerta |
| Elevador / reductor de tensión | respuesta original | **Buena, medida subiendo**: se prende el bit de corrección y la salida se separa de la entrada. Bajando, sin probar |
| Alarma sonora | `0x13` | Buena: 2 = habilitada, 3 = silenciada. **Salvo al pasar a batería**: en el [autotest](../data/orden-autotest.csv) dijo 3, 2, 1 y otra vez 3 en menos de un segundo, sin que nadie la tocara |
| Porcentaje de carga | `0x1F` | **Grueso y corto**: ver abajo |
| Autonomía | `0x37` | **Falsa**: siempre 8 s × porcentaje de batería. Da 800 s con cualquier consumo |
| Temperatura | `0x2C` y respuesta original | **Fija**: 25,0 °C en todas las respuestas, ver abajo. El campo `0x2C` alterna entre 25 y 49, y ese 49 es la frecuencia mal copiada |
| Marca y modelo | USB | «POWERCOM Co.,LTD», «HID UPS Battery». No dice que es un TRV ni cuántos VA tiene. Por dentro se presenta como `RPT-800AP`, ver abajo |
| Fecha de batería, número de serie | `0x0D`, USB | **De fábrica**: otro modelo Powercom informa [los mismos](https://networkupstools.org/ddl/Powercom/RPT-600AP.html): 15-01-2014, `004-0D9F-000`, 800 s |

### La temperatura es siempre 25 grados

En las 262 respuestas completas y grabadas que traen ese dato, el UPS dijo 25,0 °C: recién encendido, después de horas, subiendo la tensión y a batería. El protocolo le reserva un lugar, así que el que no tiene sensor lo completa con un valor fijo (**deducido**). Otros Powercom sí la miden: en las capturas del manual de UPSMON Pro se ven 27 y 31 °C. Por eso VoltScope no la descarta por modelo, sino por lo que hace: mientras nunca se mueva de 25,0 la marca como no real, y si cambia la muestra como cualquier otro dato.

### El elevador, medido

El 23-12 a las 11:33 llegaban entre 190 y 204 V. Durante los 15 minutos que se grabaron, el UPS entregó siempre un 14 % más, con el bit de corrección prendido y sin pasar a batería (`data/elevador-2026-12-23.csv`, los primeros 100 segundos):

| Entra | Sale | Diferencia |
|---|---|---|
| 190 V | 218 V | +28 V |
| 194 V | 222 V | +28 V |
| 198 V | 226 V | +28 V |

Más tarde, con 206 a 208 V de entrada, siguió subiéndola y llegó a entregar 238 V. Después del reinicio, con 202 a 206 V, la dejó pasar como venía. O sea que entre esas tensiones depende de dónde venga: la suelta más arriba de lo que la toma. La página de Datos junta cada lectura y va mostrando los dos bordes.

Después de unas 3.200 lecturas: **con 198 V o menos siempre la subió, y con 210 V o más nunca.** La toma cerca de 200 V y la suelta cerca de 208 V.

El manual del NEO 850 no dice en qué tensión lo hace, solo que tiene «1 paso elevador y 1 paso reductor» y que trabaja con la red de 165 a 275 V. Los de otros modelos de Powercom sí: [suben 15 % entre 9 y 25 % por debajo de la nominal, y bajan 13 % entre 9 y 25 % por encima](https://www.manualslib.com/manual/260546/Powercom-325a.html). Con 220 V son 200 a 165 V y 240 a 275 V: justo donde este empieza a subirla, y justo el rango de su manual. Por eso VoltScope dice que empieza a bajarla cerca de 240 V, aunque **bajarla todavía no se vio**.

### El porcentaje de carga y los watts

Se comparó lo que informa el UPS con lo que miden el procesador y la placa de video, sin mandarle nada al UPS. Las columnas de la derecha son una estimación de todo lo que colgaba de él: el resto de la PC, lo que pierde la fuente y los monitores, uno en las tres primeras filas y dos en las demás.

| Procesador + placa de video | Salida del UPS | Carga que informa | Total estimado | Corriente |
|---|---|---|---|---|
| 50 W | 222 V | 5 a 8 % | 133 W | 0,63 A |
| 71 W | 222 V | 10 % | 157 W | 0,74 A |
| 97 W | 222 V | 10 % | 187 W | 0,89 A |
| 128 W | 233 V, subiendo | 15 % | 245 W | 1,11 A |
| 156 W | 233 V, subiendo | 15 % | 279 W | 1,26 A |
| 132 W | 204 V | 22 % | 245 W | 1,26 A |
| 175 W | 233 V, subiendo | 20 a 24 % | 302 W | 1,36 A |
| 192 W | 233 V, subiendo | 22 a 27 % | 324 W | 1,46 A |
| 195 W | 204 V | 41 % | 324 W | 1,67 A |
| 66 W | 215 V | 10 % | 155 W | 0,76 A |
| 88 W | 215 V | 13 % | 180 W | 0,88 A |
| 136 W | 214 V | 17 % | 240 W | 1,18 A |
| 222 W | 214 V | 41 % | 330 W | 1,62 A |

**No es el porcentaje de los 510 W.** Con 10 % serían 51 W, y con 15 %, 76 W: las dos veces, el procesador y la placa de video solos ya usaban más que eso. Por eso VoltScope muestra su propio porcentaje, el de los watts.

**El porcentaje crece con el cuadrado de la corriente** (deducido). Con 2,77 A como el 100 %, `corriente = 2,77 × √(carga)` acierta estas trece filas con un error de hasta 18 %. El protocolo dice que es un porcentaje de la corriente máxima, a secas, pero así no cierra. Con el cuadrado también se explica por qué un monitor solo figura como 0 %, y por qué marca menos cuando sube la tensión: con más volts, los mismos watts piden menos corriente.

De ahí salen los watts: `corriente × tensión de salida × 0,95`, que es el factor de potencia de una fuente de PC. Se muestran con un margen de 20 %, porque el total estimado también tiene el suyo. Con un medidor de enchufe se corrige y el margen baja a 10 %.

Falta medir con cargas altas. Según esta cuenta, los 510 W del manual llegan cuando el UPS dice cerca de 80 %. VoltScope avisa con el 90 % de esos 510 W.

### Cuánto duraría una batería nueva

La del UPS es una de plomo-ácido de 12 V y 7,2 Ah. Para una igual, la [CSB GP1272](https://csb-battery.com/wp-content/uploads/2024/07/CSB-Datasheet-GP1272-12V25W-%E2%80%93-053124.pdf), el fabricante publica cuántos watts da hasta bajar a 10 V:

| Minutos | 2 | 5 | 10 | 15 | 30 |
|---|---|---|---|---|---|
| Watts de la batería | 454 | 293 | 189 | 141 | 84,6 |

VoltScope toma que un 20 % se pierde en el camino (**supuesto**) e interpola. Con 150 W en las tomas da 10 minutos, y el manual del NEO 850 promete de 9 a 11 con una PC y un monitor de 17". Es una cuenta para una batería nueva: la de este UPS no aguantó ni 10 segundos.

## El problema del USB

**Qué se cambió con Gemini.** El 05-06-2026 a las 00:47 se instaló con Zadig el driver `libusb-win32` en lugar del de Windows. Con ese driver el UPS deja de ser una batería y ni Windows ni UPSMON lo ven. Se desinstaló a las 00:58 y hoy no queda en uso.

**Los puertos.** El error «Device Descriptor Request Failed» apareció en cinco puertos de dos controladores distintos. Los otros cuatro después anduvieron con otros dispositivos, y el quinto es el que ahora usa el UPS:

| Puerto | Último fallo | Después anduvo con |
|---|---|---|
| CPU, 1 | 29-08 19:37 | Auriculares, hoy |
| CPU, 2 | 29-08 19:20 | Pendrive, hoy |
| Chipset, 9 | 29-08 19:43 | Almacenamiento USB, 15-12 |
| Chipset, 10 | 15-09 23:09 | Pendrive SanDisk, hoy |
| Chipset, 8 | **22-12 22:40** | El UPS, hoy desde las 04:52 |

Windows no identifica qué dispositivo falló, pero dos fallos coinciden con el registro de UPSMON: el del puerto 9 en el mismo segundo que su «Connection Error» (19:43:57), y el del puerto 1 con tres segundos de diferencia. Por eso lo más probable es el cable o la interfaz del UPS. En NUT hay un reporte de otro Powercom que también [se desconecta de a ratos](https://networkupstools.org/ddl/Powercom/RPT-600AP.html).

**Caída grabada en vivo** (`data/caida-usb-2026-12-23.csv`). El 23-12, con el UPS siempre con red, el enlace se cayó dos veces en dos minutos y volvió solo:

| Hora | Qué pasó |
|---|---|
| 05:24:16 | Primeros errores de lectura, y respuestas con bytes en cero |
| 05:24:22 | Windows pierde el UPS |
| 05:24:26 | **Se reinician todos los USB del chipset**, también el Bluetooth y el controlador de luces, que son internos. Vuelven en un segundo |
| 05:25:49 | Otra vez errores de lectura. A las 05:25:51 se pierde el UPS y a las 05:25:52 vuelve |

Un enlace fallado puede cortar entonces a los demás dispositivos del mismo controlador, pendrives incluidos. Se volvió a caer a las 05:28:03 y a las 05:29:10. En la primera no había ninguna grabación corriendo y el usuario confirmó que no tocó nada, así que ninguna de las dos cosas es la causa. Quedan el cable, el conector y la placa USB del UPS. Por eso VoltScope descarta las respuestas dañadas aunque Windows las dé por buenas.

**Quedaron restos:**

- Un certificado raíz autofirmado, `USB\VID_0D9F&PID_0004 (libwdi autogenerated)`, en los almacenes de confianza de Windows. No hace falta y conviene sacarlo.
- La carpeta `%USERPROFILE%\usb_driver`, con el instalador de ese driver. No ejecutarlo.

## UPSMON Pro

`Display.exe` es la ventana y `UPSMONProSer.exe` el servicio que habla con el UPS, también con `HidD_GetFeature`. Se pasan los datos por archivos en `C:\Users\Public\UPSMON-Pro`. El último dato es del 31-08. Reinstalarlo hoy no volvió a habilitar el servicio, y reiniciar tampoco lo va a hacer. No se pudo saber quién lo deshabilitó: el registro de Windows empieza el 03-09.

El 24-12 volvió a andar, y dejó en `DisData.Dat` lo que el UPS contesta cuando se le pregunta quién es:

```
#POWERCOM        RPT-800AP  RPT8-V1.34
#220.0 004 12.00 50.0
```

O sea que por dentro es un Powercom RPT-800AP, con la versión 1.34 de su programa. Ese texto no está en ninguno de los archivos de UPSMON Pro, así que vino del UPS. **VoltScope no hace esa pregunta**, porque hay que escribirle al UPS: el nombre que muestra en Datos es este.

Viene configurado para apagar Windows a los 5 minutos de un corte, y el UPS 2 minutos después. Conviene saberlo si se deja instalado.

## Riesgos de protección hoy

1. **La batería no da tiempo a nada.** Cualquier corte, por corto que sea, apaga la PC. Por ahora el UPS no protege de eso.
2. **Windows ya apaga la PC en orden cuando el UPS llega a batería crítica**, sin UPSMON. Está configurado para hibernar y, como la hibernación está desactivada, la apaga (medido, ver abajo). Con la batería actual no llega a tiempo si la PC cuelga del UPS.
3. **Jugando queda muy justo.** WattScope registró promedios de 5 minutos de hasta 437 a 498 W en el enchufe el 23-12 a la 00:59. Según el manual, el UPS se apaga a los 60 s con 110 % de carga y a los 3 s con 130 %.
4. **Un corte jugando da mucho menos que los 9 a 11 minutos del manual**, que son para una PC de oficina con un monitor de 17" y una batería en buen estado.

## Órdenes al UPS

Probadas el 23-12 con la PC en la pared y un monitor en el UPS (las grabaciones están en la [versión 0.6.0](https://github.com/wolkowyski/voltscope/tree/v0.6.0/data/ordenes-2026-12-23)). Se mandan con `HidD_SetFeature` y no piden administrador. Antes de cada una se confirmó que la PC no colgaba del UPS: con el procesador cargado, el UPS siguió informando 0 %.

| Orden | Cómo | Resultado |
|---|---|---|
| Alarma sonora | `0x13`, cualquier valor | **Funciona.** Alterna entre habilitada y silenciada en menos de 2 s. Se probaron 0 y 1, y los dos alternan: hay que leer antes de mandar |
| Autotest | `0x15` = 1 | **Funciona, pero no sirve de diagnóstico.** Duró menos de 3 s de los 10 previstos y terminó en «aprobado» |
| Apagar la salida | `0x0F` = 1 | **Funciona.** Corta a los 12 s, tres de tres. La tensión de salida pasa a 0 y se prende el bit de apagado |
| Volver a encender | `0x0F` = 0 | Volvió a los 32 s, dos de dos, aunque en el medio se mandaron otras órdenes |
| Regreso programado | `0x10`, minutos | **Explicado, falta probarlo con otros tiempos.** Con `01 00 00 00`, un minuto, volvió sola a los 85 s, y otra vez a los 90 s: son los 12 s hasta apagarse, el minuto y lo que tarda en arrancar. Con `00 01 00 00` y `00 00 00 01` no volvió porque el primer byte es el menos importante: eran 256 minutos y muchos más |
| Apagado inminente | `0x27` | No se probó. UPSMON lo usa para el ahorro de energía en otros modelos |

### Cómo las manda UPSMON Pro

Se miró qué escribe su servicio en el USB, sin ejecutarlo. Coincide con lo que se midió y con el [controlador de NUT](https://github.com/networkupstools/nut/blob/master/drivers/powercom-hid.c) para estos equipos. Lo que no está en la tabla de arriba está **sin probar** en este UPS.

| Función | Orden del protocolo | Por USB |
|---|---|---|
| Autotest rápido, hasta batería baja, cancelar | `T`, `TL`, `CT` | `0x15` = 1, 2, 3 |
| Autotest de n minutos | `T<n>` | `0x15` = n + 3 |
| Apagar la salida | `S<n>` | `0x0F` = un número de la lista: 1 son 12 s, 2 son 18 s y así de a 6 hasta 9, que es 1 minuto; de 10 a 18 son de 2 a 10 minutos |
| Apagar y volver después de m minutos | `S<n>R<m>` | Primero `0x10` = m en dos bytes, el menos importante adelante; después `0x0F` como arriba |
| Alarma | `Q` | `0x13` = 1 o 2, según cómo esté |
| Ahorro de energía | `G1`, `G0` | `0x27` = 1 o 0 en unos modelos. En otros, la orden escrita tal cual |

Para esto último, UPSMON escribe `AD 00 01` y después el texto de la orden en los reportes `0xA0` a `0xA4`: en el primero, el largo más uno y seis letras, y en los demás, siete. Si este UPS lo acepta, también se le podrían preguntar los watts, cuántos cortes tuvo y su modelo. Falta probarlo, y hacerlo con la PC en la pared.

**Falsas alarmas.** Al pasar a batería y volver, la comunicación interna del UPS se ensucia. Durante unos 4 s el HID informó 165 % de carga, sobrecarga y batería para reemplazar, todo falso. La respuesta original llegó visiblemente rota y se pudo descartar. Por eso VoltScope decide con esa respuesta y no con los campos HID. Windows también se confundió: anotó dos cambios de alimentación, y uno fue al volver la salida, sin ningún corte.

**Seguridad.** Cualquier programa del usuario puede apagar la salida. VoltScope lee con permiso de lectura, y no tiene escrita ninguna orden que la apague. El autotest y la alarma los manda con los mismos reportes que se probaron acá, pero **desde VoltScope todavía no se probaron**.

El monitor enchufado se informó siempre como 0 %: los consumos chicos no se ven.

El protocolo serie tiene más: watts, historial de cortes, fecha de batería. El chip USB no las pregunta por su cuenta.

## Los cortes

### Con la PC en el UPS

A las 05:30:05 se desenchufó el UPS de la pared con la PC conectada y en reposo. La PC se apagó en el acto y no llegó a grabarse ningún dato a batería (`data/corte-breve.csv`). Windows y los discos quedaron bien. **No repetir con la PC enchufada a este UPS** hasta cambiar la batería.

### Con la PC en la pared

Solo un monitor suspendido en el UPS (`data/corte-monitor.csv`). Es la primera vez que se graba el UPS a batería:

| Segundo | Entrada | Batería | Qué pasó |
|---|---|---|---|
| 0 | 0 V | 96 %, 13,6 V | Se corta la luz. Se prende el bit «sin red» |
| 3 | 0 V | 0 %, 10,3 V | La batería se hunde. Suena el pitido continuo, que no se puede silenciar |
| 6 | 0 V | 0 % | Bit de batería baja |
| 7 | 0 V | 0 %, 10,3 V | El UPS corta la salida |
| 7,5 | | | **Windows apaga la PC**: evento 524 («Critical Battery Trigger Met») y 1074 |

- El apagado fue ordenado y lo pidió Windows, no la sonda, que solo lee, ni UPSMON, que está deshabilitado.
- **Mientras el USB esté conectado, si el UPS se queda sin batería Windows apaga la PC**, aunque la PC no cuelgue del UPS.
- Un corte se detecta en 1 o 2 segundos.
- La caída de tensión en los primeros segundos a batería es la manera de medir su salud. Con red no se puede saber.

### Uno de verdad, con la PC en el UPS

El 23-12-2026 a las 14:24:35. Es el primero que VoltScope vio sin que nadie lo provocara:

| Hora | Qué pasó |
|---|---|
| 14:23:20 | La tensión sale de lo normal. Llega a bajar a 170 V |
| 14:24:04 | El UPS la sube 30 V durante 8 segundos, y la suelta |
| 14:24:35 | Se corta la luz. VoltScope anota el comienzo y la PC se apaga sin aviso (evento 41 de Windows) |

- El comienzo del corte llegó al disco. Los 4 minutos anteriores y lo que hizo la batería se perdieron: por eso la 0.3.1 los guarda apenas empieza.
- Más de un minuto de tensión baja antes del corte puede servir de aviso. Con un solo caso no alcanza para saberlo.

Ese mismo día, cerca de las 14:56, la PC se apagó otra vez sin aviso. VoltScope estaba midiendo y no llegó a leer nada raro: entre una respuesta del UPS y la siguiente pasan 1 o 2 segundos, y la batería agotada no aguantó ni eso. No se sabe si fue un corte, porque el UPS no lo dijo. Desde la 0.4 la caja negra guarda lo que se leyó hasta el último momento.

## Cómo repetir las pruebas

La PC va directo a la pared. Al UPS se le deja solo el USB y una carga chica, como una lámpara o un cargador. Así se puede hacer el autotest y probar las órdenes. Para cortar la luz, antes hay que poner la acción de batería crítica de Windows en «no hacer nada», y después volver a dejarla como estaba.

## Falta saber

- Si el regreso de la salida anda con otros tiempos, y si acepta órdenes escritas tal cual.
- Si el cable nuevo termina con las desconexiones. Si no, el problema es la placa USB del UPS.
- Si el valor de «falla» guarda un microcorte.
- Si la alarma y el autotest andan desde VoltScope.
- Si un NEO 650 contesta igual, y si su porcentaje de carga sigue la misma cuenta.
- Si la cuenta de los watts se sostiene con consumos altos.
