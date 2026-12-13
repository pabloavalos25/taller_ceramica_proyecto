# Diagnóstico inicial de lentitud

La persona usuaria informó demoras en varias pantallas y en cada carga. No se midió aún el tiempo real en producción ni se identificó una causa única.

## Hallazgo

`src/fees/sync-tiers.mjs` bloquea las cuotas candidatas y consulta el estado de cada una por separado. Con una fecha proporcionada y ninguna actualización necesaria, una ejecución hace 2 consultas para una cuota, 51 para 50 cuotas y 151 para 150 cuotas. Se verificó el número de llamadas con un cliente simulado; no se trata de una medición de segundos ni de tráfico real.

El inicio, el listado de alumnas, los pagos y el portal invocan esta sincronización. El control previo de generación de cuotas también puede ejecutar una sincronización global, por lo que algunas cargas repiten el trabajo. El panel solicita recuentos y resumen financiero por separado.

## Propuesta para revisión

1. Conservar el bloqueo de cargos y consultar en conjunto los pagos y ajustes de las cuotas ya bloqueadas, en una consulta posterior. Así se reduce el número de viajes sin leer saldos antes de adquirir los bloqueos.
2. Evaluar y eliminar sincronizaciones duplicadas solo cuando se pruebe que la generación, los saldos y la concurrencia conservan el comportamiento actual.
3. Medir antes y después con datos de prueba representativos y ejecutar pruebas de importes, pagos, anulaciones, ajustes, concurrencia, privacidad y reversión.

La lógica afecta importes y saldos financieros; el usuario autorizó explícitamente la optimización conforme a `AGENTS.md`. No se propone alterar cuotas o pagos existentes ni modificar datos de producción para el diagnóstico.

## Primera optimización implementada

Autorizada por el usuario: se consultan juntos los estados de las cuotas después de bloquear los cargos. En una prueba de integración con PostgreSQL y 150 cuotas sin cambios, la revisión usa dos consultas con fecha explícita, frente a las 151 anteriores. Sin cuotas se hace una consulta; con una cuota, dos. La prueba comprueba además que, si una operación de pago mantiene bloqueado un cargo, la revisión espera y ve el pago antes de decidir si actualiza la cuota.

Pasaron 129 pruebas unitarias, 68 pruebas de integración y la compilación. La mejora aún no se ha medido en producción, y las sincronizaciones duplicadas siguen siendo una posible optimización futura que requiere una evaluación adicional. No se necesita una migración de base de datos para esta primera optimización.

## Segunda optimización: generación del mes

Tras publicarse la primera mejora, la persona usuaria informó que el inicio seguía lento. Se observó que la generación del mes se revisa en cada carga y ejecutaba consultas individuales para cada alumna elegible. Ahora se crean cuotas y cargos en conjunto y se verifica en una sola consulta que no haya cuotas sin cargo.

En la prueba de integración, generar diez cuotas nuevas para once alumnas elegibles pasó de 33 a 13 consultas. Una revisión posterior sin cuotas nuevas también usa 13 consultas. Se probaron la idempotencia, la generación simultánea, la detección de cuotas sin cargo y la reversión ante errores; las 129 pruebas unitarias, 68 integraciones y la compilación pasaron. No se midieron tiempos de producción y no se requiere migración.
