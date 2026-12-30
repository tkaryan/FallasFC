# Base de datos

PostgreSQL 16 con Drizzle ORM. El esquema de `packages/database/src/schema/` es la fuente de verdad.

## Flujo de cambios

1. Editar o crear la tabla en `src/schema/` (un archivo por tabla) y exportarla en `src/schema/index.ts`.
2. `bun db:generate` para crear la migración en `packages/database/migrations/`.
3. Revisar el SQL generado.
4. `bun db:migrate` para aplicarlo.
5. Versionar el esquema y la migración juntos.

No se edita una migración ya aplicada ni se usa `drizzle-kit push` en producción.

## Convenciones

- Nombres en `snake_case` en la base y `camelCase` en TypeScript; Drizzle convierte automáticamente (`casing: 'snake_case'`).
- Fechas en `timestamptz`, almacenadas en UTC.
- Importes en `numeric(12,2)`. En TypeScript, centavos enteros o aritmética decimal; nunca coma flotante.
- Moneda predeterminada: `PEN`.
- Operaciones relacionadas, dentro de una transacción.
- Los enumerados salen de `packages/contracts/src/enums.ts`, compartidos con la web y la API.

## Seguridad a nivel de fila (RLS)

**Toda tabla debe llamar a `.enableRLS()`.** Supabase publica el esquema `public` por REST y la clave que lo permite viaja en el navegador: sin RLS, cualquiera podría leer o modificar los datos sin pasar por la API.

No se definen políticas, así que ese acceso queda denegado por completo. La API no se ve afectada porque se conecta como dueña de las tablas. Una prueba (`schema.test.ts`) falla si alguna tabla no lo tiene.

## Reglas garantizadas por la base

- Un solo `OWNER` por equipo.
- Un jugador aparece una sola vez en cada equipo y en cada partido.
- La cuenta receptora de un partido pertenece al mismo equipo.
- Un pago confirmado tiene método y fecha de validación; si fue manual, también responsable.
- Dos pagos confirmados del mismo medio no comparten número de operación.
- Reintentar un pago con la misma clave de idempotencia no crea otro.

El límite de cupos y de invitados se comprobará en el backend (fase 3).

## Tablas

Todas existen salvo `payment_events`, prevista para la V1.1.

| Tabla                 | Responsabilidad                   |
| --------------------- | --------------------------------- |
| `users`               | Cuenta vinculada a Supabase Auth  |
| `players`             | Información deportiva y personal  |
| `teams`               | Equipos                           |
| `team_members`        | Integrantes y roles               |
| `team_settings`       | Configuración del equipo          |
| `matches`             | Partidos                          |
| `match_participants`  | Participantes e invitados         |
| `invitations`         | Enlaces de invitación             |
| `match_stats`         | Goles y asistencias por partido   |
| `mvp_votes`           | Votos al MVP                      |
| `skill_ratings`       | Puntajes de habilidades, de 1 a 5 |
| `payment_accounts`    | Cuentas receptoras                |
| `payments`            | Pagos                             |
| `payment_allocations` | Distribución de importes          |
| `payment_receipts`    | Comprobantes                      |
| `payment_history`     | Auditoría de pagos                |
| `notifications`       | Notificaciones internas           |
| `notification_outbox` | Entregas pendientes               |
| `push_subscriptions`  | Suscripciones Web Push            |
| `payment_events`      | Integraciones bancarias (V1.1)    |
