# Novedades

Lo más nuevo, arriba.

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
