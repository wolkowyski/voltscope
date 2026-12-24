# Grabaciones

Lo que contestó un TRV NEO 850 real el 23-12-2026. Las hizo [`tools/ups_probe.py`](../tools/ups_probe.py), que solo lee, o una variante suya. Las pruebas usan algunas, y la versión de desarrollo las puede repetir en la página.

`seconds` es el momento de cada fila y `raw`, lo que había en los reportes `0xA0` a `0xA7`, en hexadecimal. Son las dos columnas que lee VoltScope; las demás ayudan a mirarlas a mano. Qué significa cada cosa está en la [investigación](../docs/RESEARCH.md).

| Archivo | Qué pasó | La usan las pruebas |
|---|---|---|
| `caida-usb-2026-12-23.csv` | Con luz todo el tiempo, el USB se cayó dos veces y volvió solo | Sí |
| `corte-breve.csv` | Un corte con la PC en el UPS. La PC se apagó en el acto: solo quedó lo de antes | No |
| `corte-monitor.csv` | Un corte con un solo monitor en el UPS. La batería aguantó 7 segundos | Sí |
| `elevador-2026-12-23.csv` | Entran entre 190 y 196 V y el UPS la sube 28 V, sin pasar a batería | Sí |
| `orden-autotest.csv` | El autotest, mandado en el segundo 4 con la PC en la pared | Sí |
| `orden-apagado.csv` | Apagar la salida después de un minuto y volver a encenderla. VoltScope no tiene esa orden | Sí |

Las otras 20 órdenes que se probaron ese día, y unos minutos normales después de reiniciar la PC, están en la [versión 0.6.0](https://github.com/wolkowyski/voltscope/tree/v0.6.0/data). Ninguna prueba las usa, y lo que enseñaron está en la investigación.
