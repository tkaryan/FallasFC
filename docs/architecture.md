# Arquitectura

Monolito modular con principios hexagonales, en un monorepo de Bun.

```text
apps/
  api/                 Hono
    src/
      config/          Variables de entorno validadas
      middleware/      Errores y aspectos transversales
      modules/         Un directorio por dominio de negocio
      app.ts           Composición de rutas; exporta AppType (Hono RPC)
      server.ts        Arranque: crea dependencias reales y abre el puerto
  web/                 SvelteKit
    src/
      env.ts           Declaración de variables de entorno
      lib/api/         Cliente tipado de la API
      lib/features/    Una carpeta por funcionalidad
      routes/          Páginas: solo composición
packages/
  contracts/           Esquemas Zod compartidos entre web y API
  database/            Esquema Drizzle, cliente y migraciones
infrastructure/docker/ Imágenes de producción
```

## Módulos de la API

`health` (estado), `auth` (identidad), `players` (perfil), `teams` (equipos y permisos), `stats` (goles, asistencias, MVP y carta de jugador), `matches` (partidos, inscripciones e invitaciones) `payments` (deudas, pagos, comprobantes y auditoría) y `notifications` (avisos y envío Web Push: la API procesa la cola cada 10 s y solo envía a los servicios push de los navegadores conocidos). Los comprobantes se guardan tras la interfaz `ReceiptStorage`: en disco (`local`) o en un bucket privado de Supabase (`supabase`), y solo se descargan a través de la API. La lectura con IA está tras la interfaz `ReceiptAnalyzer` (hoy, OpenRouter): la API analiza en segundo plano, un comprobante cada vez, valida la respuesta con Zod y las reglas del backend deciden. `players` sirve de referencia:

```text
modules/players/
  routes/         HTTP: traduce peticiones y respuestas
  services/       Lógica de negocio
  repositories/   Acceso a datos
  index.ts        Única API pública del módulo
```

- Las dependencias se reciben por parámetro (`createProfileService(repository)`). `server.ts` conecta las reales; las pruebas inyectan sustitutos.
- Un módulo solo puede importar el `index.ts` de otro. ESLint rechaza lo contrario.
- Las rutas se encadenan en `app.ts`: Hono RPC infiere de ahí los tipos del cliente web.
- Las rutas de negocio irán bajo `/api/v1`. `/health` queda fuera por ser de infraestructura.
- Los errores esperados se lanzan con `ApiException` y se responden como `{ "error": { "code", "message" } }` (`apiErrorSchema`).

## Autenticación y permisos

```mermaid
sequenceDiagram
    participant W as Web
    participant S as Supabase Auth
    participant A as API
    W->>S: Correo y contraseña
    S-->>W: Token firmado
    W->>A: GET /api/v1/me (Bearer)
    A->>S: Claves públicas (en caché)
    A->>A: Verifica firma, vencimiento y rol
    A-->>W: Perfil (se crea la primera vez)
```

- La web usa Supabase solo para identificar al usuario. Los datos pasan siempre por la API.
- `requireAuth` exige un token válido y expone `c.var.identity`. Responde 401 si no lo es y 503 si no se pudo comprobar.
- `requireTeamRole('ADMIN')` exige ese rol, o uno superior, en el equipo de `:teamId` y expone `c.var.team`. Va siempre después de `requireAuth`.
- Un equipo ajeno responde 404, igual que uno inexistente, para no revelar cuáles existen.
- Las protecciones de rutas en la web son solo comodidad: quien protege los datos es la API.
- Supabase es el dueño del correo. La copia en `users` se actualiza cuando cambia.

## Cupos y concurrencia

Todo cambio de inscripciones pasa por `MatchRepository.locked`, que abre una transacción y bloquea la fila del partido (`SELECT … FOR UPDATE`). Así dos inscripciones simultáneas no superan el cupo ni el límite de invitados.

Los pagos bloquean esa misma fila (`PaymentRepository.locked`), así los cupos no cambian mientras se registra dinero. Los importes se suman en céntimos.

El token de una invitación va después de `#` en el enlace y en el cuerpo de las peticiones, para que no quede en los registros del servidor.

## Comunicación entre web y API

El navegador llama directamente a la API en `PUBLIC_API_URL`; la API autoriza los orígenes de `WEB_ORIGINS` mediante CORS. Ambos valores se leen al arrancar, así que una misma imagen sirve para varios entornos.

## Decisiones

| Decisión                                                    | Motivo                                                                                                                         |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Bun como runtime, gestor de paquetes y ejecutor de pruebas  | Sustituye a Node.js, pnpm y Vitest del plan v1.0. `CLAUDE.md` lo fija para todo el equipo.                                     |
| Cliente PostgreSQL integrado en Bun (`drizzle-orm/bun-sql`) | Evita una dependencia. Está aislado en `packages/database/src/client.ts`.                                                      |
| TypeScript 6.0                                              | `typescript-eslint` aún no admite TypeScript 7.                                                                                |
| Sin `packages/config`                                       | La configuración común cabe en la raíz; se creará si hace falta.                                                               |
| Sesión en el navegador, no en cookies                       | La API es un servicio aparte que recibe un token; evita una dependencia. Las páginas privadas no se renderizan en el servidor. |
| shadcn-svelte y Playwright pendientes                       | Se incorporan en la fase que los usa.                                                                                          |
