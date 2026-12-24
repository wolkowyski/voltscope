<div align="center">

<img src="docs/img/banner.svg" alt="VoltScope. A la derecha, 100 segundos reales de un UPS: entran unos 194 V y salen unos 222" width="100%">

**Español** &nbsp;|&nbsp; [English](README.en.md)

**Qué tensión recibe el UPS, qué entrega a los equipos y cuánto consumen.**

![Windows 11](https://img.shields.io/badge/Windows-11-1c67b0?style=flat-square)
[![Última versión](https://img.shields.io/github/v/release/wolkowyski/voltscope?style=flat-square&label=versi%C3%B3n&color=af4610)](https://github.com/wolkowyski/voltscope/releases/latest)
[![Pruebas](https://img.shields.io/github/actions/workflow/status/wolkowyski/voltscope/release.yml?style=flat-square&label=pruebas&color=1e764a)](https://github.com/wolkowyski/voltscope/actions/workflows/release.yml)
![Rust](https://img.shields.io/badge/Rust-2024-866100?style=flat-square)
[![Licencia MIT](https://img.shields.io/badge/licencia-MIT-5a6a6f?style=flat-square)](LICENSE)

[**Descargar**](https://github.com/wolkowyski/voltscope/releases/latest) &nbsp;|&nbsp; [Empezar](#empezar) &nbsp;|&nbsp; [Qué muestra](#página-por-página) &nbsp;|&nbsp; [Confiabilidad](#confiabilidad-de-cada-dato) &nbsp;|&nbsp; [Cómo está hecho](#cómo-está-hecho) &nbsp;|&nbsp; [Novedades](CHANGELOG.md)

</div>

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/img/now.webp">
  <img src="docs/img/anim-now.webp" alt="Entrada de 194 V, que el UPS eleva a 222, con unos 230 W de consumo. Debajo, el UPS en 3D gira, se abre y se separa en sus componentes" width="100%">
</picture>

VoltScope lee el UPS por USB y muestra en vivo la tensión de entrada, la de salida y cuánto corrige. Registra las tensiones altas y bajas y los cortes, y mide cómo respondió la batería en cada uno. Se consulta desde la PC o el teléfono, en español o en inglés.

Está hecho para los **TRV NEO 850 y 650**, con electrónica de Powercom.

| <img src="docs/img/icon-reads.svg" alt="" width="40"><br>Solo lee | <img src="docs/img/icon-honest.svg" alt="" width="40"><br>Indica qué datos no son reales | <img src="docs/img/icon-file.svg" alt="" width="40"><br>Es un solo archivo |
|---|---|---|
| Envía una orden al UPS solo si el usuario la pide o la programa: silenciar la alarma o hacer un autotest. No puede apagar las tomas. | Lo que el UPS informa mal aparece marcado y con su motivo. Lo que se estima se muestra como un rango. | Pesa 1,7 MB. Sin instalador, drivers, permisos de administrador, cuentas ni internet. |

## Por qué existe

El 23 de diciembre de 2026, un NEO 850 informaba 100 % de batería y esa misma mañana había aprobado su autotest. Hubo un corte con un solo monitor conectado, y a los 7 segundos se apagó.

Con red eléctrica, este UPS no conoce el estado de su batería: los 13,7 V que informa son los del cargador. VoltScope separa los datos reales de los que no lo son, y guarda cada lectura para poder volver a ver un corte. Este es aquel, repetido sobre el UPS en 3D:

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/img/replay.webp">
  <img src="docs/img/anim-cut.webp" alt="Un corte paso a paso: la entrada cae a 0 V, los relés se separan de la red, los transistores generan los 220 V, la batería cae de 13,6 a 10,3 V y las tomas quedan sin tensión" width="100%">
</picture>

Cualquier corte del historial se puede ver de esta forma. Si todavía no hay ninguno, se incluyen este y un ejemplo con una batería sana.

## Qué hace el UPS con cada tensión

Una tensión anormal no siempre activa la batería. El transformador tiene un escalón para elevarla y otro para reducirla, y con eso la corrige sin descargarla. VoltScope indica en cuál está y cuántos volts suma o resta.

<img src="docs/img/zones.es.svg" alt="Tensión de salida según la de entrada. Por debajo de 165 V usa la batería; de 165 a 200 la eleva un 14 %; de 200 a 240 pasa sin cambios; de 240 a 275 la reduce un 13 %; por encima de 275 usa la batería" width="100%">

La franja verde es el rango normal: 220 V, con un 8 % en ambos sentidos. Los tramos se superponen porque el UPS conserva su escalón, para no conmutar de forma continua: empieza a elevarla cerca de 200 V y deja de hacerlo cerca de 208.

<sub>La elevación está medida en un NEO 850. Los límites de la batería provienen de su manual. La reducción, de los manuales de otros Powercom: todavía no se registró en este.</sub>

> El fondo de la página es un mapa donde la altura es la tensión, con una curva de nivel cada 2 V. Si la tensión sube, el terreno sube. Cuanto más inestable, más rápido se mueve, y en un corte queda plano.

## Un vistazo

### El circuito, en vivo

El mismo UPS como esquema eléctrico: por dónde circula la energía en este momento, con la tensión de cada tramo, el escalón del transformador y el estado de la batería. Cada componente abre su propia página.

![El esquema con 194 V de entrada: la red en azul pasa por el fusible y los relés, el transformador suma 28 V y las tomas reciben 222 V, en verde. Debajo, la batería, el inversor, el controlador y la PC](docs/img/diagram.webp)

### El laboratorio

Un UPS simulado por la página, para probar sin riesgo: ninguna acción llega al real. Al cambiar la tensión de entrada, la carga conectada o la edad de la batería, el UPS en 3D, los valores y la electricidad responden como lo haría el equipo. Cada control muestra su cálculo.

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/img/lab.webp">
  <img src="docs/img/anim-lab.webp" alt="El laboratorio: la tensión baja y el UPS la eleva, sube y el UPS la reduce, se corta la energía y trabaja la batería. Con 5 años de antigüedad, su tensión se desploma" width="100%">
</picture>

Con red eléctrica, una batería de 5 años marca lo mismo que una nueva. En un corte, cae en segundos. El envejecimiento es un ejemplo; la duración de una nueva proviene de la tabla de su fabricante.

### Cada componente

Al seleccionar un componente del UPS se lo ve de cerca y por dentro. Al costado hay una prueba interactiva que se refleja en el modelo. Más abajo están la física con los valores actuales, su símbolo en un plano, su actividad en el UPS y los síntomas de falla.

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/img/part.webp">
  <img src="docs/img/anim-part.webp" alt="La cámara se acerca a los relés, que se vuelven transparentes. Al dar corriente a la bobina, la chapa baja y los contactos se tocan" width="100%">
</picture>

> [!WARNING]
> No abras el UPS para compararlo: conserva tensión peligrosa incluso desconectado. El tipo de cada componente es real, pero su ubicación es ilustrativa.

### Lo demás

| ![Los watts de cada media hora sobre los 510 que puede entregar, en verde, amarillo, naranja y rojo según el uso, con los períodos sin medir rayados](docs/img/power.webp) | ![Una consola, un monitor y un router sumados al consumo actual: es posible, con poco margen](docs/img/plan.webp) |
|:---:|:---:|
| **El consumo,** en porcentaje, watts y VA, con el total por día y por mes. El color cambia al 50, 80 y 90 % | **¿Qué más se puede conectar?** Indica si el UPS admite los equipos elegidos y cuánto duraría un corte |
| ![Dos semanas lado a lado: tiempo en tensión normal, promedio, mínima, máxima, cortes y su diferencia](docs/img/compare.webp) | ![Un mes hora por hora: cada cuadrado tiene el color de su tensión y los cortes van en rojo](docs/img/history.webp) |
| **La comparación entre períodos:** un día, semana, mes o año contra otro, con lo que mejoró o empeoró | **El mapa de un mes,** hora por hora, con los cortes y las mejores y peores horas |
| ![La batería en 3D, qué se sabe de ella y su registro con cada corte](docs/img/battery.webp) | ![Un corte en detalle: la tensión baja, el UPS la eleva por unos segundos y al final se corta la energía](docs/img/closeup.webp) |
| **La batería:** su estado real, su antigüedad, su garantía y cada corte que enfrentó | **La caja negra:** los 2 minutos anteriores y los 2 posteriores a cualquier evento |
| ![Dos reglas unidas por líneas, arriba la entrada y abajo la salida, con la de 204 V señalada: el UPS le sumó 30 V](docs/img/curve.webp) | ![Las ocho luces que envía el UPS, con su color y su significado: red presente, corrección activa, sin alertas](docs/img/signals.webp) |
| **Cómo corrige el UPS:** las líneas inclinadas son las veces que modificó la tensión | **Las ocho señales del UPS,** en vivo, con lo que significa cada una |

<img src="docs/img/mini.webp" alt="194 V que salen como 222, 230 W, 44 %" align="right">

**La mini ventana** mantiene los volts y los watts a la vista, por encima de las demás, durante un juego. No usa la placa de video: se dibuja solo cuando un valor cambia. En pantalla completa exclusiva, el juego la tapa; en ventana sin bordes se ve.

<sub>Las imágenes usan datos de ejemplo, salvo el corte repetido.</sub>

## Empezar

Requiere Windows 11 de 64 bits y un [UPS compatible](#equipos-compatibles) conectado por USB.

1. Descarga `voltscope.exe` de la [última versión](https://github.com/wolkowyski/voltscope/releases/latest) y guárdalo en su ubicación definitiva.
2. Ábrelo. Aparece su ventana y un ícono junto al reloj con los volts actuales. Cerrar la ventana no detiene la medición: desde el ícono se vuelve a abrir.
3. La primera vez, una bienvenida pide lo que el UPS no puede conocer: qué hay en cada toma, el precio del kWh, si se inicia con Windows y si se consulta desde el teléfono. Todo es opcional.
4. Si el UPS no es un NEO 850, indica el modelo en *Ajustes*, **Tu UPS**: de él dependen los límites y los avisos.

Conviene activar **Iniciar con Windows** en *Ajustes*: el historial solo se registra mientras VoltScope está abierto.

<details>
<summary><b>Windows muestra un aviso al abrirlo</b></summary>
<br>

Es SmartScreen, y aparece porque el archivo no está firmado: un certificado de firma es pago. Lo que sí incluye es un certificado de GitHub que indica de qué código proviene. Se comprueba con [GitHub CLI](https://cli.github.com/):

```powershell
gh attestation verify voltscope.exe --repo wolkowyski/voltscope
```

</details>

<details>
<summary><b>Actualizarlo</b></summary>
<br>

Ciérralo desde el ícono y reemplaza el archivo por el nuevo. Los datos están en otra carpeta y se conservan.

</details>

<details>
<summary><b>No encuentra el UPS, o se desconecta con frecuencia</b></summary>
<br>

`voltscope diagnose` muestra durante 7 segundos lo que responde.

Si la conexión es intermitente, prueba primero con otro cable USB. El chip que se comunica con la PC se alimenta por ese mismo cable: uno defectuoso interrumpe los datos y la energía a la vez. VoltScope lo registra como un período sin datos y no lo confunde con un corte.

No se necesita UPSMON Pro ni ningún driver: basta con el que Windows instala por sí solo.

</details>

<details>
<summary><b>Que la PC se encienda sola al volver la energía</b></summary>
<br>

Se configura en el BIOS de la PC, en la opción «Restore on AC Power Loss» o una equivalente: el nombre cambia según el fabricante. Con **Iniciar con Windows** activado, VoltScope vuelve a medir desde ese momento.

</details>

## Página por página

| Página | Contenido |
|:---:|---|
| <img src="docs/img/icon-now.svg" alt="" width="36"><br>**Ahora** | Entrada, salida, corrección, consumo y frecuencia. El UPS en 3D o su esquema eléctrico, con la electricidad según lo que ocurre. El resumen del día, los eventos recientes, la batería y un gráfico de tensión, consumo, batería o frecuencia de los últimos 5 minutos a 24 horas |
| <img src="docs/img/icon-power.svg" alt="" width="36"><br>**Consumo** | Los watts y los VA sobre la capacidad del UPS, y el margen antes del límite. Los kWh y el costo del día, del mes y su proyección. Y una lista de equipos para saber qué más se puede conectar |
| <img src="docs/img/icon-history.svg" alt="" width="36"><br>**Historial** | Cada día, semana, mes o año: tiempo en valores normales, extremos, cortes, correcciones y mejores horas. Se compara con otro período, se ordena y se filtra en una tabla, se imprime o se descarga para Excel |
| <img src="docs/img/icon-data.svg" alt="" width="36"><br>**Datos** | Todo lo que informa el UPS y lo que indica su manual, qué significa cada dato y qué tan confiable es |
| <img src="docs/img/icon-lab.svg" alt="" width="36"><br>**Laboratorio** | Un UPS simulado, para cambiar la tensión, la carga y la edad de la batería, y probar un corte |
| <img src="docs/img/icon-settings.svg" alt="" width="36"><br>**Ajustes** | Tomas, modelo de UPS, compra y garantías, rango normal, avisos, mini ventana, precio del kWh, teléfono, apariencia, idioma y copia de los datos. Se guardan de forma automática |

<details>
<summary><b>Qué registra, y cuándo envía un aviso de Windows</b></summary>
<br>

| Evento | Cuándo | Aviso |
|---|---|---|
| Corte de energía | Cuando el UPS informa que no hay red. Se guarda al instante y mientras dura, por si la PC se apaga | De inmediato |
| Tensión baja o alta | Fuera del rango normal: 202 a 238 V, o el elegido. Termina cuando vuelve durante 2 minutos | A los 30 segundos |
| El UPS eleva o reduce la tensión | La salida se aleja de la entrada. Registra cuánto | A los 10 segundos |
| Cerca del límite | El consumo supera el 90 % de los watts que el UPS puede entregar | A los 10 segundos |
| Pico o caída breve | El UPS informa una variación entre dos lecturas | No |
| Tomas apagadas | Hay red, pero el UPS cortó su salida | De inmediato |
| La PC se apagó de forma repentina | Al iniciar, si nadie cerró el programa, Windows no se apagó de forma normal y el UPS no había informado un corte | Al iniciar VoltScope |
| Sin datos | 10 segundos sin respuesta. No se confunde con un corte | A los 2 minutos |
| Garantías y cambio de batería | Con las fechas cargadas en *Ajustes* | Un mes antes, y en la fecha de cambio |

En *Ajustes* se elige cuáles recibir. Además de los eventos se guarda cada lectura, una cada uno o dos segundos. Los últimos 7 días se conservan completos; después, solo lo que rodea a los cortes, los picos, las tomas apagadas y los apagones de la PC.

</details>

## Confiabilidad de cada dato

Cada dato lleva una marca, y al seleccionarlo explica por qué. Lo que se midió, y cómo, está en la [investigación](docs/RESEARCH.md).

| Marca | Qué significa | Datos |
|:---:|---|---|
| **Firme**<br><img src="docs/img/mark-firm.svg" alt="Línea entera" width="48"> | Comprobado con mediciones | Tensión de entrada y de salida, corrección, tensión de batería, estado, alarma |
| **Orientativo**<br><img src="docs/img/mark-rough.svg" alt="Línea cortada" width="48"> | Es un indicio, no una medida exacta | Watts, VA y su porcentaje, frecuencia, último pico |
| **De su manual**<br><img src="docs/img/mark-spec.svg" alt="Línea doble" width="48"> | Dato del fabricante | Potencia máxima, factor de potencia |
| **No es real**<br><img src="docs/img/mark-false.svg" alt="Línea de puntos" width="48"> | El UPS lo informa, pero no coincide con la realidad | Porcentaje de carga, carga de la batería, autonomía, autotest, temperatura, fecha |

**Los watts son una estimación.** El UPS solo informa un porcentaje, menor que el real: con 10 %, el procesador y la placa de video ya consumían más que el 10 % de 510 W. VoltScope lo corrige, con un error posible del 20 % en ambos sentidos. Se ajusta en *Ajustes* con un medidor de enchufe, o con el valor de [WattScope](https://github.com/wolkowyski/wattscope) si está abierto en la misma PC.

**La temperatura es fija en este modelo.** El NEO 850 informa 25,0 °C en todas las lecturas, porque no tiene sensor. Otros Powercom sí la miden: si el valor cambia, VoltScope lo muestra como un dato real.

## Cómo está hecho

<img src="docs/img/flow.es.svg" alt="El UPS se lee por USB, solo lectura. voltscope.exe lee 5 veces por segundo, descarta lo dañado, decide qué ocurrió y lo guarda en el disco. De ahí llega a su ventana, al ícono y los avisos, a la mini ventana y, si se activa, al teléfono" width="100%">

- **Una sola dependencia:** `windows-sys`, las funciones de Windows para Rust. El dibujo en 3D es WebGL 2 y la página no usa ninguna librería.
- **Bajo consumo.** En segundo plano usa 2 MB de memoria y casi nada de procesador, medido durante 12 segundos en un Ryzen 5 7600. La ventana abierta consume más: es el motor de Edge.
- **Resiste un corte.** El inicio de un corte se escribe en el disco al instante, porque la PC se puede apagar en ese momento.
- **Se prueba con cortes reales.** Las pruebas repiten [grabaciones de este UPS](data/README.md), y se ejecutan antes de publicar cada versión.

El detalle y el motivo de cada decisión están en la [arquitectura](docs/ARCHITECTURE.md). Qué se midió, y cómo, en la [investigación](docs/RESEARCH.md).

## Órdenes al UPS

Desde la PC, al seleccionar el botón frontal en el dibujo:

- **Silenciar o activar la alarma.** También se puede desde el ícono junto al reloj, o en un horario: en *Ajustes*, **Avisos y alarma**, se eligen las horas en que se silencia sola y los avisos de Windows llegan sin sonido.
- **Hacer un autotest:** unos segundos con batería. Hay que mantener presionado, y queda bloqueado si en el último corte la batería no resistió, porque apagaría la PC.

VoltScope abre el UPS para escribir solo en ese instante. En la misma ventana hay un simulador del botón, para ver qué hace el real según cuánto se lo mantenga presionado.

### Lo que no hace

- **No apaga las tomas** ni programa su apagado: alimentan la PC.
- **No apaga la PC.** De eso se encarga Windows cuando el UPS informa batería crítica. Con la batería agotada puede no llegar a tiempo.
- **No mide la autonomía.** La que informa el UPS es falsa. VoltScope calcula cuánto duraría una batería nueva con el consumo actual; la real se conoce en cada corte.
- **No reemplaza un multímetro.** Mide lo que ve el UPS, en pasos de 2 V.

## Desde el teléfono

Es la misma página, solo de consulta. Viene desactivado: se activa en *Ajustes*, **Teléfono**, y se accede al escanear un código.

![La página en una pantalla angosta: ahora, el consumo, el historial y el esquema eléctrico](docs/img/phone.webp)

- **En la red local,** con el teléfono en la misma red wifi. Los datos viajan sin cifrar, por lo que conviene usarlo en una red de confianza. La primera vez, Windows pide permiso para habilitarlo en el firewall: vale solo para este programa y esa red.
- **Fuera de la red,** con [Tailscale](https://tailscale.com/download) en ambos equipos. La conexión va cifrada y no requiere abrir puertos.

## Privacidad

No hay cuentas, telemetría ni internet. Los datos se ven solo desde la misma PC, salvo que se active el acceso desde el teléfono.

<details>
<summary><b>Dónde se guardan los datos, y cómo trasladarlos o borrarlos</b></summary>
<br>

- Todo se guarda en `%LOCALAPPDATA%\voltscope`, en archivos de texto: `config.txt`, `history.csv`, `events.csv`, `curve.csv` y la carpeta `detail`, con la caja negra. Ocupan unos 9 MB por año, más unos 15 MB de los últimos 7 días. En `webview`, Windows guarda lo que necesita la ventana.
- Para pasarlos a otra PC, en *Ajustes*, **Tus datos**, se guarda una copia en un solo archivo y se carga en la otra. Se suma a lo existente sin duplicados. No incluye la clave del teléfono.
- Para borrar todo: desactiva *Iniciar con Windows*, cierra el programa desde el ícono y elimina esa carpeta y el ejecutable. Si se habilitó el teléfono, borra también la regla `voltscope` del firewall.

</details>

## Equipos compatibles

| | Probado | Sin probar |
|---|---|---|
| UPS | TRV NEO 850 (USB `0D9F:0004`) | TRV NEO 650, con sus límites en *Ajustes*. Otros Powercom (`0D9F`): VoltScope intenta leerlos y, si no puede, lo indica. Los NEO 650A y 850A no tienen USB |
| Órdenes | Alarma y autotest, con la sonda y en un NEO 850 | Las mismas desde VoltScope |
| Ventana | La propia, con el WebView2 que trae Windows 11, Chrome y la mini ventana | Firefox, Edge. La mini ventana sobre un juego |
| Teléfono | La página en una ventana angosta y el acceso por la red, desde la misma PC | Un teléfono real, Tailscale |

## Desarrollo

Con [Rust](https://rustup.rs/) instalado:

```powershell
git clone https://github.com/wolkowyski/voltscope
cd voltscope
cargo build --release            # queda en target\release\voltscope.exe
cargo test                       # lectura, eventos, historial y servidor
node --test web/page.test.js     # lo que dice la página; no instala nada
```

También deben pasar `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings` y `npx prettier@3.10.3 --check web`.

Para ver un corte sin interrumpir la energía, la versión de desarrollo repite una grabación real. Con otra carpeta de datos se abre junto a la habitual, en el puerto siguiente.

```powershell
$env:VOLTSCOPE_PLAY='data\corte-monitor.csv'; $env:VOLTSCOPE_DATA="$env:TEMP\voltscope-prueba"; cargo run
```

| Carpeta | Contenido |
|---|---|
| `src/` | El programa: lee el UPS, decide qué ocurrió, lo guarda, y sirve la página y el ícono |
| `web/` | La página, sin librerías ni compilación: lo común en `base`, el dibujo en 3D en `ups3d`, y cada página en `now` y `pages`. Va dentro del ejecutable |
| `assets/` | El ícono y los datos del ejecutable |
| `data/` | [Grabaciones reales](data/README.md) de este UPS, que usan las pruebas |
| `tools/` | La sonda de solo lectura con la que se investigó el UPS |
| `docs/` | [Arquitectura](docs/ARCHITECTURE.md), [investigación](docs/RESEARCH.md) y las imágenes |

## Licencia

[MIT](LICENSE). VoltScope no tiene relación con TRV ni con Powercom.
