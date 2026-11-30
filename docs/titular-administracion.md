# Vincular la cuenta titular

La migración 027 crea una referencia única a la cuenta titular y no asigna privilegios por nombre. Hasta vincularla, ninguna cuenta puede retirar el acceso a administradoras de acceso total; las bajas de profesores siguen funcionando.

Antes de aplicar cambios en una base real, verificar la identidad y el entorno, respaldar y ensayar la restauración y el procedimiento en una copia aislada. Aplicar las migraciones habituales y, después de comprobar el correo exacto de Abril por un canal seguro, configurar `DATABASE_URL`, `PRINCIPAL_ADMIN_EMAIL` y `CONFIRM_ADMIN_OWNER=yes` en el entorno del proceso y ejecutar `node scripts/provision-admin-owner.mjs`. No registrar ni publicar credenciales. El comando exige una administradora activa de acceso total; repetirlo para la misma cuenta es seguro y rechaza reemplazar una titular ya vinculada. El vínculo no se expone por HTTP.

Verificar con cuentas de ensayo que Abril puede retirar otra administradora, que la otra administradora no puede retirar ni a Abril ni a otra administradora y que se revocan las sesiones sin perder historial. Revisar también el listado en computadora y celular. No se ha aplicado este procedimiento en producción.
