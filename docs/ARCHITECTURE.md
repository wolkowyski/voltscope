# Arquitectura

Cómo está hecho VoltScope y por qué. Las mediciones que lo respaldan están en [RESEARCH.md](RESEARCH.md).

## Objetivo

Que se pueda responder, con la PC prendida:

- ¿Qué tensión me llega ahora, cuál reciben mis equipos, y está bien?
- ¿Cuándo hubo una suba, una baja o un corte, cuánto duró y hasta dónde llegó?
- ¿El UPS está conectado y contesta?
- En el último corte, ¿cuánto aguantó la batería?

## Principios

| Principio | Qué implica |
|---|---|
| No hace daño | Abre el UPS con permiso de lectura. Para una orden que el usuario pide o programa lo abre para escribir, la manda y lo cierra. Solo hay dos: la alarma y el autotest |
| Nada inventado | Un dato que el UPS informa mal se muestra tachado, con el porqué. Un rato sin datos es un hueco, nunca 0 V |
| Aguanta un corte | El principio de un corte llega al disco en el acto. Una línea a medio escribir no arruina la siguiente, y los ajustes se reemplazan enteros o no se tocan |
| Liviano | Un ejecutable y una sola dependencia, `windows-sys`. La página frena las animaciones cuando no se la mira |
| Local | Sin internet, cuentas ni telemetría. Escucha solo en `127.0.0.1` hasta que el usuario active el celular |

Es un programa aparte de [WattScope](https://github.com/wolkowyski/wattscope), aunque comparten receta. Los módulos comunes se copiaron, quitando lo que acá no se usa: una biblioteca compartida obligaría a cambiar los dos a la vez.

## Vista general

```
                 ┌──────────────── voltscope.exe ────────────────┐
UPS ──USB/HID──► │ ups ─► answer ─► collector ─► events ─► history │ ──► disco
                 │                      │                          │
                 │                      ├─► notices ─► tray, badge │ ──► ícono y avisos
                 │                      └─► http ─► window         │ ──► página, en la PC o el celular
                 └─────────────────────────────────────────────────┘
```

| Módulo | Qué hace |
|---|---|
| `main` | Arranque, puerto, una sola instancia y `voltscope diagnose` |
| `ups` | Encontrar el UPS, abrirlo y traer cada respuesta |
| `answer` | Entender la respuesta y descartar las dañadas |
| `collector` | Preguntarle todo el tiempo, juntar todo y avisarle a la página |
| `events` | Decidir qué es una suba, una baja, un corte o un hueco sin datos. No toca Windows |
| `history` | El historial y los eventos, en disco |
| `recorder` | La caja negra: cada lectura de los últimos días |
| `curve` | Cuántas veces salió cada tensión para cada una que entró |
| `notices` | Cuándo avisar, y qué decir |
| `config` | Lo que eligió el usuario |
| `dates` | Las garantías y el cambio de batería: qué hay que avisar hoy |
| `lang` | En qué idioma hablan los avisos, el menú y los errores |
| `http` | La página y sus datos: la puerta de esta PC y la del celular |
| `firewall` | Si Windows deja entrar al celular, y pedir el permiso |
| `tray`, `badge` | El ícono, su menú, y los volts dibujados en él |
| `window` | La ventana propia, donde se ve la página |
| `mini` | La mini ventana, siempre por encima de lo demás |
| `backup` | Cómo se escribe una copia de los datos en un solo archivo |
| `win`, `json` | Ayudas chicas |

## Lectura

- Cada respuesta del UPS queda legible unos 0,4 s. Consultando cada 0,5 s se perdió una de cada tres.
- Por eso se mira **un solo reporte cinco veces por segundo**, el que dice si la respuesta está completa, y recién ahí se lee el resto. Son unas 10 consultas por segundo.
- Una respuesta vale si está completa, tiene el formato exacto y no cambió mientras se leía. Todo lo demás se descarta.
- Busca primero la unidad conocida (`0D9F:0004`). Si hay otra de Powercom la prueba igual, y la página dice cuál es si no contesta algo que se entienda.
- No se usan los campos HID para decidir: dieron 165 % de carga y sobrecarga sin que fuera cierto, y «con red» cuando no había.
- **Si la PC durmió, no es que el UPS estuvo callado.** Se sabe comparando el reloj con el tiempo que la PC estuvo despierta. Un USB que tarda en contestar no se confunde con una siesta.

## Qué cuenta como evento

| Evento | Empieza | Termina |
|---|---|---|
| Corte | Una respuesta con el bit «sin red» o menos de 50 V de entrada | Dos respuestas seguidas con red |
| Tensión baja o alta | Dos respuestas seguidas fuera de los límites | Cuando pasa 2 minutos adentro, con 2 V de margen. Se anota que terminó al empezar esos 2 minutos |
| El UPS sube o baja la tensión | Dos respuestas seguidas con la salida a 10 V o más de la entrada, o a 2 V o más si además prende la señal de corrección. Sin contar los cortes | Dos seguidas sin eso |
| Pico o caída breve | El valor de «falla» difiere 10 V o más de la entrada y está fuera de los límites | Es un instante. Mientras lo repita, es el mismo |
| Cerca del límite | Dos respuestas seguidas con 90 % o más de los watts que puede dar, estimado | Cuando pasa 2 minutos con menos de 85 % |
| Tomas apagadas | Dos respuestas seguidas sin salida, con red y sin un corte en curso | Dos seguidas con salida |
| La PC se apagó de golpe | Al arrancar, si el programa no se había cerrado, la PC se prendió después de la última lectura y en esa había luz | Es un instante |
| Sin datos | 10 s sin una respuesta válida | La primera respuesta válida |

- **202 a 238 V** es 220 V ± 8 %. Es donde el ENRE empieza a penalizar a Edenor y Edesur ([Resolución 538/2025, anexo 1](https://servicios.infoleg.gob.ar/infolegInternet/anexos/415000-419999/415729/res538-1.pdf)), sobre promedios de 15 minutos. En otras provincias puede ser distinto, así que se puede cambiar.
- **Los 2 minutos** son para que una tensión que va y viene cerca del límite sea un evento y no veinte. Los que guardaron las versiones anteriores se juntan al leerlos; el archivo no se toca.
- Un corte sigue abierto aunque el UPS deje de contestar o se cierre el programa. Si la PC se apaga, al volver figura a los cuántos segundos fue.
- El pico breve todavía no se vio en un caso real: se muestra aclarando que lo informa el UPS.

**Avisos.** Un corte o las tomas apagadas avisan enseguida; una corrección o mucha carga, a los 10 s; la tensión fuera de los límites, a los 30 s; el UPS sin contestar, a los 2 minutos. Cada evento avisa una sola vez, y como mucho uno de cada tipo cada 10 minutos. El usuario elige de cuáles enterarse.

## Qué se guarda

En `%LOCALAPPDATA%\voltscope`, o en la carpeta que diga `VOLTSCOPE_DATA`:

| Archivo | Cada línea |
|---|---|
| `history.csv` | Cinco minutos: comienzo, segundos medidos, y la mínima, el promedio y la máxima de la entrada, de la salida, de la carga, de la frecuencia y de la batería. Las de versiones anteriores tienen menos columnas y siguen valiendo; si falta una en el medio, queda vacía |
| `events.csv` | Un evento: tipo, comienzo, fin, peor tensión o cuánto corrigió, cuánto aguantaron las tomas y la curva de la batería |
| `curve.csv` | Una tensión de entrada, una de salida y cuántas veces se vieron juntas |
| `detail\<día>.csv` | Una lectura: milisegundos desde que empezó el día (UTC), entrada, salida, carga, tensión de la batería si vino y frecuencia, que no está en las anteriores a la 1.1. La última línea es `closed` si el programa se cerró bien |
| `config.txt` | Un ajuste: `nombre=valor` |

Al historial y a los eventos solo se les agregan líneas; los otros dos se reemplazan enteros. De un evento con varias líneas vale la última.

**La luz se puede ir en cualquier momento**, y con ella la PC. Por eso cada línea espera a estar en el disco. Los cinco minutos en curso solo están en memoria, así que se escriben apenas empieza un corte: son los que muestran qué pasó antes. Mientras dura, el corte se vuelve a escribir con cada lectura al principio y cada vez más espaciado después, así se conoce la batería con un error de un 5 % y el archivo no crece de más.

**La caja negra se escribe todo el tiempo, no cuando pasa algo.** El 23-12 la PC se apagó dos veces: una con el corte apenas anotado y otra sin que llegara a leerse nada raro. Si las lecturas estuvieran solo en memoria, se perderían justo ahí. Cada una va al disco en el acto si algo está pasando o si la tensión saltó 6 V; si no, cada 5 segundos.

- Un día entero son 1,5 MB. A los 7 días se deja solo lo que rodea a los cortes, los picos, las tomas apagadas y los apagones: 2 minutos para cada lado.
- Al arrancar, si la última línea no es `closed`, con esas lecturas se completan los cinco minutos que faltaban en el historial. Si además la PC se prendió después, se anota que se apagó de golpe.

## La ventana

La página se ve en una ventana del propio programa, con WebView2: el motor de Edge que Windows 11 trae para las aplicaciones. No hay pestañas ni dirección, y la barra de arriba toma el color de la página. Al cerrarla se liberan sus procesos, unos 500 MB contando lo que comparten, y la medición sigue.

- **Sin dependencias nuevas.** WebView2 se usa por sus interfaces COM, y `window.rs` tiene escritas solo las que hacen falta. No cambian nunca: un programa compilado hace años tiene que seguir andando.
- **Sin el cargador de Microsoft.** Es una biblioteca aparte que busca WebView2 y llama a una función suya. Acá se hace lo mismo, igual que en [webview](https://github.com/webview/webview) y [OpenWebView2Loader](https://github.com/jchv/OpenWebView2Loader). Esa función no está documentada: si algún día faltara, la página se abre en el navegador, como antes.
- **Solo muestra lo suyo.** Un enlace hacia afuera se abre en el navegador. No tiene las herramientas de desarrollador ni acceso a nada del programa: habla con él por la misma puerta que un navegador.
- **Una sola.** Si se abre el programa otra vez, le avisa al que ya está midiendo y termina.

**La mini ventana no usa WebView2.** Está para cuando hay un juego corriendo, así que no puede costar nada: es una ventana de Windows que se dibuja en memoria, con el mismo papel que el ícono, y solo cuando cambia lo que dice. Nunca toma el teclado. Una vez por segundo se vuelve a poner encima, porque un juego que ocupa toda la pantalla se pone sobre las que ya estaban.

## Una copia de los datos

Un solo archivo de texto: una línea que dice qué es, y después cada archivo detrás de una línea con su nombre. Se puede abrir y leer.

- **Traer una copia suma, no reemplaza.** De cada cosa entra solo lo que esta PC no tiene: los cinco minutos por su comienzo, los eventos por su tipo y su comienzo, las lecturas por su momento. Traerla dos veces no cambia nada. Los ajustes sí pasan a ser los de la copia.
- **No lleva la clave del celular:** es de esta PC, y el archivo puede terminar en cualquier lado.
- **Ningún nombre de adentro decide dónde se escribe.** Solo valen los archivos conocidos, y los de la caja negra solo si su nombre es un día. Cada línea se entiende antes de guardarse.

## La página

**Un mapa donde la altura es la tensión.** El fondo tiene una curva de nivel cada 2 V, el paso con el que mide el UPS. Los colores son los de un mapa: agua para lo bajo, tierra para lo normal, roca para lo alto. El rojo es solo para los cortes, el amarillo solo para la batería, y lo que hace el UPS por su cuenta va en tinta.

El relieve fluye solo, y más rápido cuanto más se mueve la tensión. Todo lo que se mueve se frena cuando nadie usa la página, aunque se la vea en otro monitor, y cada uno elige cuánto. Los scripts lo saben por `looking()`; los estilos, por `--runs`.

**Los watts son una estimación y se nota.** El porcentaje que se muestra es el de los watts sobre los que puede dar, no el que informa el UPS, que se queda corto. Se guarda el porcentaje que informa el UPS, no los watts: si la cuenta mejora o alguien la afina con un medidor, también se corrige lo que ya pasó. De dónde sale está en la [investigación](RESEARCH.md#el-porcentaje-de-carga-y-los-watts). La página los muestra como un rango y los redondea a decenas.

**Cuánto puede dar viaja en la página.** El UPS no lo dice, así que lo elige el usuario y llega escrito en el `<html>`, igual que el idioma: los textos y las escalas se arman una sola vez con eso. Al cambiarlo, las páginas abiertas se cargan de nuevo.

**Dos períodos se comparan por lo que se midió de cada uno.** Los tiempos van como parte del tiempo medido, no en horas, porque la PC no está prendida lo mismo todos los días. Si el período que se mira no terminó, el otro se corta en el mismo punto. Los cortes se cuentan enteros, y si se midió mucho más de uno que del otro, la página lo dice.

**Las fechas se avisan una sola vez.** `dates` mira cada hora si falta un mes para que termine una garantía o si ya hay que cambiar la batería. Lo que avisó queda anotado en `config.txt`, en `reminded`: cambiar la fecha es otra fecha, y se avisa de nuevo.

**Un corte repetido y el laboratorio son la misma página en otro momento.** `S.live` es siempre lo último que dijo el programa, y `S.now` lo que se muestra. Mientras se repite un corte, `S.now` sale de la caja negra; en el laboratorio, de los tres controles. El dibujo, los números y el fondo se comportan como si fuera ahora sin saberlo. `pretend.js` dice qué tiene que traer cada uno. Si se corta la luz de verdad, se cierran, y mientras tanto no se le puede dar ninguna orden al UPS.

**La batería del laboratorio** es una fuente con una resistencia adentro: `V = E − I · r`, y como lo que se pide son watts, sale de una ecuación de segundo grado. Cuando no tiene solución, no hay corriente que dé esos watts y la tensión se hunde. Nueva resiste 23 mΩ, como dice la [ficha de la CSB GP1272](https://csb-battery.com/wp-content/uploads/2026/03/CSB-Datasheet-GP1272-01312026.pdf), y dura lo que dice su tabla. A los 3 años del manual conserva un 80 %, que es donde se la da por gastada. Desde ahí es un ejemplo, elegido para que termine como la que se midió: se hunde con un monitor.

**Dos idiomas, uno al lado del otro.** Cada texto se escribe en español y en inglés en el mismo lugar: `L("Hoy", "Today")` en los scripts, `data-en` en la página y `say!` en el programa. Una prueba busca español en la página en inglés. El idioma se guarda en la PC; un celular puede elegir el suyo.

**Lo que se mueve dice algo.** Las páginas entran desde el lado donde están en el menú, las tensiones vuelan a la barra porque son las mismas, y los números giran porque son medidas. Usa las transiciones del navegador; si no las tiene, o si se eligió «Quieto», el cambio es directo.

No usa librerías ni se compila. Los scripts viajan juntos en un solo archivo, dentro del ejecutable.

| Archivo | Qué hace |
|---|---|
| `index.html`, `boot.js` | Estructura, idioma y tema |
| `style/` | El aspecto, un archivo por parte. También viajan juntos, en el orden que dice `http.rs` |
| **`base/`** | **Lo que usan todas las páginas** |
| `base.js` | Lo que usan los demás, y en qué estado está todo |
| `live.js` | Las páginas y la conexión con el programa |
| `motion.js` | Cómo se pasa de un estado a otro: páginas, números, botones y gráficos |
| `sums.js` | De la carga a los watts, y cuánto suma un rato: extremos, promedio, energía, tiempo dentro de lo normal y eventos |
| `ground.js`, `chart.js`, `series.js` | El relieve del fondo, el perfil de tensión, y los de consumo, batería y frecuencia |
| **`ups3d/`** | **El dibujo en 3D** |
| `solid.js` | Las formas: cajas, tornos, cables, alambre enrollado |
| `ups.js`, `inside.js` | La caja con sus cables, y lo que tiene adentro |
| `engine.js` | WebGL: la luz, las sombras y qué se toca |
| `scene.js`, `still.js` | Cómo se maneja el dibujo grande, y los más chicos |
| **`now/`** | **La página de Ahora** |
| `now.js`, `battery.js`, `orders.js` | Qué está pasando, la batería con su registro, y lo que se le puede pedir al UPS |
| `diagram.js` | El esquema eléctrico en vivo. También es lo que se ve donde no hay WebGL 2 |
| `parts.js`, `trials.js`, `part.js` | Cada pieza: qué se dice de ella, qué se puede probar, y cómo se muestra |
| `pretend.js`, `replay.js`, `lab.js` | La página en otro momento: un corte repetido en 3D, y el laboratorio |
| `hello.js` | La bienvenida |
| **`pages/`** | **Las demás:** consumo (`power.js`, `plan.js`), historial (`history.js`, `week.js`, `closeup.js`, `table.js`, `compare.js`), datos (`facts.js`, `curve.js`) y ajustes (`settings.js`, `papers.js`, `phone.js`) |
| `pair.html`, `pair.js` | Lo que ve un celular hasta que muestra su clave |

El UPS está hecho a partir de las fotos y medidas del fabricante. Se ilumina como en un estudio: refleja lámparas que no se ven, y la sombra de los rincones sale de dividir lo que se ve en celdas, 72 de punta a punta, que solo se calculan cuando cambia. Para el UPS entero son de 5 mm; para un chip, de menos de medio. Las sombras y las lámparas se achican igual, así una pieza de 2 cm se ilumina como el UPS. Por dentro, el tipo y el tamaño de las partes son reales, pero no su lugar exacto, y la página lo dice.

Para desarmarlo, cada pieza dice con qué parte va, y cada parte, cuánto se aleja y en qué momento. Los cables se estiran: una punta sigue a una parte y la otra a otra. Mientras se mueve, las sombras se calculan en cada cuadro y la de los rincones solo de a ratos, porque tarda más.

**Una pieza sola.** La dirección dice cuál es: `#/ahora/relays`. La cámara se acerca y lo demás se desvanece como una sola imagen: primero se dibuja qué tan cerca está cada punto, sin color, y después solo lo que quedó adelante, con su transparencia. Así no hay que ordenar los triángulos de atrás para adelante, ni se ve una pieza a través de sí misma. Al pasar de una pieza a otra, la primera se va antes de que llegue la segunda. Lo que una pieza tiene adentro está siempre en el modelo, y se dibuja solo cuando su tapa se vuelve transparente. Cómo se hace cada una es real en su tipo, no una foto de la de este UPS, y la página lo dice.

**Lo que se prueba al costado pasa en la pieza.** Cada prueba le dice al dibujo cuánto se movió algo (`act.slides`) y por dónde corre la electricidad (`act.bits`). La chapa del relé, el disco de la alarma y las placas de la batería son sólidos aparte que se deslizan.

**Tan nítido como dé la placa de video.** Se dibuja hasta al doble de lo que muestra la pantalla. Se le toma el tiempo a cada cuadro, y si tarda más de 7 ms los siguientes tienen menos puntos.

**Los dibujos chicos**, el de la batería y el de la ficha, empiezan cuando se los ve y se sueltan al cambiar de página: cada uno ocupa un lugar en la placa de video.

**En la bienvenida, la cámara es el scroll.** Entre dos paradas está en el punto del camino que marca la página, y se dibuja con cada cuadro de la pantalla mientras se mueve. Antes saltaba de parada en parada, despacio y a 30 cuadros, y se sentía trabada.

**Una página no se ve hasta que tiene algo para mostrar.** Primero se piden sus datos y después se cambia: vacía, se la veía comprimida por un instante.

La página se entera de cada cambio por una conexión que queda abierta (`/live`). Si pasan 25 segundos sin novedades, dice que VoltScope no contesta y deja de mostrar el último valor como si fuera de ahora.

## Las dos puertas

| | Esta PC | Celular |
|---|---|---|
| Dónde escucha | `127.0.0.1`, puertos 8887 a 8896 | Toda la red, puertos 8897 a 8906, solo si el usuario lo activa |
| Quién entra | Páginas propias: revisa `Host` y `Origin` para que otro sitio abierto en el navegador no pueda | Direcciones de la red de la casa o de Tailscale, con la clave |
| Qué puede | Todo, también darle órdenes al UPS | Mirar. No cambia ajustes, no da órdenes ni recibe la clave |

La clave tiene 80 bits y va en el código QR después del `#`, la parte de la dirección que el navegador no manda. Después queda en una cookie que ningún script puede leer. Cambiarla o desactivar el acceso corta en el momento a quien esté mirando.

**Las órdenes.** `POST /order` acepta `alarm-on`, `alarm-off` y `test`; nada más. La alarma se lee antes de mandarla, porque cualquier valor la alterna; si el UPS contesta algo que no es ninguno de sus dos estados, no se manda nada. Después se espera hasta 4 segundos a que confirme el cambio: una segunda orden antes de eso la dejaría como estaba. La versión de desarrollo hace como que las manda y no toca el UPS. La página no ofrece el autotest si en el último corte la batería no aguantó.

**El horario de silencio.** Un hilo mira cada 5 segundos si la alarma está como corresponde a la hora. Solo actúa si lo ve dos veces seguidas, con una lectura nueva entre medio, porque al pasar a batería el UPS informa mal también este dato. Antes de silenciarla lo anota en `config.txt`, en `hushed`: si la PC se apaga en el medio, el próximo inicio sabe que tiene que activarla. Si la silenció el usuario, el horario no la activa. Si el usuario la activa dentro del horario, queda así hasta que termina.

El permiso del firewall lo pide Windows, una sola vez: vale para este programa, ese puerto y las redes privadas. Solo ese paso corre como administrador, y llama a `netsh` por su ruta completa: por el nombre solo, probaría primero con uno que esté al lado del `.exe`, por ejemplo en Descargas.

## Lo que sigue

| Qué | Necesita |
|---|---|
| Un día entero sin desconexiones | El cable USB nuevo. Si sigue igual, el problema es la placa USB del UPS |
| Apagar la PC antes que Windows, y comparar la autonomía real con la calculada | La batería nueva |
| Probar la alarma y el autotest desde VoltScope. Después, ver si suman el ahorro de energía y los horarios | La PC en la pared. Cómo las manda UPSMON está en la [investigación](RESEARCH.md#cómo-las-manda-upsmon-pro) |

## Riesgos conocidos

- **El USB.** Con el cable actual se cae cada uno o dos minutos por momentos. El programa lo tolera, pero quedan huecos.
- **Un pico muy corto** depende de que el UPS lo guarde, como dice su protocolo. Falta comprobarlo.
- **Mide lo que ve el UPS**, en pasos de 2 V.
