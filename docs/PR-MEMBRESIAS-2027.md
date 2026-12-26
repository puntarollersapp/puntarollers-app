# PR Membership · enero 2027
La presentación y las tarjetas de perfil y Tesorería están restringidas a la sesión verificada del director. RollerFeed utiliza una tarjeta de presentación local, sin publicar ni notificar a alumnos. El sistema previo de pagos y acceso continúa intacto.
- Standard: importe personalizado existente, miércoles y un sábado sin cambio de turno.
- Pase Libre: $2.000 UYU, lunes, miércoles y un sábado sin cambio.
- Pase Libre VIP: $2.200 UYU, lunes, miércoles y un sábado con cambio de turno.
- La modalidad es explícita, no se deduce del importe. Se guarda en la mensualidad del período exacto junto al pago mediante un RPC transaccional que reutiliza el registro original. Las escrituras anteriores a enero y las de cualquier sesión distinta del director son rechazadas. Ningún perfil cambia solo por habilitar la pantalla.
- Los importes de planes fijos se protegen también con una restricción de base de datos. Cambiar una modalidad ya acreditada es una operación de conciliación: no cambiar el importe solamente. No se modifican pagos de diciembre, cuponeras, beneficios por deuda, ni turnos automáticamente.
- La bonificación del director no equivale a una nueva membresía: su tarjeta no acreditada está claramente marcada como ejemplo visual.
- Antes del lanzamiento general, confirmar nombres, actualizar el gate de presentación y el permiso de Tesorería para la operadora autorizada, incluyendo el snapshot operacional sin datos adicionales. Validar con cuentas sintéticas los tres tipos y casos PR Kids/particulares antes de mostrar la tarjeta al público. No convertir ni inferir membresías anteriores por importe. Activación general requiere aprobación.
- Pausa: revertir solo la UI y mantener los registros acreditados. El RPC nuevo puede deshabilitarse revocando su ejecución de authenticated; conservar los pagos, no eliminar columnas con datos.
