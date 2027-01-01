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
- Se agrega a alguien por el correo de su cuenta: debe haber ingresado al menos una vez. Un administrador también puede crear un enlace para incorporar a una persona: sirve una sola vez y vence a los siete días. Deja de servir si quien lo creó pierde el rol.
- El propietario no puede salir del equipo ni cambiar de rol. Puede transferir la propiedad a un integrante, y queda como administrador.
- Solo el propietario elimina el equipo. Sus integrantes pierden el acceso al equipo, a sus partidos, pagos y comprobantes; los registros se conservan en la base.
- Un administrador puede quitar jugadores, no a otros administradores. Cualquiera, salvo el propietario, puede salir.
- Solo los administradores ven los correos, la configuración y las cuentas de pago.
- Cada administrador registra sus propias cuentas de Yape o Plin. Al quitarlas, o al perder el rol, se desactivan sin borrarse.
- Un jugador ve los datos básicos de otro solo si comparten algún equipo.

## Invitados

- **Registrado:** crea su cuenta desde un enlace y gestiona su propio pago.
- **Dependiente:** lo agrega un jugador, que puede pagar por él. Quien lo agregó puede enviarle un enlace personal (vence a los siete días) para que vincule su cuenta a ese cupo, sin duplicarlo.
- Cada invitado ocupa un cupo.
- El límite se hereda del equipo y puede cambiarse por partido.

## Partidos

| Estado     | Puede pasar a                  |
| ---------- | ------------------------------ |
| Borrador   | Abierto                        |
| Abierto    | Completo, Cerrado, Cancelado   |
| Completo   | Abierto, Cerrado, Cancelado    |
| Cerrado    | Abierto, Finalizado, Cancelado |
| Finalizado | Cancelado (no se jugó)         |

- El servidor revisa cada minuto: a la hora de inicio cierra el partido y a la hora de fin lo da por finalizado, y avisa a los jugadores que ya pueden votar al MVP. Un borrador no cambia solo.
- Un partido cerrado puede reabrirse mientras no haya empezado.
- En un partido finalizado, un administrador solo puede ajustar los costos y la cuenta de pago, pasar lista, quitar a quien no fue o marcar que no se jugó.
- El precio por persona es el costo de la cancha entre los cupos, redondeado hacia arriba a S/ 0.10, salvo que se escriba otro.
- Nunca se supera el máximo de participantes, tampoco con inscripciones simultáneas.
- Participación: `CONFIRMED`, `WAITLISTED`, `CANCELLED`, `ATTENDED`, `ABSENT`.
- Para ocupar un cupo con precio hay que enviar la captura del pago (Yape, Plin o transferencia). Se inscribe y se paga en un solo envío, para uno mismo, para sus invitados o para todos juntos. La captura deja el pago en Revisión: no hace falta que esté confirmado.
- No se pide captura en partidos sin costo, si el equipo solo acepta efectivo, a los administradores, al entrar a la lista de espera ni a quien ya pagó y vuelve.
- Quien pasa de la lista de espera a confirmado conserva el cupo y recibe el aviso de enviar su captura.
- Si los cupos se acaban mientras alguien paga, entra a la lista de espera y su pago queda registrado.
- Quien paga en efectivo lo inscribe un administrador como invitado, que luego registra el pago y puede enviarle el enlace para vincular su cuenta.

- El propietario y los administradores crean los partidos. Nacen en borrador y solo ellos los ven hasta publicarlos.
- Abierto y Completo cambian solos según los cupos. Cuando se libera uno, entra el más antiguo de la lista de espera.
- No hay inscripciones en un partido cerrado, cancelado o que ya empezó.
- El cupo no puede quedar por debajo de los confirmados.
- Al salir un jugador, salen con él sus invitados sin cuenta. Los que tienen cuenta se quedan.
- Los integrantes invitan con un enlace que vence al empezar el partido. Quien no es del equipo entra como invitado de quien lo compartió y cuenta para su límite.
- Quien no es del equipo solo ve los partidos en los que está inscrito.
- Desde la hora de inicio, un administrador marca quién asistió (`ATTENDED`) y quién faltó (`ABSENT`), y puede borrar la marca. No cambia cupos ni deudas. No aplica a la lista de espera ni a partidos en borrador o cancelados.

## Formación

- Cada partido tiene un tipo de cancha, de 5 contra 5 a 11 contra 11. Mientras nadie lo elija, se usa el que corresponde a los cupos.
- Solo los administradores ubican a los jugadores; todos los que ven el partido ven la formación. No se cambia en un partido cancelado.
- Solo se ubica a quien tiene cupo. Cada mitad de la cancha es un equipo y no admite más jugadores que el tipo de cancha; el resto queda en la banca.
- Quien sale del partido sale de la formación, y si vuelve empieza en la banca.
- El sorteo reparte al azar, con los arqueros en equipos distintos y cada quien cerca de su posición preferida.

## Goles, asistencias y MVP

- Desde la hora de inicio, cada jugador registra sus propios goles y asistencias (de 0 a 30) y puede corregirlos hasta que cierra la votación. Un administrador puede registrar o corregir los de cualquiera, sin límite de tiempo. Todos los que ven el partido los ven.
- La votación al MVP abre cuando termina el partido y dura 48 horas. Votan quienes jugaron y tienen cuenta: un voto cada uno, que pueden cambiar mientras siga abierta.
- Nadie vota por sí mismo. Se puede votar por un invitado sin cuenta.
- Los ganadores se muestran solo al cerrar. Si hay empate, ganan todos los empatados.
- A quien se marca como ausente no le cuentan sus goles ni su voto.
- Un partido cuenta como jugado si se marcó la asistencia o la persona tiene un gol o una asistencia.
- La tabla del equipo no incluye invitados sin cuenta. Quien vincula su cuenta a un cupo conserva lo registrado en él.

## Carta de jugador

- Muestra el avatar, los totales y seis habilidades de 1 a 5: velocidad, definición, pase, regate, defensa y garra. Son opiniones y no se mezclan con los datos de los partidos.
- La ven la propia persona y quienes comparten algún equipo con ella. A los demás integrantes solo se les cuentan los partidos de los equipos en común.
- Cada quien se pone su puntaje. Un compañero puede estar de acuerdo (pone el mismo) o poner otro, y cambiarlo cuando quiera.
- Desde la primera opinión ajena manda el promedio de los compañeros; el puntaje propio no entra en él.
- No se muestra quién puso qué puntaje, solo cuántos opinaron y cuántos coinciden.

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

- Deben los jugadores con cupo confirmado; la lista de espera no paga.
- Cada quien paga por sí mismo y por los invitados que trajo. Un administrador puede registrar el pago de cualquiera.
- Un pago declarado queda en Revisión hasta que un administrador lo confirma. Puede rechazarlo, y también anular uno confirmado: en ambos casos vuelve a Pendiente y queda en el historial.
- Solo se aceptan los métodos que el equipo habilitó. Todo pago que declara un jugador lleva su captura, salvo en efectivo.
- Quien sale sin haber pagado deja de deber. Un pago ya hecho se conserva y los reembolsos se resuelven fuera de la aplicación.
- El saldo de un partido es lo confirmado menos el costo de la cancha.

## Comprobantes

- PNG, JPG o WebP, reconocidos por su contenido; hasta 5 MB; una imagen por envío y 5 por pago.
- Se guardan en almacenamiento privado. Solo los ven quien pagó y los administradores del equipo.
- Subir un comprobante deja el pago en Revisión, también uno rechazado si nadie más cubrió a esos jugadores.
- Una imagen ya usada en otro pago se marca como comprobante repetido.
- Con IA (equipos con revisión "Con ayuda de IA", partidos creados después): se analizan hasta 3 imágenes por pago, con 3 intentos cada una y un límite diario.
- Por defecto la IA solo sugiere y confirma un administrador. `AI_AUTO_CONFIRM=true` confirma cuando no falla ninguna regla: importe exacto, destinatario de la cuenta del equipo (nombre y, si el comprobante los muestra, los 3 últimos dígitos del celular), operación no usada y fecha entre 7 días antes de declarar y hoy.
- Con un modelo gratuito solo se usan comprobantes ficticios: la anonimización de capturas reales está pendiente.
- La IA solo extrae datos; las reglas del backend deciden si se confirma.
- Pasan a Revisión: comprobante ilegible, importe distinto, destinatario incorrecto, fecha incoherente, operación duplicada o fallo del análisis.
- No se envían comprobantes con datos personales a servicios de IA gratuitos: primero OCR local y, si hace falta, una imagen anonimizada.

## Notificaciones

- El cambio y su aviso se guardan en la misma transacción: nunca existe uno sin el otro.
- Avisos al jugador: inscripción, invitado registrado, pago confirmado o rechazado, comprobante repetido, cupo liberado, partido cancelado y votación al MVP abierta.
- Avisos a administradores: pago por revisar y comprobante repetido.
- Los invitados sin cuenta no reciben avisos; el de cupo liberado llega a quien los invitó.
- Web Push es opcional por dispositivo. Cada aviso de un usuario suscrito se anota en `notification_outbox` dentro de la misma transacción y se envía después: un fallo de envío no afecta al pago.
- El envío se reintenta hasta 5 veces con espera creciente; un aviso de más de 24 h ya no se envía.
- Los avisos se marcan como leídos al verlos. Cada quien puede eliminar los suyos, uno por uno o todos los leídos; la eliminación es definitiva.
- Al cerrar sesión se anula la suscripción del navegador.
