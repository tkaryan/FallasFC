# Reglas de negocio

Extraídas del plan de desarrollo v1.0. El backend es el único responsable de aplicarlas.

## Roles

Se asignan por equipo: `OWNER`, `ADMIN` y `MEMBER`.

- Solo el propietario elimina el equipo y asigna administradores.
- Propietario y administradores gestionan partidos, destinatarios de pago, asistentes y límites de invitados, confirman pagos y consultan la recaudación completa.
- Todos pueden inscribirse, registrar invitados, subir comprobantes y consultar sus propios pagos.
- Un administrador debe tener cuenta registrada.
- Un jugador puede pertenecer a varios equipos; cada equipo accede solo a sus datos.

## Equipos

- Quien crea un equipo es su propietario.
- Se agrega a alguien por el correo de su cuenta: debe haber ingresado al menos una vez. Todavía no hay invitaciones por enlace.
- El propietario no puede salir del equipo ni cambiar de rol. Transferir la propiedad y eliminar el equipo aún no están disponibles.
- Un administrador puede quitar jugadores, no a otros administradores. Cualquiera, salvo el propietario, puede salir.
- Solo los administradores ven los correos, la configuración y las cuentas de pago.
- Cada administrador registra sus propias cuentas de Yape o Plin. Al quitarlas, o al perder el rol, se desactivan sin borrarse.
- Un jugador ve los datos básicos de otro solo si comparten algún equipo.

## Invitados

- **Registrado:** crea su cuenta desde un enlace y gestiona su propio pago.
- **Dependiente:** lo agrega un jugador, que puede pagar por él. Más adelante puede vincularse a una cuenta.
- Cada invitado ocupa un cupo.
- El límite se hereda del equipo y puede cambiarse por partido.

## Partidos

| Estado   | Puede pasar a                |
| -------- | ---------------------------- |
| Borrador | Abierto                      |
| Abierto  | Completo, Cerrado, Cancelado |
| Completo | Abierto, Cerrado, Cancelado  |
| Cerrado  | Finalizado, Cancelado        |

- Nunca se supera el máximo de participantes, tampoco con inscripciones simultáneas.
- Participación: `CONFIRMED`, `WAITLISTED`, `CANCELLED`, `ATTENDED`, `ABSENT`.
- La inscripción es independiente del pago: se puede reservar cupo sin haber pagado.

## Pagos

- Estados visibles: Pendiente, Revisión y Confirmado. Los motivos y métodos de validación se guardan aparte.
- Para declarar un pago hay que estar registrado.
- El backend calcula el importe: precio individual por el número de participaciones seleccionadas. El cliente no puede modificarlo.
- El importe recibido debe coincidir exactamente; si no, pasa a Revisión.
- Un pago grupal confirma todas sus participaciones en una sola transacción, o ninguna.
- El destinatario se define por partido. Si cambia, los pagos anteriores conservan el suyo.
- Registrar un pago es idempotente y todo cambio económico queda auditado.
- La gestión manual está siempre disponible.
- Nunca se almacenan contraseñas bancarias, PIN ni credenciales de Yape.

## Comprobantes

- PNG, JPG o WebP; hasta 5 MB; una imagen por envío; 3 intentos automáticos por participante y partido.
- Se guardan en almacenamiento privado.
- La IA solo extrae datos; las reglas del backend deciden si se confirma.
- Pasan a Revisión: comprobante ilegible, importe distinto, destinatario incorrecto, fecha incoherente, operación duplicada o fallo del análisis.
- No se envían comprobantes con datos personales a servicios de IA gratuitos: primero OCR local y, si hace falta, una imagen anonimizada.

## Notificaciones

- El cambio de estado y su notificación se guardan en la misma transacción (patrón outbox). Un fallo de envío no afecta al pago.
