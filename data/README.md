# Grabaciones

Lo que contestó un TRV NEO 850 real el 23-12-2026. Las hizo [`tools/ups_probe.py`](../tools/ups_probe.py), que solo lee, o una variante suya. Las pruebas usan algunas, y la versión de desarrollo las puede repetir en la página.

`seconds` es el momento de cada fila y `raw`, lo que había en los reportes `0xA0` a `0xA7`, en hexadecimal. Son las dos columnas que lee VoltScope; las demás ayudan a mirarlas a mano. Qué significa cada cosa está en la [investigación](../docs/RESEARCH.md).

| Archivo | Qué pasó | La usan las pruebas |
|---|---|---|
| `caida-usb-2026-12-23.csv` | Con luz todo el tiempo, el USB se cayó dos veces y volvió solo | Sí |
| `enlace-tras-reinicio.csv` | Unos minutos normales después de reiniciar la PC | No |
| `corte-breve.csv` | Un corte con la PC en el UPS. La PC se apagó en el acto: solo quedó lo de antes | No |
| `corte-monitor.csv` | Un corte con un solo monitor en el UPS. La batería aguantó 7 segundos | Sí |
| `elevador-2026-12-23.csv` | Entran entre 190 y 196 V y el UPS la sube 28 V, sin pasar a batería | Sí |

## `ordenes-2026-12-23/`

Una grabación por cada orden que se le mandó al UPS, en el segundo 4, con la PC en la pared. VoltScope solo puede mandar la de la alarma y la del autotest.

| Archivos | Orden |
|---|---|
| `orden-alarma-*` | Silenciar y activar la alarma |
| `orden-autotest` | Autotest. La usan las pruebas |
| `orden-encendido-1min`, `orden-apagado-1min`, `orden-volver-*` | Programar un minuto de espera, apagar la salida y volver a encenderla. Las pruebas usan `orden-apagado-1min` |
| `orden-regreso-0001`, `orden-ciclo*` | Apagar la salida y esperar a que vuelva sola |
| `orden-estado*`, `orden-espera*`, `orden-rescate*` | La salida que no volvía, hasta recuperarla |
| `orden-final` | Cómo quedó todo |
