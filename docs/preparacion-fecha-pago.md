# Preparación: fecha efectiva de pago

Estado: implementación local aprobada; sin publicar. La migración 033 no se aplicó en producción.

El registro permite elegir el día real del pago, calcula la cuota con el tramo correspondiente, mantiene la fecha de registro y deja constancia del recálculo. Los ingresos se imputan al mes de la fecha elegida.

## Comprobaciones

- Compilación y 129 pruebas unitarias: correctas. Integraciones: 66 pasaron en la suite y la prueba restante pasó al repetirse sola después de la compilación.
- Caso retroactivo con recálculo previo, fecha inválida, reintento y anulación: comprobado en una base local descartable.
- Ensayo en PostgreSQL local nuevo: las 33 migraciones se aplicaron en orden; una segunda ejecución no aplicó ninguna. La tabla de auditoría existe y la restricción de unicidad anterior se retiró.
- Ensayo en respaldo Neon: conexión distinta de producción, 32 migraciones coincidentes y recuentos iguales en ambas conexiones (49 usuarios, 43 alumnas, 41 pagos y 173 cargos). La migración y una inserción de auditoría se ejecutaron en transacción, luego se revirtieron y se verificó el esquema original.
- Verificación visual de la implementación: manual pendiente. El host de navegador no está disponible y Playwright no encontró Chrome.
- SHA-256 de `db/migrations/033_payment_effective_date.sql`: `dc8e632f242c9685c9124c6df04809922feef3b78a239644d747d9b7f3bd1082`.

## Pendiente antes de publicar

1. Revisar la interfaz en móvil y escritorio; el caso de anulación fue comprobado en la base local descartable.
2. Preparar un commit limitado a este cambio y solicitar autorización específica antes de migrar producción y publicar. Repetir las verificaciones inmediatamente antes de cualquier publicación, porque los datos pueden cambiar.

## Archivos para publicar

- `app/admin/pagos/screen.jsx` y `app/admin/pagos/historial/screen.jsx`
- `src/auth/http-handlers.mjs`, `src/db/payments.mjs`
- `src/payments/effective-date.mjs`, `src/payments/form.mjs`, `src/payments/web.mjs`
- `db/migrations/033_payment_effective_date.sql`
- `tests/payment-form.test.mjs`, `tests/integration/payment-effective-date.test.mjs`
- `design-system/mockups/fecha-pago.html`, `design-system/mockups/fecha-pago.md`
- `docs/preparacion-fecha-pago.md`, `scripts/check-fecha-pago-readonly.mjs`, `scripts/ensayar-fecha-pago.mjs`

El árbol de trabajo contiene otros cambios previos que no pertenecen a esta publicación. Seleccionar únicamente los archivos enumerados.
