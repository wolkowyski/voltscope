# VoltScope

Muestra en vivo la tensión que ve tu UPS y guarda lo que pasó: subas, bajas, cortes y cómo respondió la batería. Se mira desde la PC o el celular. **Solo lee:** no puede apagar ni cambiar nada en el UPS.

Está hecho para el **TRV NEO 850**, que por dentro es un Powercom y se conecta por USB. Y avisa cuando un dato no es real: este UPS informa 100 % de carga y «autotest aprobado» con la batería agotada.

![El UPS en 3D sobre un mapa de relieve, con la tensión de ahora y lo que pasa en cada toma](docs/img/now.webp)

El fondo es un mapa donde la altura es la tensión: cada curva de nivel son 2 V. Si la tensión sube, el terreno sube; en un corte queda plano.

## Cómo usarlo

Hace falta Windows 11 de 64 bits y [Rust](https://rustup.rs/). No pide permisos de administrador ni toca drivers: usa el que Windows instala solo.

```powershell
cargo build --release
```

1. Copiá `target\release\voltscope.exe` a donde lo quieras dejar. Es un solo archivo, sin instalador.
2. Abrilo desde el Explorador. Se abre la página y queda un ícono al lado del reloj con los volts de ahora.
3. En **Ajustes** escribí qué hay enchufado en cada toma y, si querés, activá *Iniciar con Windows*.

Si no encuentra el UPS, `voltscope diagnose` muestra durante 7 segundos lo que contesta.

## Qué muestra

| Página | Qué tiene |
|---|---|
| **Ahora** | El UPS en 3D, que se gira, se ve por dentro y explica cada parte al tocarla. La electricidad corre por los cables según lo que está pasando. Debajo, la escala completa, el perfil de los últimos 5 minutos a 24 horas, lo último que pasó y cómo está la batería |
| **Historial** | Entre qué valores anduvo cada día y todos los eventos, hasta 90 días para atrás |
| **Datos** | Todo lo que informa el UPS, qué quiere decir y cuánto se le puede creer: firme, orientativo o no es real |
| **Ajustes** | Qué hay en cada toma, qué tensión es normal, avisos, celular y apariencia |

![Un corte: el UPS pasó a batería, la toma blanca se quedó sin luz y las negras siguen](docs/img/outage.webp)

![El UPS por dentro: la batería, el transformador y el inversor](docs/img/inside.webp)

![El historial: la tensión de cada día contra los límites, y los eventos](docs/img/history.webp)

Las imágenes son con datos de ejemplo.

### Qué anota

| Evento | Cuándo |
|---|---|
| Corte de luz | Apenas el UPS dice que no hay red. Se guarda en el acto, por si la PC se apaga |
| Tensión baja o alta | Dos lecturas seguidas fuera de lo normal: 202 a 238 V, o lo que elijas |
| Pico o caída breve | El UPS informa un sobresalto entre dos lecturas |
| Tomas apagadas | Hay luz, pero el UPS cortó su salida |
| Sin datos | 10 segundos sin una respuesta. No se confunde con un corte |

Windows avisa de un corte enseguida; de una tensión anormal, si dura más de 30 segundos.

## Desde el celular

Es la misma página, solo para mirar. Viene apagado: se activa en **Ajustes**, *En tu celular*, y se entra escaneando un código.

![La página en una pantalla angosta](docs/img/phone.webp)

- **En casa,** con el celular en el mismo wifi. Los datos viajan sin cifrar, así que usalo en una red de confianza. La primera vez, Windows pide permiso para dejarlo pasar por el firewall: vale solo para este programa y tu red.
- **Afuera,** con [Tailscale](https://tailscale.com/download) en los dos equipos. Va cifrado y no hay que abrir puertos.

## Qué no hace

- **No apaga la PC.** Eso lo hace Windows cuando el UPS informa batería crítica. Con la batería agotada puede no llegar a tiempo.
- **No calcula la autonomía.** La que informa el UPS es falsa, y para una propia hace falta medir una batería sana.
- **No reemplaza a un tester.** Mide lo que ve el UPS, en pasos de 2 V.
- **No muestra watts.** El UPS solo informa un porcentaje de su corriente máxima, y muy grueso.

## Privacidad

- No hay cuentas, telemetría ni internet. La página se abre solo desde la misma PC, salvo que actives el celular.
- Todo se guarda en `%LOCALAPPDATA%\voltscope`, en archivos de texto: `config.txt`, `history.csv` y `events.csv`. Son unos 5 MB por año.
- Para borrar todo: desactivá *Iniciar con Windows*, cerralo desde el ícono y eliminá esa carpeta y el ejecutable. Si dejaste entrar al celular, borrá también la regla `voltscope` del firewall.

## En qué equipos anda

| | Probado | Sin probar |
|---|---|---|
| UPS | TRV NEO 850 (USB `0D9F:0004`) | Otros TRV o Powercom con ese mismo identificador. Los límites y el dibujo son los del NEO 850 |
| Navegador | Chrome | Firefox, Edge |
| Celular | La página en una ventana angosta y el acceso por la red, desde la misma PC | Un celular real, Tailscale |

## Desarrollo

```powershell
cargo test                       # lectura, eventos, historial y servidor
node --test web/page.test.js     # lo que dice la página; no instala nada
```

También tienen que pasar `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings` y `npx prettier@3.10.3 --check web`.

Para ver un corte sin cortar la luz, la versión de desarrollo repite una grabación real y usa otra carpeta de datos. Antes hay que cerrar VoltScope desde su ícono.

```powershell
$env:VOLTSCOPE_PLAY='data\corte-monitor.csv'; $env:VOLTSCOPE_DATA="$env:TEMP\voltscope-prueba"; cargo run
```

| Carpeta | Qué hay |
|---|---|
| `src/` | El programa: leer el UPS, decidir qué pasó, guardarlo, servir la página y el ícono |
| `web/` | La página, sin librerías ni compilación. Va adentro del ejecutable |
| `assets/` | El ícono y los datos del ejecutable |
| `data/` | [Grabaciones reales](data/README.md) de este UPS, que usan las pruebas |
| `tools/` | La sonda de solo lectura con la que se investigó el UPS |
| `docs/` | [Arquitectura](docs/ARCHITECTURE.md): cómo está hecho y por qué. [Investigación](docs/RESEARCH.md): qué se midió y cómo |

## Licencia

[MIT](LICENSE). VoltScope no tiene relación con TRV ni con Powercom.
