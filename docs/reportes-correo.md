# Configuración de reportes por correo

La sección está habilitada para administradores y profesores con sesión activa y contraseña actualizada. Cada cuenta puede intentar enviar hasta cinco reportes por hora; el límite se registra en la base y es común a todas las instancias. Los reportes se envían como texto y se guardan para que cada cuenta consulte los suyos; el historial muestra solo los envíos aceptados por el proveedor. Los reportes anteriores a esta función no se guardaron en la aplicación. El formulario mantiene el mensaje si el envío falla.

Antes de habilitar la función en un entorno, aplicar las migraciones `028_report_rate_limit.sql` y `029_report_history.sql` mediante el migrador del proyecto. Configurar exclusivamente en las variables de entorno del servidor:

- `RESEND_API_KEY`: clave de API de Resend con permiso de envío. No subirla al repositorio ni pegarla en mensajes.
- `REPORTS_FROM_EMAIL`: remitente admitido por Resend, de un dominio verificado o su remitente de pruebas si el destinatario está autorizado.
- `REPORTS_TO_EMAIL`: correo de destino indicado por el usuario.

Después de configurar y desplegar, hacer una prueba autorizada desde una cuenta administrativa y confirmar que el mensaje llegó al buzón, incluyendo asunto, tipo, descripción y nombre de quien lo envió. La aceptación de Resend no garantiza por sí sola la entrega final. Si falta configuración o Resend devuelve un error, la aplicación muestra un aviso y no confirma el envío.

Resend limita el remitente de pruebas a destinatarios autorizados de la cuenta. Para enviar desde un dominio propio puede ser necesario verificarlo: https://resend.com/docs/knowledge-base/403-error-resend-dev-domain.
