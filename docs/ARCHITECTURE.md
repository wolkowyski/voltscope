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
| No puede hacer daño | Abre el UPS con permiso de lectura solamente. No hay ninguna orden en el código |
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
                 │                      └─► http                   │ ──► página, en la PC o el celular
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
| `lang` | En qué idioma hablan los avisos, el menú y los errores |
| `http` | La página y sus datos: la puerta de esta PC y la del celular |
| `firewall` | Si Windows deja entrar al celular, y pedir el permiso |
| `tray`, `badge` | El ícono, su menú, y los volts dibujados en él |
| `browser`, `win`, `json` | Abrir la página y ayudas chicas |

## Lectura

- Cada respuesta del UPS queda legible unos 0,4 s. Consultando cada 0,5 s se perdió una de cada tres.
- Por eso se mira **un solo reporte cinco veces por segundo**, el que dice si la respuesta está completa, y recién ahí se lee el resto. Son unas 10 consultas por segundo.
- Una respuesta vale si está completa, tiene el formato exacto y no cambió mientras se leía. Todo lo demás se descarta.
- No se usan los campos HID para decidir: dieron 165 % de carga y sobrecarga sin que fuera cierto, y «con red» cuando no había.
- **Si la PC durmió, no es que el UPS estuvo callado.** Se sabe comparando el reloj con el tiempo que la PC estuvo despierta. Un USB que tarda en contestar no se confunde con una siesta.

## Qué cuenta como evento

| Evento | Empieza | Termina |
|---|---|---|
| Corte | Una respuesta con el bit «sin red» o menos de 50 V de entrada | Dos respuestas seguidas con red |
| Tensión baja o alta | Dos respuestas seguidas fuera de los límites | Cuando pasa 2 minutos adentro, con 2 V de margen. Se anota que terminó al empezar esos 2 minutos |
| El UPS sube o baja la tensión | Dos respuestas seguidas con la salida a 10 V o más de la entrada, o a 2 V o más si además prende la señal de corrección. Sin contar los cortes | Dos seguidas sin eso |
| Pico o caída breve | El valor de «falla» difiere 10 V o más de la entrada y está fuera de los límites | Es un instante. Mientras lo repita, es el mismo |
| Cerca del límite | Dos respuestas seguidas con 90 % o más de los 510 W, estimado | Cuando pasa 2 minutos con menos de 85 % |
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
| `history.csv` | Cinco minutos: comienzo, segundos medidos, y la mínima, el promedio y la máxima de la entrada, de la salida y de la carga. Las líneas de la 0.1 no tienen la salida ni las de la 0.2 la carga, y siguen valiendo |
| `events.csv` | Un evento: tipo, comienzo, fin, peor tensión o cuánto corrigió, cuánto aguantaron las tomas y la curva de la batería |
| `curve.csv` | Una tensión de entrada, una de salida y cuántas veces se vieron juntas |
| `detail\<día>.csv` | Una lectura: milisegundos desde que empezó el día (UTC), entrada, salida, carga y tensión de la batería si vino. La última línea es `closed` si el programa se cerró bien |
| `config.txt` | Un ajuste: `nombre=valor` |

Al historial y a los eventos solo se les agregan líneas; los otros dos se reemplazan enteros. De un evento con varias líneas vale la última.

**La luz se puede ir en cualquier momento**, y con ella la PC. Por eso cada línea espera a estar en el disco. Los cinco minutos en curso solo están en memoria, así que se escriben apenas empieza un corte: son los que muestran qué pasó antes. Mientras dura, el corte se vuelve a escribir con cada lectura al principio y cada vez más espaciado después, así se conoce la batería con un error de un 5 % y el archivo no crece de más.

**La caja negra se escribe todo el tiempo, no cuando pasa algo.** El 23-12 la PC se apagó dos veces: una con el corte apenas anotado y otra sin que llegara a leerse nada raro. Si las lecturas estuvieran solo en memoria, se perderían justo ahí. Cada una va al disco en el acto si algo está pasando o si la tensión saltó 6 V; si no, cada 5 segundos.

- Un día entero son 1,5 MB. A los 7 días se deja solo lo que rodea a los cortes, los picos, las tomas apagadas y los apagones: 2 minutos para cada lado.
- Al arrancar, si la última línea no es `closed`, con esas lecturas se completan los cinco minutos que faltaban en el historial. Si además la PC se prendió después, se anota que se apagó de golpe.

## La página

**Un mapa donde la altura es la tensión.** El fondo tiene una curva de nivel cada 2 V, el paso con el que mide el UPS. Los colores son los de un mapa: agua para lo bajo, tierra para lo normal, roca para lo alto. El rojo es solo para los cortes, el amarillo solo para la batería, y lo que hace el UPS por su cuenta va en tinta.

El relieve fluye solo, y más rápido cuanto más se mueve la tensión. Todo lo que se mueve se frena cuando la página no está a la vista, y cada uno elige cuánto.

**Los watts son una estimación y se nota.** El porcentaje que se muestra es el de los watts sobre los 510 que puede dar, no el que informa el UPS, que se queda corto. Se guarda el porcentaje que informa el UPS, no los watts: si la cuenta mejora o alguien la afina con un medidor, también se corrige lo que ya pasó. De dónde sale está en la [investigación](RESEARCH.md#el-porcentaje-de-carga-y-los-watts). La página los muestra como un rango y los redondea a decenas.

**Dos idiomas, uno al lado del otro.** Cada texto se escribe en español y en inglés en el mismo lugar: `L("Hoy", "Today")` en los scripts, `data-en` en la página y `say!` en el programa. Una prueba busca español en la página en inglés. El idioma se guarda en la PC; un celular puede elegir el suyo.

**Lo que se mueve dice algo.** Las páginas entran desde el lado donde están en el menú, las tensiones vuelan a la barra porque son las mismas, y los números giran porque son medidas. Usa las transiciones del navegador; si no las tiene, o si se eligió «Quieto», el cambio es directo.

No usa librerías ni se compila. Los scripts viajan juntos en un solo archivo, dentro del ejecutable.

| Archivo | Qué hace |
|---|---|
| `index.html`, `style.css`, `boot.js` | Estructura, aspecto y tema |
| `base.js` | Lo que usan los demás, y en qué estado está todo |
| `live.js` | Las páginas y la conexión con el programa |
| `motion.js` | Cómo se pasa de un estado a otro: páginas, números, botones y gráficos |
| `sums.js` | De la carga a los watts, y cuánto suma un rato: extremos, promedio, energía, tiempo dentro de lo normal y eventos |
| `now.js`, `power.js`, `history.js`, `facts.js`, `settings.js`, `phone.js` | Cada parte de la página |
| `chart.js`, `curve.js` | Los perfiles y la curva del UPS |
| `closeup.js` | Un momento de cerca, lectura por lectura |
| `hello.js` | La bienvenida, con su propio dibujo del UPS mientras se la ve |
| `ground.js` | El relieve del fondo |
| `parts.js` | Cada pieza por su cuenta: qué es, qué hizo, y algo para probar |
| `solid.js`, `ups.js`, `engine.js`, `scene.js` | El dibujo en 3D: las formas, el UPS, WebGL y cómo se maneja |
| `pair.html`, `pair.js` | Lo que ve un celular hasta que muestra su clave |

El UPS está hecho a partir de las fotos y medidas del fabricante. Se ilumina como en un estudio: refleja lámparas que no se ven, y la sombra de los rincones sale de dividir el modelo en celdas de 5 mm, que solo se calculan cuando cambia. Por dentro, el tipo y el tamaño de las partes son reales, pero no su lugar exacto, y la página lo dice.

Para desarmarlo, cada pieza dice con qué parte va, y cada parte, cuánto se aleja y en qué momento. Los cables se estiran: una punta sigue a una parte y la otra a otra. Mientras se mueve, las sombras se calculan en cada cuadro y la de los rincones solo de a ratos, porque tarda más.

**Una pieza sola.** La dirección dice cuál es: `#/ahora/relays`. La cámara se acerca, y lo demás se deshace grano a grano: así no hay que ordenar lo transparente de atrás para adelante. Lo que una pieza tiene adentro está siempre en el modelo, y se dibuja solo cuando su tapa se vuelve transparente. Cómo se hace cada una es real en su tipo, no una foto de la de este UPS, y la página lo dice.

**Una página no se ve hasta que tiene algo para mostrar.** Primero se piden sus datos y después se cambia: vacía, se la veía comprimida por un instante.

La página se entera de cada cambio por una conexión que queda abierta (`/live`). Si pasan 25 segundos sin novedades, dice que VoltScope no contesta y deja de mostrar el último valor como si fuera de ahora.

## Las dos puertas

| | Esta PC | Celular |
|---|---|---|
| Dónde escucha | `127.0.0.1`, puertos 8887 a 8896 | Toda la red, puertos 8897 a 8906, solo si el usuario lo activa |
| Quién entra | Páginas propias: revisa `Host` y `Origin` para que otro sitio abierto en el navegador no pueda | Direcciones de la red de la casa o de Tailscale, con la clave |
| Qué puede | Todo | Mirar. No cambia ajustes ni recibe la clave |

La clave tiene 80 bits y va en el código QR después del `#`, la parte de la dirección que el navegador no manda. Después queda en una cookie que ningún script puede leer. Cambiarla o desactivar el acceso corta en el momento a quien esté mirando.

El permiso del firewall lo pide Windows, una sola vez: vale para este programa, ese puerto y las redes privadas. VoltScope nunca corre como administrador.

## Lo que sigue

| Qué | Necesita |
|---|---|
| Un día entero sin desconexiones | El cable USB nuevo. Si sigue igual, el problema es la placa USB del UPS |
| Autonomía y salud de la batería propias, y apagar la PC antes que Windows | La batería nueva |
| Órdenes al UPS: alarma, autotest, apagar y volver a prender, ahorro de energía y horarios | Probar las que faltan con la PC en la pared. Cómo las manda UPSMON está en la [investigación](RESEARCH.md#cómo-las-manda-upsmon-pro) |

## Riesgos conocidos

- **El USB.** Con el cable actual se cae cada uno o dos minutos por momentos. El programa lo tolera, pero quedan huecos.
- **Un pico muy corto** depende de que el UPS lo guarde, como dice su protocolo. Falta comprobarlo.
- **Mide lo que ve el UPS**, en pasos de 2 V.
