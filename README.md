<div align="center">

<img src="docs/img/banner.svg" alt="VoltScope. A la derecha, 100 segundos reales de un UPS: entran unos 194 V y salen unos 222" width="100%">

**Español** &nbsp;|&nbsp; [English](README.en.md)

**Qué tensión le llega a tu UPS, qué les da a tus equipos y cuánto estás usando.**

![Windows 11](https://img.shields.io/badge/Windows-11-1c67b0?style=flat-square)
[![Última versión](https://img.shields.io/github/v/release/wolkowyski/voltscope?style=flat-square&label=versi%C3%B3n&color=af4610)](https://github.com/wolkowyski/voltscope/releases/latest)
[![Pruebas](https://img.shields.io/github/actions/workflow/status/wolkowyski/voltscope/release.yml?style=flat-square&label=pruebas&color=1e764a)](https://github.com/wolkowyski/voltscope/actions/workflows/release.yml)
![Rust](https://img.shields.io/badge/Rust-2024-866100?style=flat-square)
[![Licencia MIT](https://img.shields.io/badge/licencia-MIT-5a6a6f?style=flat-square)](LICENSE)

[**Descargar**](https://github.com/wolkowyski/voltscope/releases/latest) &nbsp;|&nbsp; [Empezar](#empezar) &nbsp;|&nbsp; [Qué muestra](#página-por-página) &nbsp;|&nbsp; [Cuánto creerle](#cuánto-creerle-a-cada-dato) &nbsp;|&nbsp; [Cómo está hecho](#cómo-está-hecho) &nbsp;|&nbsp; [Novedades](CHANGELOG.md)

</div>

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/img/now.webp">
  <img src="docs/img/anim-now.webp" alt="Entran 194 V, el UPS les suma 28 y salen 222, con unos 230 W en uso. Debajo, el UPS en 3D gira, se abre y se desarma en sus piezas" width="100%">
</picture>

VoltScope lee tu UPS por USB y muestra en vivo lo que entra, lo que sale y cuánto corrige. Guarda las subas, las bajas y los cortes, y mide cómo respondió la batería en cada uno. Se mira desde la PC o el celular, en español o en inglés.

Está hecho para los **TRV NEO 850 y 650**, que por dentro son Powercom.

| <img src="docs/img/icon-reads.svg" alt="" width="40"><br>Solo lee | <img src="docs/img/icon-honest.svg" alt="" width="40"><br>Avisa si un dato no es real | <img src="docs/img/icon-file.svg" alt="" width="40"><br>Es un solo archivo |
|---|---|---|
| Le manda algo al UPS solo si se lo pedís: silenciar la alarma o hacer un autotest. No puede apagar las tomas. | Lo que el UPS informa mal va tachado y con el porqué. Lo que se estima se muestra como un rango. | Pesa 1,5 MB. Sin instalador, drivers, permisos de administrador, cuentas ni internet. |

## Por qué existe

El 23 de diciembre de 2026, un NEO 850 informaba 100 % de batería y esa misma mañana había aprobado su autotest. Se cortó la luz con un solo monitor enchufado, y a los 7 segundos se apagó.

Con luz, este UPS no sabe cómo está su batería: los 13,7 V que informa son los del cargador. VoltScope separa lo que es cierto de lo que no, y guarda cada lectura para que un corte se pueda volver a ver. Este es aquel, repetido sobre el UPS desarmado:

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/img/replay.webp">
  <img src="docs/img/anim-cut.webp" alt="Un corte paso a paso: la entrada cae a 0 V, los relés sueltan la red, los transistores arman los 220 V, la batería se hunde de 13,6 a 10,3 V y las tomas quedan sin tensión" width="100%">
</picture>

Podés ver así cualquiera de los tuyos. Si todavía no tuviste ninguno, vienen este y un ejemplo con una batería sana.

## Qué hace el UPS con cada tensión

Que la tensión ande mal no quiere decir que el UPS use la batería. Su transformador tiene un escalón para subirla y otro para bajarla, y con eso la corrige sin gastarla. VoltScope te dice en cuál está y cuántos volts suma o resta.

<img src="docs/img/zones.es.svg" alt="Lo que sale según lo que entra. Debajo de 165 V usa la batería; de 165 a 200 la sube un 14 %; de 200 a 240 pasa como viene; de 240 a 275 la baja un 13 %; arriba de 275 usa la batería" width="100%">

La franja verde es lo normal: 220 V, 8 % para cada lado. Los tramos se pisan porque el UPS recuerda su escalón, para no cambiar a cada rato: empieza a subirla cerca de 200 V y la suelta cerca de 208.

<sub>La subida está medida en un NEO 850. Los límites de la batería salen de su manual. La bajada, de los manuales de otros Powercom: todavía no se vio en este.</sub>

> El fondo de la página es un mapa donde la altura es la tensión, con una curva de nivel cada 2 V. Si la tensión sube, el terreno sube. Cuanto más inestable, más rápido se mueve, y en un corte queda plano.

## Un vistazo

### El laboratorio

Un UPS que calcula la página, para probar sin riesgo: nada le llega al tuyo. Movés la tensión que entra, los watts enchufados o la edad de la batería, y el UPS en 3D, los números y la electricidad responden como lo haría el de verdad. Cada control muestra su cuenta.

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/img/lab.webp">
  <img src="docs/img/anim-lab.webp" alt="El laboratorio: la tensión baja y el UPS la sube, sube y el UPS la baja, se corta la luz y trabaja la batería. Al envejecerla a 5 años, se hunde" width="100%">
</picture>

Con luz, una batería de 5 años marca lo mismo que una nueva. En un corte, se hunde en segundos. Cómo envejece cada una es un ejemplo; lo que dura una nueva sale de la tabla de su fabricante.

### Pieza por pieza

Tocá una pieza del UPS desarmado para verla sola, de cerca y abierta. Al costado hay algo para probar, y lo que hacés pasa también en la pieza. Más abajo está la física con tus números, cómo se dibuja en un plano, qué hizo en tu UPS y cómo se nota si falla.

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/img/part.webp">
  <img src="docs/img/anim-part.webp" alt="La cámara se acerca a los relés, que se vuelven transparentes. Al darle corriente a la bobina, la chapa baja y los contactos se tocan" width="100%">
</picture>

> [!WARNING]
> No abras tu UPS para compararlo: guarda tensión peligrosa aun desenchufado. El tipo de cada pieza es real, pero su lugar exacto es de ejemplo.

### Lo demás

| ![Los watts de cada media hora sobre los 510 que puede dar, con los ratos sin medir rayados](docs/img/power.webp) | ![Una consola, un monitor y un router sumados a lo que ya se usa: entra, pero justo](docs/img/plan.webp) |
|:---:|:---:|
| **El consumo,** en porcentaje, watts y VA, con lo que suma por día y por mes | **¿Y si enchufo esto?** Elegís equipos y dice si el UPS los aguanta y cuánto duraría un corte |
| ![Un mes hora por hora: cada cuadrado tiene el color de su tensión y los cortes van en rojo](docs/img/history.webp) | ![Dos reglas unidas por líneas: arriba lo que entra, abajo lo que sale](docs/img/curve.webp) |
| **El mapa de un mes,** hora por hora, con los cortes y a qué hora anda peor | **Cómo corrige tu UPS:** las líneas inclinadas son las veces que movió la tensión |
| ![La batería en 3D, qué se sabe de ella y su libreta con cada corte](docs/img/battery.webp) | ![Un corte de cerca: la tensión baja en escalones, el UPS la sube por unos segundos y al final se corta la luz](docs/img/closeup.webp) |
| **La batería,** qué hay que creerle al UPS y una libreta con su edad y cada corte | **La caja negra:** los 2 minutos de antes y los 2 de después de cualquier cosa que haya pasado |

<img src="docs/img/mini.webp" alt="194 V que salen como 222, 230 W, 44 %" align="right">

**La mini ventana** deja los volts y los watts a la vista, por encima de todo, para cuando jugás. No usa la placa de video: se dibuja solo cuando un número cambia. En pantalla completa exclusiva, el juego la tapa; en ventana sin bordes se ve.

<sub>Las imágenes son con datos de ejemplo, menos el corte repetido.</sub>

## Empezar

Hace falta Windows 11 de 64 bits y un [UPS compatible](#en-qué-equipos-anda) conectado por USB.

1. Descargá `voltscope.exe` de la [última versión](https://github.com/wolkowyski/voltscope/releases/latest) y guardalo donde lo quieras dejar.
2. Abrilo. Se abre su ventana y queda un ícono al lado del reloj con los volts de ahora. Cerrar la ventana no lo cierra: sigue midiendo, y desde el ícono la volvés a abrir.
3. La primera vez, una bienvenida te pregunta lo que el UPS no puede saber: qué hay en cada toma, cuánto pagás el kWh, si arranca con Windows y si lo querés en el celular. Todo se puede saltar.
4. Si tu UPS no es un NEO 850, elegí cuál es en *Ajustes*, **Tu UPS**: de ahí salen los límites y los avisos.

Conviene activar **Iniciar con Windows** en *Ajustes*: el historial solo se arma mientras VoltScope está abierto.

<details>
<summary><b>Windows muestra un aviso al abrirlo</b></summary>
<br>

Es SmartScreen, y aparece porque el archivo no está firmado: un certificado para firmarlo se paga. Lo que sí tiene es un certificado de GitHub que dice de qué código salió. Se comprueba con [GitHub CLI](https://cli.github.com/):

```powershell
gh attestation verify voltscope.exe --repo wolkowyski/voltscope
```

</details>

<details>
<summary><b>Actualizarlo</b></summary>
<br>

Cerralo desde el ícono y reemplazá el archivo por el nuevo. Tus datos están en otra carpeta y se conservan.

</details>

<details>
<summary><b>No encuentra el UPS, o se desconecta a cada rato</b></summary>
<br>

`voltscope diagnose` muestra durante 7 segundos lo que contesta.

Si va y viene, probá primero con otro cable USB. El chip que habla con la PC se alimenta por ese mismo cable: uno malo le corta los datos y la energía a la vez. VoltScope lo anota como un rato sin datos y no lo confunde con un corte.

No hace falta UPSMON Pro ni ningún driver: alcanza con el que Windows instala solo.

</details>

## Página por página

| Página | Qué tiene |
|:---:|---|
| <img src="docs/img/icon-now.svg" alt="" width="36"><br>**Ahora** | Cuánto entra, cuánto sale, la diferencia y cuánto se usa. El UPS en 3D, con la electricidad corriendo por los cables según lo que está pasando. El resumen de hoy, el perfil de los últimos 5 minutos a 24 horas, lo último que pasó y la batería |
| <img src="docs/img/icon-power.svg" alt="" width="36"><br>**Consumo** | Los watts y los VA sobre los que puede dar, y cuánto queda antes del límite. Los kWh y el gasto de hoy, del mes y a fin de mes. Y una lista de equipos para saber qué más podés enchufar |
| <img src="docs/img/icon-history.svg" alt="" width="36"><br>**Historial** | Cada día, semana, mes o año: qué parte del tiempo anduvo bien, los extremos, los cortes, cuánto corrigió el UPS y a qué hora anda peor. Se imprime o se descarga para Excel |
| <img src="docs/img/icon-data.svg" alt="" width="36"><br>**Datos** | Todo lo que informa el UPS y lo que dice su manual, qué quiere decir cada cosa y cuánto se le puede creer |
| <img src="docs/img/icon-lab.svg" alt="" width="36"><br>**Laboratorio** | Un UPS calculado, para mover la tensión, lo que enchufás y la edad de la batería, y cortarle la luz |
| <img src="docs/img/icon-settings.svg" alt="" width="36"><br>**Ajustes** | Tomas, qué UPS tenés, tensión normal, avisos, mini ventana, precio del kWh, celular, apariencia, idioma y copia de los datos. Se guardan solos |

<details>
<summary><b>Qué anota, y cuándo te avisa Windows</b></summary>
<br>

| Evento | Cuándo | Aviso |
|---|---|---|
| Corte de luz | Apenas el UPS dice que no hay red. Se guarda en el acto y mientras dura, por si la PC se apaga | Enseguida |
| Tensión baja o alta | Fuera de lo normal: 202 a 238 V, o lo que elijas. Termina cuando vuelve por 2 minutos | A los 30 segundos |
| El UPS sube o baja la tensión | La salida se aleja de la entrada. Anota cuánto | A los 10 segundos |
| Cerca del límite | El consumo pasa del 90 % de los watts que el UPS puede dar | A los 10 segundos |
| Pico o caída breve | El UPS informa un sobresalto entre dos lecturas | No |
| Tomas apagadas | Hay luz, pero el UPS cortó su salida | Enseguida |
| La PC se apagó de golpe | Al volver, si nadie cerró el programa y el UPS no había avisado de un corte | No |
| Sin datos | 10 segundos sin una respuesta. No se confunde con un corte | A los 2 minutos |

En *Ajustes* se elige de cuáles enterarse. Además de los eventos se guarda cada lectura, una cada uno o dos segundos. Los últimos 7 días quedan enteros; después, solo lo que rodea a los cortes, los picos, las tomas apagadas y los apagones de la PC.

</details>

## Cuánto creerle a cada dato

Cada dato lleva su marca, y al tocarlo cuenta por qué. Lo que se midió y cómo está en la [investigación](docs/RESEARCH.md).

| Marca | Qué quiere decir | Datos |
|:---:|---|---|
| **Firme**<br><img src="docs/img/mark-firm.svg" alt="Línea entera" width="48"> | Se comprobó con mediciones en este UPS | Tensión de entrada y de salida, corrección, tensión de batería, estado, alarma |
| **Orientativo**<br><img src="docs/img/mark-rough.svg" alt="Línea cortada" width="48"> | Es un indicio, no una medida | Watts, VA y su porcentaje, frecuencia, último pico |
| **De su manual**<br><img src="docs/img/mark-spec.svg" alt="Línea doble" width="48"> | Lo promete el fabricante | Potencia máxima, factor de potencia |
| **No es real**<br><img src="docs/img/mark-false.svg" alt="Línea de puntos" width="48"> | El UPS lo informa, pero no se corresponde con lo que pasa | Porcentaje de carga, carga de la batería, autonomía, autotest, temperatura, fecha |

**Los watts son una estimación.** El UPS solo informa un porcentaje, y encima se queda corto: con 10 %, el procesador y la placa de video solos ya usaban más que el 10 % de 510 W. VoltScope lo corrige, y la cuenta puede errar un 20 % para cada lado. Se afina en *Ajustes* con un medidor de enchufe, o con lo que dice [WattScope](https://github.com/wolkowyski/wattscope) si está abierto en la misma PC.

## Cómo está hecho

<img src="docs/img/flow.es.svg" alt="El UPS se lee por USB, solo lectura. voltscope.exe lee 5 veces por segundo, descarta lo dañado, decide qué pasó y lo guarda en el disco. De ahí sale a su ventana, al ícono y los avisos, a la mini ventana y, si se activa, al celular" width="100%">

- **Una sola dependencia:** `windows-sys`, las funciones de Windows para Rust. El dibujo en 3D es WebGL 2 y la página no usa ninguna librería.
- **No molesta.** De fondo usa 2 MB de memoria y casi nada de procesador, medido durante 12 segundos en un Ryzen 5 7600. La ventana abierta gasta más: es el motor de Edge.
- **Aguanta un corte.** El principio de un corte se escribe en el disco en el acto, porque la PC se puede apagar en ese instante.
- **Se prueba con cortes reales.** Las pruebas repiten [grabaciones de este UPS](data/README.md), y corren antes de que salga cada versión.

El detalle y el porqué de cada decisión están en la [arquitectura](docs/ARCHITECTURE.md). Qué se midió, y cómo, en la [investigación](docs/RESEARCH.md).

## Lo que le podés pedir al UPS

Desde la PC, tocando el botón del frente en el dibujo:

- **Silenciar o activar la alarma.**
- **Hacer un autotest:** unos segundos a batería. Hay que mantener apretado, y queda apagado si en el último corte la batería no aguantó, porque te apagaría la PC.

VoltScope abre el UPS para escribir en ese instante y nada más. En esa misma ventana podés apretar un botón de mentira para ver qué hace el de verdad según cuánto lo mantengas.

### Qué no hace

- **No apaga las tomas** ni programa horarios: de ellas cuelga la PC.
- **No apaga la PC.** Eso lo hace Windows cuando el UPS informa batería crítica. Con la batería agotada puede no llegar a tiempo.
- **No mide la autonomía.** La que informa el UPS es falsa. VoltScope calcula cuánto daría una batería nueva con tu consumo; la tuya se conoce en cada corte.
- **No reemplaza a un tester.** Mide lo que ve el UPS, en pasos de 2 V.

## Desde el celular

Es la misma página, solo para mirar. Viene apagado: se activa en *Ajustes*, **Celular**, y se entra escaneando un código.

![La página en una pantalla angosta: ahora, el consumo, el historial y los relés de cerca](docs/img/phone.webp)

- **En casa,** con el celular en el mismo wifi. Los datos viajan sin cifrar, así que usalo en una red de confianza. La primera vez, Windows pide permiso para dejarlo pasar por el firewall: vale solo para este programa y tu red.
- **Afuera,** con [Tailscale](https://tailscale.com/download) en los dos equipos. Va cifrado y no hay que abrir puertos.

## Privacidad

No hay cuentas, telemetría ni internet. Los datos se ven solo desde la misma PC, salvo que actives el celular.

<details>
<summary><b>Dónde quedan tus datos, y cómo llevarlos o borrarlos</b></summary>
<br>

- Todo se guarda en `%LOCALAPPDATA%\voltscope`, en archivos de texto: `config.txt`, `history.csv`, `events.csv`, `curve.csv` y la carpeta `detail`, con la caja negra. Son unos 6 MB por año, más unos 12 MB de los últimos 7 días. En `webview`, Windows guarda lo que necesita la ventana.
- Para llevarlo a otra PC, en *Ajustes*, **Tus datos**, guardás una copia en un solo archivo y la traés allá. Se suma a lo que haya sin repetir nada. No lleva la clave del celular.
- Para borrar todo: desactivá *Iniciar con Windows*, cerralo desde el ícono y eliminá esa carpeta y el ejecutable. Si dejaste entrar al celular, borrá también la regla `voltscope` del firewall.

</details>

## En qué equipos anda

| | Probado | Sin probar |
|---|---|---|
| UPS | TRV NEO 850 (USB `0D9F:0004`) | TRV NEO 650, con sus límites en *Ajustes*. Otros Powercom (`0D9F`): VoltScope prueba leerlos y, si no puede, lo dice. Los NEO 650A y 850A no tienen USB |
| Órdenes | Alarma y autotest, con la sonda y en un NEO 850 | Las mismas desde VoltScope |
| Ventana | La propia, con el WebView2 que trae Windows 11, Chrome y la mini ventana | Firefox, Edge. La mini ventana sobre un juego |
| Celular | La página en una ventana angosta y el acceso por la red, desde la misma PC | Un celular real, Tailscale |

## Desarrollo

Con [Rust](https://rustup.rs/) instalado:

```powershell
git clone https://github.com/wolkowyski/voltscope
cd voltscope
cargo build --release            # queda en target\release\voltscope.exe
cargo test                       # lectura, eventos, historial y servidor
node --test web/page.test.js     # lo que dice la página; no instala nada
```

También tienen que pasar `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings` y `npx prettier@3.10.3 --check web`.

Para ver un corte sin cortar la luz, la versión de desarrollo repite una grabación real. Con otra carpeta de datos se abre al lado de la de siempre, en el puerto siguiente.

```powershell
$env:VOLTSCOPE_PLAY='data\corte-monitor.csv'; $env:VOLTSCOPE_DATA="$env:TEMP\voltscope-prueba"; cargo run
```

| Carpeta | Qué hay |
|---|---|
| `src/` | El programa: leer el UPS, decidir qué pasó, guardarlo, servir la página y el ícono |
| `web/` | La página, sin librerías ni compilación: lo común en `base`, el dibujo en 3D en `ups3d`, y cada página en `now` y `pages`. Va adentro del ejecutable |
| `assets/` | El ícono y los datos del ejecutable |
| `data/` | [Grabaciones reales](data/README.md) de este UPS, que usan las pruebas |
| `tools/` | La sonda de solo lectura con la que se investigó el UPS |
| `docs/` | [Arquitectura](docs/ARCHITECTURE.md), [investigación](docs/RESEARCH.md) y las imágenes |

## Licencia

[MIT](LICENSE). VoltScope no tiene relación con TRV ni con Powercom.
