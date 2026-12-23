# Fallas FC

Aplicación web para organizar partidos de fútbol, gestionar participantes e invitados y controlar pagos por Yape y Plin.

## Inicio rápido

Requisitos: [Bun](https://bun.sh) 1.4.5 o superior y PostgreSQL 16 (local o con Docker).

```sh
bun install
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
docker compose up -d   # base de datos y migraciones
bun dev
```

`bun dev` levanta únicamente el frontend y el backend:

| Servicio | URL                          |
| -------- | ---------------------------- |
| Web      | http://localhost:5173        |
| API      | http://localhost:3000/health |

La base de datos y Supabase se preparan aparte: ver [guía de implementación](docs/implementation-guide.md).

## Comandos

| Comando           | Función                                             |
| ----------------- | --------------------------------------------------- |
| `bun dev`         | Frontend y backend con recarga automática           |
| `bun dev:api`     | Solo el backend                                     |
| `bun dev:web`     | Solo el frontend                                    |
| `bun lint`        | ESLint (`bun lint:fix` corrige lo automatizable)    |
| `bun format`      | Prettier (`bun format:check` solo comprueba)        |
| `bun test`        | Pruebas                                             |
| `bun typecheck`   | TypeScript y Svelte                                 |
| `bun run build`   | Compilación de producción (`bun build` es otro CLI) |
| `bun db:generate` | Genera la migración SQL desde el esquema            |
| `bun db:migrate`  | Aplica las migraciones pendientes                   |
| `bun db:seed`     | Crea un equipo ficticio para desarrollo             |

## Documentación

- [Guía de implementación](docs/implementation-guide.md)
- [Arquitectura](docs/architecture.md)
- [Reglas de negocio](docs/business-rules.md)
- [Base de datos](docs/database.md)
- Convenciones para asistentes de código: [CLAUDE.md](CLAUDE.md)
