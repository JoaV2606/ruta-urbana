# Ruta urbana

Simulador de reparto para un restaurante con cuatro motos. Puedes seguir un pedido, ver por qué la moto espera o cambia de ruta y medir cómo distintas estrategias afectan la puntualidad, el consumo y el ingreso.

![Vista 2D del pedido P001 y su destino, con el estado de la moto M1 en el panel lateral](docs/pedido-p001.png)

## Prueba una entrega

1. Descarga o clona el repositorio y abre [index.html](index.html) en un navegador moderno. El proyecto usa HTML, CSS, JavaScript y Canvas.
2. Pulsa **Probar una entrega**. A las 08:04, M1 está en camino al cliente (11, 12). La línea continua marca el tramo en curso y la discontinua muestra el plan actual. El panel explica la acción de la moto y puedes pulsar **Avanzar hasta la entrega** para ver el resultado.
3. Pulsa **Avanzar 1 minuto** para ver cómo cambia el estado, o **Reanudar Simulación** para dejar correr la jornada. La vista **En moto** gira con el repartidor.
4. En **Escenario**, cambia **Pedidos por min.** y prueba una jornada con más demanda. Mantén la misma semilla si quieres repetir las condiciones de una prueba.

## Qué hacen las estrategias

| Técnica | Cómo toma decisiones |
| --- | --- |
| Base | Recorre las calles al azar y sirve como referencia. |
| Reflejo | Aplica reglas, como escoger el pedido disponible más cercano. |
| A* | Busca una ruta con el costo del tráfico observado. |
| KNN | Estima el tráfico con ejemplos históricos parecidos. |
| K-Means | Agrupa zonas con patrones similares y usa el perfil de su grupo. |
| Híbrido | Combina las estimaciones de KNN y K-Means al calcular los costos de A*. |
| Árbol | Estima el tráfico mediante reglas aprendidas de los datos. |
| Aleatorio | Cada moto alterna entre las otras siete técnicas. |

En **Modelos IA**, prueba la zona Z3 a las 18:00 de un día laborable con profundidad 4. Pulsa **Trazar predicción** y recorre cada pregunta. El mapa resalta la rama que lleva a una estimación de 0,437 sobre 1, que el simulador interpreta como tráfico medio. El **MAE** resume cuánto se alejan los pronósticos de la congestión observada en promedio.

## Repite el experimento

Pulsa **Comparar las 8 estrategias** para simular 30 jornadas por técnica. Para cada semilla, las ocho estrategias reciben la misma demanda y las mismas condiciones iniciales. Cada jornada dura 12 horas simuladas. **Descargar corridas (CSV)** guarda una fila por técnica y semilla, con los parámetros, las entregas, el consumo, el ingreso neto y el tiempo de cómputo.

Con los parámetros iniciales (semilla 42, 0,15 pedidos por minuto, k de 5, tres grupos, peso del modelo de 0,65 y horizonte de 4), se obtuvieron estos promedios en 240 corridas:

| Técnica | Ingreso neto medio por jornada (S/) |
| --- | ---: |
| K-Means | 317,36 |
| KNN | 314,03 |
| Árbol | 295,48 |
| Aleatorio | 249,41 |
| A* | 243,01 |
| Reflejo | 222,49 |
| Híbrido | 216,43 |
| Base | −122,70 |

El ingreso neto del simulador suma cobros y propinas y descuenta el combustible. K-Means quedó S/ 3,33 por encima de KNN en este escenario. Los pedidos y el tráfico son sintéticos. La diferencia habría que volver a medirla con otras tasas de pedidos y datos de reparto reales. El tiempo de cómputo depende del equipo y del navegador.

## Código

- [js/simulacion/](js/simulacion/) contiene la ciudad, los agentes, las rutas y las reglas de circulación.
- [js/modelos/](js/modelos/) contiene la generación de datos y los modelos de tráfico.
- [js/visual/](js/visual/) y [js/interfaz/](js/interfaz/) contienen el mapa, las cámaras, los paneles y la exportación.
- [js/app.js](js/app.js) conecta los controles con el simulador.

Proyecto universitario del Grupo 6. El equipo utilizó Codex como apoyo para adaptar el simulador de semáforos original y desarrollar y revisar Ruta urbana.

## Material de la exposición

La [guía oral](docs/guia_examen_oral.md) explica la demo y las decisiones técnicas. En [docs/](docs/) también están el informe, los guiones y las presentaciones de tres y cinco diapositivas.

`MotoRutas.zip` es el respaldo de una versión anterior. Para probar la versión actual con el acceso directo a P001 y la descarga de CSV, abre el [index.html](index.html) de esta carpeta.
