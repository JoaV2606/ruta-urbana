# Guía del examen oral · Ruta urbana

Respuestas al banco del Anexo 03, página 10 de la guía del curso. Las referencias apuntan a las líneas de los archivos JavaScript del proyecto. Los valores citados corresponden a una prueba en Chrome con semilla inicial 42, λ = 0,15, k = 5, tres clústeres, peso ML 0,65 y horizonte 4.

## Recorrido para exponer

Con los parámetros iniciales y la técnica Híbrido, pulsa **Avanzar 1 minuto** tres veces y selecciona **M1**. A las 08:03, M1 lleva **P001** hacia el cliente **(11, 12)** y cede el paso. Las otras tres motos esperan un pedido.

1. Señala la tarjeta de M1, el identificador dorado P001 y su destino con el mismo identificador en el mapa.
2. En **2D**, avanza hasta que M1 pueda salir. La línea continua es el tramo en curso y la discontinua es el plan actual. El horizonte limita cuántos tramos conserva el agente antes de recalcular. La reserva compartida de la [trafico.js, línea 83](../js/simulacion/trafico.js#L83) permite ceder el paso y tomar un desvío si el tramo queda bloqueado.
3. Avanza minuto a minuto hasta ver la entrega o reanuda a velocidad **0,25×**. La tarjeta vuelve a mostrar «Sin pedido» y el panel conserva la última entrega y su puntualidad.
4. Ejecuta **Comparar las 8 estrategias** y abre **Ver comparación**. Explica el mayor ingreso medio junto con el margen de la segunda técnica.

5. Cambia **Iluminación** a **Noche** para mostrar farolas, ventanas y luces de vehículos. **Automática** sigue la hora de la jornada. La iluminación se actualiza en la [dibujo.js, línea 41](../js/visual/dibujo.js#L41) y las sombras de edificios se dibujan en la [ciudad.js, línea 52](../js/visual/ciudad.js#L52).

6. Abre **Modelos IA**. El diagrama muestra todas las ramas a la profundidad elegida. Pulsa **Ver árbol completo** para ver el árbol entrenado con 831 nodos. Usa el zoom y selecciona un nodo para leer su regla. Con profundidad 4, zona Z9, hora 10:45 y fin de semana, pulsa **Trazar predicción**. La rama dorada termina en 0,258 de 1 (tráfico bajo). La [arbol.js, línea 35](../js/interfaz/arbol.js#L35) evalúa cada regla con los datos del ejemplo. La opción **Árbol** de la jornada usa la profundidad elegida en validación, como se ve en la [laboratorio.js, línea 83](../js/interfaz/laboratorio.js#L83). La [arbol.js, línea 9](../js/interfaz/arbol.js#L9) distribuye los nodos por niveles. La comparación de prueba usa los ajustes seleccionados en validación. La matriz desplegable agrupa la congestión en baja, media y alta. Las filas son las bandas reales y las columnas son las predichas.

7. En **Jornada en vivo**, selecciona **Aleatorio** y avanza minuto a minuto. Cada moto sortea una de las siete técnicas cuando vencen sus 8–14 minutos y termina su tramo. Su tarjeta y su marcador cambian de color según la técnica activa. La [agentes.js, línea 3](../js/simulacion/agentes.js#L3) cambia el control y conserva el pedido y el combustible. La [seguimiento.js, línea 58](../js/interfaz/seguimiento.js#L58) vincula el color con la técnica en la tarjeta.

En la comparación de prueba, el árbol con profundidad 15 obtuvo un MAE de 0,0744 y KNN con k = 13 obtuvo 0,0740. El MAE mide error de congestión sobre los datos sintéticos.

El panel interpreta las acciones de cada moto en la [seguimiento.js, línea 19](../js/interfaz/seguimiento.js#L19). El mapa dibuja su ruta en la [escena.js, línea 45](../js/visual/escena.js#L45) y el botón por minuto usa el mismo motor de simulación desde la [app.js, línea 73](../js/app.js#L73).

## 1. ¿Dónde percibe y actúa el agente? ¿Dónde se entrena y predice?

En la [motor.js, línea 84](../js/simulacion/motor.js#L84) toma la percepción definida en la [motor.js, línea 29](../js/simulacion/motor.js#L29). Decide en la [motor.js, línea 85](../js/simulacion/motor.js#L85) y ejecuta la acción en la [motor.js, línea 86](../js/simulacion/motor.js#L86). El conjunto histórico y los perfiles se construyen desde la [congestion.js, línea 49](../js/modelos/congestion.js#L49). K-Means ajusta centroides en la [congestion.js, línea 55](../js/modelos/congestion.js#L55). KNN conserva los ejemplos históricos y pronostica al consultar la [congestion.js, línea 61](../js/modelos/congestion.js#L61). El perfil agrupado se consulta en la [congestion.js, línea 64](../js/modelos/congestion.js#L64).

## 2. ¿Qué generó la IA y qué cambió el equipo?

Codex adaptó el prototipo de semáforos a una flota de reparto. Reutilizó la proyección de la [camara.js, línea 4](../js/visual/camara.js#L4) y el método de caras visibles del prisma de la [dibujo.js, línea 82](../js/visual/dibujo.js#L82). Generó el entorno de pedidos de la [motor.js, línea 5](../js/simulacion/motor.js#L5), las políticas de la [agentes.js, línea 35](../js/simulacion/agentes.js#L35), el ML de la [congestion.js, línea 49](../js/modelos/congestion.js#L49) y el experimento de la [experimentos.js, línea 4](../js/interfaz/experimentos.js#L4). También añadió los semáforos desde la [mapa.js, línea 18](../js/simulacion/mapa.js#L18) y las cámaras en la [camara.js, línea 30](../js/visual/camara.js#L30). La [camara.js, línea 27](../js/visual/camara.js#L27) interpola los movimientos de la moto y la [camara.js, línea 49](../js/visual/camara.js#L49) orienta su cámara según el rumbo interpolado. El [README del proyecto](../README.md) declara esa intervención. Para responder qué cambió cada integrante, usa sus propios commits y describe una modificación o prueba que haya realizado.

## 3. ¿Qué predices si cambias un parámetro?

Al cambiar k de 5 a 1 se usa un solo ejemplo del historial, como se ve en la [congestion.js, línea 20](../js/modelos/congestion.js#L20). Espero mayor sensibilidad al ruido y que suba el MAE de validación. La edición actualiza el modelo en la [app.js, línea 99](../js/app.js#L99). En la prueba del prototipo el MAE pasó de 0,075 a 0,093. Durante la demostración, anuncia la predicción, abre **Parámetros de IA**, cambia k y comprueba el MAE en **Validación de tráfico y búsqueda**.

## 4. ¿Por qué A* expandió menos nodos que BFS?

El ensayo de la [app.js, línea 23](../js/app.js#L23) dio 16 pasos en ambos casos, con 17 nodos extraídos por A* y 174 por BFS, contando el destino. A* ordena por g + Manhattan y desempata por menor distancia restante en la [rutas.js, línea 11](../js/simulacion/rutas.js#L11). BFS recorre por niveles desde la [rutas.js, línea 27](../js/simulacion/rutas.js#L27). Si h sobreestima, A* puede priorizar un camino más caro y devolverlo antes de explorar el óptimo. El ensayo usa costos unitarios para que ambas búsquedas optimicen la misma medida.

## 5. ¿Por qué el reflejo quedó por debajo del agente de utilidad?

Reflejo elige el pedido más cercano en la [agentes.js, línea 64](../js/simulacion/agentes.js#L64) y navega con una regla de calles en la [agentes.js, línea 53](../js/simulacion/agentes.js#L53). Utilidad usa la congestión para estimar llegada, propina y combustible ([agentes.js, líneas 67 a 70](../js/simulacion/agentes.js#L67-L70)) y pondera cada tramo con tráfico, combustible y espera estimada por semáforo ([rutas.js, línea 39](../js/simulacion/rutas.js#L39)). Ambos reciben el sensor de tráfico. Reflejo prescinde de él al decidir. Las dos técnicas respetan las mismas luces en la [motor.js, línea 50](../js/simulacion/motor.js#L50). En la prueba con circulación compartida, Reflejo promedió 16,4 entregas a tiempo y S/ 222,49, y A* obtuvo 18,53 y S/ 243,01.

## 6. ¿Por qué usaste MAE en lugar de exactitud o F1?

La congestión es un valor continuo entre 0 y 1. En la [utilidades.js, línea 7](../js/core/utilidades.js#L7) se promedia el valor absoluto de cada error. Exactitud y F1 requieren clases. Con k = 5, el MAE de validación de KNN fue 0,075, equivalente a unos 7,5 puntos porcentuales en la escala de congestión. El ingreso neto de la [motor.js, línea 27](../js/simulacion/motor.js#L27) evalúa el efecto de las decisiones sobre el reparto.

## 7. ¿Cómo separaste entrenamiento y prueba? ¿Cómo detectarías sobreajuste?

Los días 0–20 se usan para entrenar. Los días 21–27 se usan para seleccionar profundidad y k en la [evaluacion.js, línea 85](../js/modelos/evaluacion.js#L85). Los días 28–34 quedan para comparar los modelos ajustados. La [evaluacion.js, línea 61](../js/modelos/evaluacion.js#L61) construye esos tres grupos. En la gráfica del árbol, una mejora en entrenamiento junto a un empeoramiento en validación indicaría sobreajuste. La curva de validación se estabiliza al final del rango de este escenario sintético. El árbol de la [evaluacion.js, línea 13](../js/modelos/evaluacion.js#L13) divide las muestras para reducir el error cuadrático y predice el promedio de congestión en cada hoja.

## 8. ¿Qué técnica escala peor con diez veces más mapa o datos?

Con más calles, A* puede volverse el cuello de botella. Inicializa arreglos para todas las celdas en la [rutas.js, línea 5](../js/simulacion/rutas.js#L5) y recorre su frontera para elegir el siguiente nodo desde la [rutas.js, línea 10](../js/simulacion/rutas.js#L10). Una cola de prioridad reduce ese costo. Con más historial, KNN reordena todas las muestras de una zona en la [congestion.js, línea 15](../js/modelos/congestion.js#L15) por cada consulta nueva. La caché de la [congestion.js, línea 61](../js/modelos/congestion.js#L61) evita repetir el trabajo para la misma franja y el mismo tipo de día.

## 9. ¿Con cuántas corridas mediste y alcanzan para elegir un ganador?

La [experimentos.js, línea 17](../js/interfaz/experimentos.js#L17) recorre 30 semillas. La [experimentos.js, línea 18](../js/interfaz/experimentos.js#L18) genera los mismos pedidos y niveles de congestión para las ocho opciones. Todas arrancan con los mismos autos y sus posiciones cambian según las interacciones. La [experimentos.js, línea 33](../js/interfaz/experimentos.js#L33) resume 240 corridas con media y desviación. En esta configuración, K-Means obtuvo S/ 317,36 y KNN obtuvo S/ 314,03. Árbol obtuvo S/ 295,48 y Aleatorio obtuvo S/ 249,41. Una diferencia entre los dos primeros de unos S/ 3,33 requiere estudiar las diferencias pareadas y otros escenarios antes de afirmarla como una ventaja estable. KNN y K-Means eligen el siguiente tramo en la [rutas.js, línea 40](../js/simulacion/rutas.js#L40). El híbrido combina ambos estimadores en la [rutas.js, línea 54](../js/simulacion/rutas.js#L54) y usa A* para planificar. Un MAE menor describe la precisión del tráfico y se mide por separado del ingreso.

## 10. ¿En qué caso elegirías el modo base?

Si el cómputo por corrida fuera la prioridad, Base aplica un sorteo entre vecinos en la [agentes.js, línea 50](../js/simulacion/agentes.js#L50). En la prueba, Base requirió unos 59,5 ms por corrida y A* unos 61,4 ms. Ambas medidas incluyen el avance del tráfico. Los tiempos varían con el equipo y la carga del navegador. Para preferir Base por ingreso habría que medir una situación en la que planificar apenas ahorre tiempo o combustible. En las 30 corridas iniciales, Base obtuvo S/ −122,70.

## 11. ¿A quién afecta, qué falta para el uso real y qué riesgos hay?

A restaurantes con reparto propio y a quienes manejan las motos. El modelo usa tráfico sintético en la [congestion.js, línea 7](../js/modelos/congestion.js#L7) y llegadas simuladas en la [motor.js, línea 9](../js/simulacion/motor.js#L9). Para probarlo con un restaurante harían falta registros autorizados y anonimizados de tiempos por tramo, distancias, pedidos y consumo. Publicar direcciones de clientes expondría datos personales. Penalizar retrasos sin observar sus causas podría presionar a los repartidores a conducir con prisa. Antes de usarlo para asignar trabajo, validaría tiempos y restricciones de seguridad con los repartidores.
