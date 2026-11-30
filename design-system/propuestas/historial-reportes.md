# Historial de reportes

Design system revision: 2.
Decision: yes (2026-11-30).
Approval: approved (2026-11-30, by user).
Preview: rendered (2026-11-30), vista detallada a 1440 × 900 y 500 × 844 en `../previews/historial-reportes-escritorio.png` y `../previews/historial-reportes-angosto.png`; revisar manualmente a 390 × 844 y el formulario completo en `historial-reportes.html`.
Visual verify: differences (2026-11-30). Capturas de la implementación con datos ficticios inspeccionadas a 1440 × 1600 y 500 × 1800: `../previews/historial-reportes-verificado-escritorio.png` y `../previews/historial-reportes-verificado-angosto.png`. El historial y formulario conservan la estructura aprobada; se muestran controles de paginación y se conserva el fondo de mármol ya existente. No se inspeccionaron visualmente el detalle abierto ni el estado vacío en la implementación, ni se verificaron consola y red; revisar esos estados y 390 × 844 manualmente.

La propuesta agrega «Mis reportes enviados» dentro de Reportes. Cada persona ve únicamente los reportes de su cuenta, con asunto, tipo, sección, fecha y detalle desplegable. Se suma al formulario la sección afectada y el correo incluirá usuario, tipo, sección y descripción, tal como pidió el usuario. Incluye un ejemplo de lista vacía. Los datos son ficticios y los controles no envían información. Los reportes anteriores no se guardaron en la aplicación y no aparecerán automáticamente.
