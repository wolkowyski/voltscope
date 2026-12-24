# Novedades

Lo más nuevo, arriba.

## 1.2.0

**Horario de silencio**
- En Ajustes, Avisos y alarma, se eligen las horas en que la alarma del UPS se silencia sola, por ejemplo de noche. Al terminar, vuelve a activarse. Durante ese horario, los avisos de Windows llegan sin sonido.
- Si la alarma ya estaba silenciada, el horario no la modifica. Si se activa a mano dentro del horario, queda activada hasta el siguiente.
- La alarma también se silencia desde el ícono junto al reloj y desde Ajustes.

**Avisos**
- Al iniciar, VoltScope avisa si la PC se había apagado de forma repentina, cuánto tiempo pasó y qué tensión había.

**Arreglos**
- En la descarga para Excel, la columna de consumo mostraba la frecuencia: faltaban las columnas de frecuencia y batería, que se agregaron en la 1.1.0.
- Una segunda orden a la alarma antes de que el UPS confirmara la primera la dejaba como estaba. Ahora se espera la confirmación.
- Si VoltScope se cerraba de manera forzada y después la PC se apagaba de forma normal, quedaba registrado un apagado repentino.
- Al abrir el botón frontal, la alarma aparecía silenciada durante un segundo aunque estuviera activada.
- Los ajustes abiertos no se actualizaban si se cambiaban desde el ícono.
- Con las baterías cargadas en otro orden, el aviso de reemplazo tomaba la última escrita en vez de la más nueva.
- En la comparación, una diferencia mínima se mostraba como «+0,0 puntos» en vez de «Igual».
- Las fechas de otros años no indicaban el año.
- Al ir a otra página con un detalle abierto, quedaba encima.
- Los controles deslizantes no tenían nombre para los lectores de pantalla.

## 1.1.0

**Esquema eléctrico en vivo**
- Una vista nueva en Ahora: el circuito del UPS como en un plano, con la energía circulando según lo que ocurre. Muestra la tensión de cada tramo, el escalón del transformador, si los relés están abiertos y el estado de la batería. Cada componente abre su página. También es lo que se ve en los equipos donde el dibujo en 3D no funciona.

**Más datos a la vista**
- Frecuencia, batería y temperatura junto a la tensión y el consumo. Los que no son reales van marcados.
- El consumo cambia de color según la capacidad usada: verde hasta 49 %, amarillo de 50 a 79 %, naranja de 80 a 89 % y rojo desde 90 %.
- Los gráficos de Ahora y del Historial muestran la tensión, el consumo, la batería o la frecuencia. La frecuencia y la batería se guardan a largo plazo desde esta versión.
- Las ocho señales del UPS se rehicieron: un panel de luces con color que se actualiza con cada lectura, y qué significa cada una.
- La temperatura fija de 25 °C está explicada: este modelo no tiene sensor. Si otro UPS informa valores que cambian, se muestran como reales.

**Historial**
- Comparación entre períodos: un día, semana, mes o año contra cualquier otro, con lo que mejoró o empeoró y la tensión de cada hora.
- Los datos en una tabla, para ordenar, buscar y ver solo lo que estuvo fuera de lo normal.

**Compra y garantías**
- En Ajustes se cargan la fecha de compra, las garantías y cada cuánto se reemplaza la batería. VoltScope avisa un mes antes.

**Textos**
- Toda la aplicación usa un español neutro y más formal, sin regionalismos ni referencias a pruebas internas.

**Arreglos**
- La luz frontal del dibujo se veía recortada.
- En «Cómo corrige el UPS», al pasar el mouse las líneas se encimaban. Ahora solo se destaca la que se señala, con sus valores.
- El cambio de un componente a otro ya no se ve pixelado: uno se desvanece mientras llega el siguiente.
- En la repetición de un corte, si el UPS estaba reduciendo la tensión, el texto decía que pasaba sin cambios.
- En el laboratorio, con la ventana angosta, el botón de salir quedaba cortado y la unidad de una cuenta pasaba sola a otro renglón.

## 1.0.1

- Con la ventana a la vista y sin usarla, por ejemplo en otro monitor, la línea entre lo que entra y lo que sale seguía corriendo y gastaba procesador y placa de video. Ahora se frena, como todo lo demás.
- En el tema claro, el verde, el naranja, el amarillo y el gris son un poco más oscuros: los textos chicos se leen mejor.
- El Historial pide solo el período que estás mirando. Antes, para ver uno viejo, traía todo desde ahí hasta hoy.
- Abrir y cerrar la ventana muchas veces ya no deja nada sin liberar.

## 1.0.0

La versión final. Junta lo que iba a ser la 0.7.0 con tres cosas nuevas.

**Laboratorio**
- Una sección nueva para probar sin riesgo: movés la tensión que entra, lo que enchufás y la edad de la batería, y el UPS en 3D, los números y la electricidad responden como el de verdad. Nada le llega al tuyo.
- Podés cortarle la luz: la batería trabaja, cae y se apaga según los watts y los años que tenga.
- Cada control muestra su cuenta y su gráfico: el escalón del transformador, los amperes y la resistencia interna de la batería.

**Mini ventana**
- Los volts y los watts siempre a la vista, por encima de todo, para cuando jugás. En un corte dice hace cuánto. Se activa en Ajustes o desde el ícono.

**Tus datos, a otra PC**
- En Ajustes guardás una copia de todo en un solo archivo y la traés en otra PC. Se suma a lo que haya, sin repetir nada.

**Una ventana propia**
- VoltScope se abre en su ventana, sin pestañas ni dirección. Recuerda dónde la dejaste y su barra sigue el tema claro u oscuro.
- Cerrarla no corta la medición: el ícono sigue al lado del reloj. Si abrís el programa de nuevo, vuelve la misma ventana.
- El menú del ícono suma «Abrir en el navegador».

**Las piezas, rehechas**
- Se volvieron a modelar de cerca: el transformador con sus chapas, su carrete y sus vueltas de cobre; la batería con sus celdas, sus barras y una placa sacada afuera; los relés con el resorte y sus dos contactos; el chip con el marco que lleva cada pata hasta el silicio; el capacitor con la lámina a medio desenrollar.
- Lo que probás al costado pasa también en la pieza: la chapa del relé baja, el disco de la alarma vibra, y la electricidad corre por las vueltas del transformador, por los transistores de cada grupo o de celda en celda.
- Cada pieza suma cómo se dibuja en un plano eléctrico, y cómo te das cuenta si falla.
- Al llegar a una pieza se abre sola.

**Más nitidez**
- El dibujo se hace al doble de lo que muestra la pantalla. Si la placa de video no llega, baja solo.
- La luz, las sombras y los rincones se calculan a la medida de lo que se mira: un chip tiene tanto detalle como el UPS entero. Los metales parecen metal.

**Seguridad**
- El permiso del firewall llama al programa de Windows por su ruta completa. Antes, un archivo falso llamado `netsh.exe` en la misma carpeta que VoltScope podía correr como administrador si aceptabas ese permiso.
- Otros sitios abiertos en el navegador ya no pueden cargar ni siquiera sus archivos.
- Cada versión sale con un certificado de GitHub que prueba con qué código se compiló.

**Arreglos**
- Con las animaciones apagadas, abrir una pieza fallaba.
- En la página de una pieza, la fórmula se veía cortada por la mitad.
- En pantallas angostas, los nombres de una pieza quedaban detrás del dibujo.
- Los rótulos de los gráficos ya no quedan tachados por la línea de un corte.
- Las barras del consumo y las marcas de tensión se mueven sin rehacer la página.

## 0.6.0

**Un corte, paso a paso**
- «Ver un corte paso a paso» repite un corte sobre el UPS desarmado: se va la luz, los relés sueltan la red, los transistores arman los 220 V y la batería cae como cayó. Lo que pasa en milésimas va en cámara lenta; lo demás, con lo que leyó la caja negra.
- Si todavía no tuviste ninguno, vienen dos: el que grabamos con una batería agotada y un ejemplo con una sana.

**La batería y su libreta**
- La batería tiene su lugar en Ahora, en 3D y con sus celdas a la vista: si está puesta, si carga, con qué tensión, cuánto guarda y cuánto daría una nueva con lo que usás. Lo que el UPS dice y no es cierto va tachado.
- Anotá qué día la pusiste: muestra su edad, cuánto le da el manual, cada corte que enfrentó y si se va cansando.

**¿Y si enchufo esto?**
- En Consumo, elegís equipos y dice si el UPS los aguanta, cuánto duraría un corte con una batería nueva y qué no va nunca ahí.

**El botón del UPS**
- Tocándolo en el dibujo se silencia la alarma o se hace un autotest. El autotest queda apagado si tu batería no aguantó el último corte, porque te apagaría la PC. Solo desde la PC.
- Se puede apretar uno de mentira para ver qué hace el de verdad según cuánto lo mantengas.

**Otros UPS**
- En Ajustes elegís si es un NEO 650, un 850 u otro: cambian los límites, los porcentajes y los avisos.
- Si encuentra otro Powercom prueba leerlo, y si no puede lo dice.

**Más claro**
- El UPS arranca de frente y en diagonal.
- La bienvenida: el UPS se arma solo al entrar, la cámara sigue al scroll sin esperar, y lo que preguntaba en una lista se contesta ahí mismo.
- «Dónde estás parado» muestra cuánto tiempo estuviste en cada tensión, sobre lo que hace el UPS en cada una.
- Lo último que pasó: un corte ocupa su renglón entero, una baja lleva su color y lo que el UPS resolvió solo queda en segundo plano.
- El consumo de 24 horas son barras de media hora, con los ratos sin medir rayados y una frase que lo resume.
- La semana y el mes tienen un mapa, hora por hora.
- «La curva de tu UPS» ahora es «Cómo corrige tu UPS»: dos reglas y una línea por cada tensión, derecha si la dejó pasar e inclinada si la movió.
- La ficha del manual tiene al UPS en 3D con sus medidas.
- Cada pieza suma la física que hay detrás, con tus números. La batería y el transformador tienen más detalle.

## 0.5.0

**Pieza por pieza**
- Con el UPS por dentro o desarmado, tocá una pieza y la cámara va hasta ella. El resto desaparece y queda sola, para girarla.
- «Ver qué tiene adentro» deja transparente la tapa: las placas de la batería, la bobina de cada relé, el chip de verdad con sus hilos, las láminas enrolladas de un capacitor.
- Cada una explica cómo funciona con algo para probar: mover la tensión y ver cuándo corrige, darle corriente a un relé, escuchar los pitidos, comparar una batería sana con la tuya.
- Y lo que hizo en tu UPS: cuántas veces cambiaron los relés, cuánto trabajó el transformador, cuántas veces se cayó el USB.

**El consumo, sin contradecirse**
- «15 % en uso» al lado de «220 W de 510» no cerraba: el 15 % es lo que informa el UPS, y se queda corto. Ahora el porcentaje sale de los watts, y el del UPS queda aparte, con la explicación.
- El aviso de que estás cerca del límite sale con el 90 % de los 510 W. Antes esperaba a que ya no quedara margen.
- La descarga para Excel suma los watts estimados.

**La tensión en el límite**
- Con 200 a 208 V y el UPS subiéndola, decía «tensión normal». Ahora dice que está en el límite, y en qué tensión el UPS la toma y la suelta.

**Arreglos**
- En la lista de lo que pasó aparecía «false» debajo de la fecha.
- La primera vez que se abría el Historial se veía comprimido por un instante.

## 0.4.0

**La caja negra**
- VoltScope guarda cada lectura, una por una, todo el tiempo. Los últimos 7 días quedan enteros; después, solo los 2 minutos antes y después de cada corte, pico o apagón.
- «Ver de cerca», en cada cosa que pasó, muestra 4 minutos ampliados: lo que entró, lo que salió, el consumo y la batería. Se recorre con el mouse, el dedo o el teclado, y se puede reproducir.
- Cuenta paso a paso qué cambió: de cuánto a cuánto cayó la tensión, cuándo el UPS empezó a corregir o cuándo quedaron las tomas sin tensión.
- En el historial de un día, tocar un punto lo abre de cerca.

**Apagones sin aviso**
- Si la PC se apaga de golpe y el UPS no llegó a avisar, al volver queda anotado, con la hora y la última tensión que se leyó.
- Los últimos minutos de antes ya no se pierden. Tampoco el perfil de la última hora al reiniciar el programa.

**Arreglos**
- Mientras algo estaba pasando, la lista de lo último se rehacía a cada segundo, y un clic podía perderse.

## 0.3.1

**Un corte que apaga la PC ya no se lleva los datos**
- Apenas se corta la luz se guarda lo que se venía midiendo. Antes se podían perder hasta 5 minutos, justo los de antes del corte.
- La batería se guarda mientras dura el corte. Al volver, VoltScope dice a los cuántos segundos se apagó la PC y si la batería está agotada.
- Después de un corte así, ofrece arrancar con Windows, para que no quede un hueco hasta que lo abras.

**Arreglos**
- Al reiniciar el programa, los 5 minutos en curso llegaban a la página partidos en dos.
- En la descarga para Excel, la carga máxima figuraba en volts.

## 0.3.0

**Consumo**
- Página nueva: el porcentaje de carga que informa el UPS, los watts y los VA estimados, y cuánto queda antes del límite.
- Los kWh y el gasto de hoy, del mes y a fin de mes, con el precio que pongas. El gráfico va de las últimas 24 horas a los últimos 30 días.
- Los watts van siempre como un rango. Se afinan con un medidor de enchufe o con lo que dice WattScope, si está abierto.
- Avisa cuando estás cerca del límite.

**Español e inglés**
- Un botón arriba cambia toda la página, los avisos y el menú del ícono.

**La curva de tu UPS**
- En Datos, un gráfico con lo que salió para cada tensión que entró. Muestra en qué tensión empieza a subirla y cuándo la suelta, algo que no dice ningún manual.

**El dibujo**
- El UPS se desarma: cada pieza se separa y se puede tocar para saber qué hace. Son nuevas los relés, los transistores, los capacitores, el microcontrolador, la alarma y la placa USB.
- Mucho más detalle por dentro, y la electricidad corre más rápido cuanto más consumís.

**Movimiento**
- Las páginas se deslizan según su lugar en el menú, y las tensiones vuelan hasta la barra de arriba.
- Los números giran como en un medidor, y los gráficos se dibujan al cambiar de período.

**Arreglos**
- El perfil de 1 hora perdía lo anterior al reiniciar el programa, y decía un mínimo que no era.
- Los botones debajo del dibujo se corrían al cambiar de vista.
- Al cambiar de tema, los gráficos del historial seguían con los colores del otro.
- Un corte que empezó un día y siguió al otro contaba en el resumen del segundo, pero no aparecía en su lista.
- Con «Quieto», el dibujo del UPS igual giraba al cambiar de vista.
- Una tensión que iba y venía cerca del límite quedaba anotada como muchas bajas sueltas. Ahora es una sola hasta que vuelve por 2 minutos, y las viejas se juntan al leerlas.

## 0.2.0

**Cuánto entra, cuánto sale y qué hace el UPS**
- Las dos tensiones están juntas y grandes, con la diferencia en el medio. También arriba de todo, en cualquier página.
- Detecta cuándo el UPS sube o baja la tensión, y cuánto. Queda en el historial, avisa Windows y se ve en el dibujo: la electricidad pasa por el transformador y cambia de color.
- El perfil dibuja las dos líneas y marca los ratos en que corrigió.
- Datos nuevos: corrección, potencia máxima y factor de potencia, con la chapa del UPS según su manual.

**La página**
- El relieve del fondo fluye todo el tiempo, y más rápido cuanto más inestable está la tensión. Se elige cuánto se mueve.
- El UPS en 3D tiene mucho más detalle por fuera y por dentro, con luz de estudio y sombras en los rincones.
- Una bienvenida recorre el UPS y explica de dónde sale cada dato.
- Todo es más grande y cada cosa va en su hoja. La letra se puede agrandar.

**Historial**
- Se recorre por día, semana, mes o año, con un resumen de cada uno y a qué hora del día anda mejor y peor.
- Se imprime, se guarda en PDF o se descarga para Excel.
- Guarda también la tensión de salida.

**Ajustes**
- Ordenados en grupos, y se guardan solos.
- Se elige de qué avisar, y se puede probar un aviso.

## 0.1.0

La primera versión: tensión en vivo, historial, avisos, ícono y acceso desde el celular.
