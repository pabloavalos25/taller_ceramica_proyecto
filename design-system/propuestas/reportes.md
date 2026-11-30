# Propuesta: reportes

Design system revision: 2.
Decision: yes (2026-11-30).
Approval: approved (2026-11-30, by user; botón corregido).
Preview: rendered (2026-11-30): `../previews/reportes-escritorio.png` a 1440 × 900 y `../previews/reportes-angosto.png` a 500 × 844; revisar manualmente también a 390 × 844.
Visual verify: differences (2026-11-30). Capturas de implementación con datos de prueba inspeccionadas a 1440 × 900 y 500 × 844: `../previews/reportes-verificado-escritorio.png` y `../previews/reportes-verificado-angosto.png`. La estructura y el botón coinciden; el fondo conserva el mármol del panel existente y el menú de Reportes aparece después de Configuración. La captura angosta muestra el menú móvil y la parte superior del formulario; falta revisar el botón desplazándose, probar el menú abierto y verificar a 390 × 844. Los estados de envío/error se probaron automáticamente a nivel de API, pero no se inspeccionaron visualmente. No se verificaron la consola ni las solicitudes de red del navegador.

La sección permite a administradores y profesores enviar problemas o sugerencias, con asunto y descripción, directamente al correo de la persona desarrolladora. El formulario mostrado es ilustrativo y no envía mensajes. La confirmación mostrada al pulsar el botón es solo un ejemplo. Falta configurar un servicio de correo transaccional para hacer los envíos automáticos.

El botón toma como referencia el CSS de Uiverse.io atribuido por el usuario a JaydipPrajapati1910: degradado oscuro, borde multicolor animado y resplandor, con respeto por movimiento reducido.
