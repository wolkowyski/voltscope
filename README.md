<div align="center">

<img src="assets/icon.png" alt="" width="104" height="104">

# VoltScope

**Qué tensión le llega a tu UPS, qué les da a tus equipos y cuánto estás usando.**

![Windows 11](https://img.shields.io/badge/Windows-11-1c67b0?style=flat-square)
[![Última versión](https://img.shields.io/github/v/release/wolkowyski/voltscope?style=flat-square&label=versi%C3%B3n&color=bf4d12)](https://github.com/wolkowyski/voltscope/releases/latest)
[![Licencia MIT](https://img.shields.io/badge/licencia-MIT-1f7a4d?style=flat-square)](LICENSE)

[English](README.en.md) &nbsp;|&nbsp; [**Descargar**](https://github.com/wolkowyski/voltscope/releases/latest) &nbsp;|&nbsp; [Cómo usarlo](#cómo-usarlo) &nbsp;|&nbsp; [Qué muestra](#qué-muestra) &nbsp;|&nbsp; [Cuánto creerle](#cuánto-creerle-a-cada-dato) &nbsp;|&nbsp; [Novedades](CHANGELOG.md)

</div>

![Entran 194 V, el UPS le suma 28 y salen 222, con unos 230 W en uso. Debajo, el UPS en 3D sobre un mapa de relieve](docs/img/now.webp)

VoltScope lee tu UPS por USB y muestra en vivo lo que entra, lo que sale y cuánto corrige. Guarda las subas, las bajas y los cortes, y mide cómo respondió la batería en cada uno. Se mira desde la PC o el celular, en español o en inglés.

- **Solo lee, salvo que le pidas algo.** Desde la PC podés silenciar la alarma o hacer un autotest. No puede apagar las tomas.
- **Dice cuándo un dato no es real.** Este UPS informa 100 % de carga y «autotest aprobado» con la batería agotada.
- **Es un solo archivo.** Sin instalador, drivers, administrador, cuentas ni internet.

Está hecho para los **TRV NEO 850 y 650**, que por dentro son Powercom.

> El fondo es un mapa donde la altura es la tensión: cada curva de nivel son 2 V. Si la tensión sube, el terreno sube; cuanto más inestable, más rápido se mueve; en un corte queda plano.

## Un vistazo

| | |
|:---:|:---:|
| ![El UPS desarmado: la batería, el transformador y la placa, con sus relés, transistores y capacitores en el aire](docs/img/inside.webp) | ![Un corte repetido sobre el UPS desarmado: los transistores trabajando y la batería cayendo](docs/img/replay.webp) |
| **El UPS se desarma.** Tocá una pieza para verla de cerca y saber cómo funciona | **Un corte, paso a paso:** qué hace cada pieza, con lo que se leyó en ese momento |
| ![Los watts de cada media hora sobre los 510 que puede dar, con los ratos sin medir rayados](docs/img/power.webp) | ![Una consola, un monitor y un router sumados a lo que ya se usa: entra, pero justo](docs/img/plan.webp) |
| **El consumo,** en porcentaje, watts y VA, con lo que suma por día y por mes | **¿Y si enchufo esto?** Elegís equipos y dice si el UPS los aguanta y cuánto duraría un corte |
| ![Un mes hora por hora: cada cuadrado tiene el color de su tensión y los cortes van en rojo](docs/img/history.webp) | ![Dos reglas unidas por líneas: arriba lo que entra, abajo lo que sale](docs/img/curve.webp) |
| **El mapa de un mes,** hora por hora, con los cortes y a qué hora anda peor | **Cómo corrige tu UPS:** las líneas inclinadas son las veces que movió la tensión |
| ![La batería en 3D, qué se sabe de ella y su libreta con cada corte](docs/img/battery.webp) | ![La bienvenida: la tensión de ahora, la última hora y el UPS en 3D](docs/img/welcome.webp) |
| **La batería,** qué hay que creerle al UPS y una libreta con su edad y cada corte | **La bienvenida** recorre el UPS y explica de dónde sale cada dato |

Las imágenes son con datos de ejemplo.

## Cómo usarlo

Hace falta Windows 11 de 64 bits y un [UPS compatible](#en-qué-equipos-anda) conectado por USB.

1. Descargá `voltscope.exe` de la [última versión](https://github.com/wolkowyski/voltscope/releases/latest) y guardalo donde lo quieras dejar. Es un solo archivo, sin instalador ni permisos de administrador.
2. Abrilo. Se abre su ventana y queda un ícono al lado del reloj con los volts de ahora. Cerrar la ventana no lo cierra: sigue midiendo, y desde el ícono la volvés a abrir. Como no está firmado, Windows puede mostrar un aviso de SmartScreen la primera vez.
3. La primera vez, una bienvenida te lleva a lo que el UPS no puede saber: qué hay en cada toma, cuánto pagás el kWh, si arranca con Windows y el celular. Se contesta ahí mismo, y todo se puede saltar.
4. Si tu UPS no es un NEO 850, elegí cuál es en *Ajustes*, **Tu UPS**: de ahí salen los límites y los avisos.

Para comprobar que tu copia salió de este código, con [GitHub CLI](https://cli.github.com/): `gh attestation verify voltscope.exe --repo wolkowyski/voltscope`.

Conviene activar **Iniciar con Windows** en *Ajustes*: el historial solo se arma mientras VoltScope está abierto.

Para actualizarlo, cerralo desde el ícono y reemplazá el archivo por el nuevo. Tus datos están en otra carpeta y se conservan.

Si no encuentra el UPS, `voltscope diagnose` muestra durante 7 segundos lo que contesta.

## Qué muestra

| Página | Qué tiene |
|---|---|
| **Ahora** | Cuánto entra, cuánto sale, la diferencia y cuánto se usa. El UPS en 3D se gira, se abre y se desarma, con la electricidad corriendo por los cables según lo que está pasando. Debajo, el resumen de hoy, el perfil de los últimos 5 minutos a 24 horas, cuánto tiempo estuviste en cada tensión, lo último que pasó y la batería con su libreta |
| **Consumo** | Los watts y los VA sobre los que puede dar, qué porcentaje es, y cuánto queda antes del límite. Los kWh y el gasto de hoy, del mes y a fin de mes. Y una lista de equipos para saber qué más podés enchufar |
| **Historial** | Cada día, semana, mes o año: qué parte del tiempo anduvo bien, los extremos, los cortes, cuánto corrigió el UPS, cuánto se usó y a qué hora anda peor. La semana y el mes, también hora por hora en un mapa. Se imprime o se descarga para Excel |
| **Datos** | Todo lo que informa el UPS y lo que dice su manual, qué quiere decir cada cosa y cuánto se le puede creer. Qué hace el UPS con cada tensión y sus ocho señales |
| **Laboratorio** | Un UPS calculado, para mover la tensión, lo que enchufás y la edad de la batería, y cortarle la luz |
| **Ajustes** | Tomas, qué UPS tenés, tensión normal, avisos, mini ventana, precio del kWh, celular, apariencia, idioma, copia de los datos y ayuda. Se guardan solos |

### Qué anota

| Evento | Cuándo | Aviso de Windows |
|---|---|---|
| Corte de luz | Apenas el UPS dice que no hay red. Se guarda en el acto y mientras dura, por si la PC se apaga | Enseguida |
| Tensión baja o alta | Fuera de lo normal: 202 a 238 V, o lo que elijas. Termina cuando vuelve por 2 minutos | A los 30 segundos |
| El UPS sube o baja la tensión | La salida se aleja de la entrada. Anota cuánto | A los 10 segundos |
| Cerca del límite | El consumo pasa del 90 % de los watts que el UPS puede dar | A los 10 segundos |
| Pico o caída breve | El UPS informa un sobresalto entre dos lecturas | No |
| Tomas apagadas | Hay luz, pero el UPS cortó su salida | Enseguida |
| La PC se apagó de golpe | Al volver, si nadie cerró el programa y el UPS no había avisado de un corte | No |
| Sin datos | 10 segundos sin una respuesta. No se confunde con un corte | A los 2 minutos |

En *Ajustes* se elige de cuáles enterarse.

### Pieza por pieza

Con el UPS por dentro o desarmado, tocá una pieza para verla sola, de cerca y abierta. Al costado hay algo para probar, y lo que hacés pasa también en la pieza: la chapa del relé baja, la corriente recorre las vueltas del transformador. Después, la física con tus números, cómo se dibuja en un plano, qué hizo en tu UPS y cómo se nota si falla.

![El transformador abierto: el núcleo de hierro con sus dos alambres y la corriente en uno de ellos. Al lado, un control para mover la tensión y ver cuándo corrige](docs/img/part.webp)

### El laboratorio

Un UPS que calcula la página, para probar sin riesgo: nada le llega al tuyo. Movés la tensión que entra, los watts enchufados o la edad de la batería, y el UPS en 3D, los números y la electricidad responden como lo haría el de verdad. Cada control muestra su cuenta: el escalón del transformador, los amperes, y cuánto se queda la resistencia interna de la batería.

![Un corte con 420 W en el laboratorio: la batería trabajando, y al costado los tres controles con su cuenta y su gráfico](docs/img/lab.webp)

Cortale la luz con una batería de 5 años y se hunde en segundos, aunque con luz marcaba lo mismo que una nueva. Cómo envejece cada batería es un ejemplo; lo que dura una nueva sale de la tabla de su fabricante.

### La mini ventana

![194 V que salen como 222, 230 W, 44 %](docs/img/mini.webp)

Los volts y los watts por encima de todo, para tenerlos a la vista mientras jugás. Se activa en *Ajustes*, **En Windows**, o desde el ícono. Se arrastra desde cualquier parte y con doble clic abre VoltScope. No usa la placa de video: se dibuja solo cuando un número cambia. Los juegos en pantalla completa exclusiva la tapan; en ventana sin bordes se ve.

### La caja negra

Cada lectura del UPS queda guardada, una cada uno o dos segundos. Tocá cualquier cosa que haya pasado para ver los 2 minutos de antes y los 2 de después: lo que entró, lo que salió, el consumo y la batería, con lo que cambió contado paso a paso. Se puede reproducir.

![Un corte de cerca: la tensión baja en escalones, el UPS la sube por unos segundos y al final se corta la luz](docs/img/closeup.webp)

Un corte también se puede **ver paso a paso** sobre el UPS desarmado: se va la luz, los relés sueltan la red, los transistores arman los 220 V y la batería cae como cayó. Si todavía no tuviste ninguno, vienen dos: uno grabado con una batería agotada y un ejemplo con una sana.

Los últimos 7 días quedan enteros. Después, solo lo que rodea a los cortes, los picos, las tomas apagadas y los apagones de la PC.

## Cuánto creerle a cada dato

Cada dato lleva su marca, y al tocarlo cuenta por qué. Lo que se midió y cómo está en la [investigación](docs/RESEARCH.md).

| Marca | Qué quiere decir | Datos |
|---|---|---|
| **Firme** | Se comprobó con mediciones en este UPS | Tensión de entrada y de salida, corrección, tensión de batería, estado, alarma |
| **Orientativo** | Es un indicio, no una medida | Watts, VA y su porcentaje, frecuencia, último pico |
| **De su manual** | Lo promete el fabricante | Potencia máxima, factor de potencia |
| **No es real** | El UPS lo informa, pero no se corresponde con lo que pasa | Porcentaje de carga, carga de la batería, autonomía, autotest, temperatura, fecha |

**Los watts son una estimación.** El UPS solo informa un porcentaje, y encima se queda corto: con 10 %, el procesador y la placa de video solos ya usaban más que el 10 % de 510 W. VoltScope lo corrige, y la cuenta puede errar un 20 % para cada lado. Se afina en *Ajustes* con un medidor de enchufe, o con lo que dice [WattScope](https://github.com/wolkowyski/wattscope) si está abierto en la misma PC.

## Lo que le podés pedir al UPS

Tocando el botón del frente, en el dibujo:

- **Silenciar o activar la alarma.**
- **Hacer un autotest:** unos segundos a batería. Hay que mantener apretado, y queda apagado si en el último corte la batería no aguantó, porque te apagaría la PC.

Solo se puede desde la PC. VoltScope abre el UPS para escribir en ese instante y nada más. No hay ninguna orden para apagar las tomas: de ellas cuelga la PC. En esa misma ventana podés apretar un botón de mentira para ver qué hace el de verdad según cuánto lo mantengas.

## Desde el celular

Es la misma página, solo para mirar. Viene apagado: se activa en *Ajustes*, **Celular**, y se entra escaneando un código.

![La página en una pantalla angosta: ahora, el consumo, el historial y los relés de cerca](docs/img/phone.webp)

- **En casa,** con el celular en el mismo wifi. Los datos viajan sin cifrar, así que usalo en una red de confianza. La primera vez, Windows pide permiso para dejarlo pasar por el firewall: vale solo para este programa y tu red.
- **Afuera,** con [Tailscale](https://tailscale.com/download) en los dos equipos. Va cifrado y no hay que abrir puertos.

## Qué no hace

- **No apaga las tomas** ni programa horarios.
- **No apaga la PC.** Eso lo hace Windows cuando el UPS informa batería crítica. Con la batería agotada puede no llegar a tiempo.
- **No mide la autonomía.** La que informa el UPS es falsa. VoltScope calcula cuánto daría una batería nueva con tu consumo; la tuya se conoce en cada corte.
- **No reemplaza a un tester.** Mide lo que ve el UPS, en pasos de 2 V.

## Privacidad

- No hay cuentas, telemetría ni internet. Los datos se ven solo desde la misma PC, salvo que actives el celular.
- Todo se guarda en `%LOCALAPPDATA%\voltscope`, en archivos de texto: `config.txt`, `history.csv`, `events.csv`, `curve.csv` y la carpeta `detail`, con la caja negra. Son unos 6 MB por año, más unos 12 MB de los últimos 7 días. En `webview`, Windows guarda lo que necesita la ventana.
- Para llevarlo a otra PC, en *Ajustes*, **Tus datos**, guardás una copia en un solo archivo y la traés allá. Se suma a lo que haya sin repetir nada. No lleva la clave del celular.
- Para borrar todo: desactivá *Iniciar con Windows*, cerralo desde el ícono y eliminá esa carpeta y el ejecutable. Si dejaste entrar al celular, borrá también la regla `voltscope` del firewall.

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
| `docs/` | [Arquitectura](docs/ARCHITECTURE.md): cómo está hecho y por qué. [Investigación](docs/RESEARCH.md): qué se midió y cómo |

## Licencia

[MIT](LICENSE). VoltScope no tiene relación con TRV ni con Powercom.
