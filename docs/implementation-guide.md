# Guía de implementación

## 1. Preparar el entorno

1. Instalar Bun 1.4.5 o superior.
2. En la raíz, ejecutar `bun install`.
3. Copiar `.env.example` a `.env` en `apps/api` y en `apps/web`. `.env.local` tiene prioridad sobre `.env` y ninguno se versiona.

## 2. Base de datos

### Opción A: Docker (recomendada)

```sh
docker compose up -d
```

Levanta PostgreSQL y aplica las migraciones. El servicio `migrate` termina al acabar: es normal verlo detenido (`Exited (0)`). Tras añadir una migración, basta repetir el comando. La primera vez construye una imagen y tarda más.

Publica PostgreSQL en el puerto `5433`, que es el que trae `.env.example`, para no chocar con una instalación local.

En Windows con Docker dentro de WSL, ejecutarlo desde la terminal de Ubuntu, en `/mnt/c/<ruta del proyecto>`. `bun dev` sigue corriendo en Windows. La base se detiene si WSL se apaga, así que conviene dejar esa terminal abierta.

### Opción B: PostgreSQL instalado en la máquina

Crear el usuario y la base con `psql` o pgAdmin, como administrador:

```sql
CREATE ROLE fallas LOGIN PASSWORD 'elige-una-clave';
CREATE DATABASE fallas_fc OWNER fallas;
```

Ajustar `DATABASE_URL` en `apps/api/.env`, con el puerto `5432`:

```env
DATABASE_URL=postgres://fallas:elige-una-clave@localhost:5432/fallas_fc
```

Y crear las tablas con `bun db:migrate`.

### Datos de prueba

```sh
bun db:seed
```

Opcional: crea un equipo ficticio con un partido. Con `bun db:seed tu@correo.com` añade tu cuenta como administradora, si ya ingresaste una vez.

## 3. Supabase Auth

1. Crear un proyecto en [supabase.com](https://supabase.com).
2. Copiar la URL del proyecto y la clave **publicable** (_publishable_). La clave secreta solo hace falta para guardar comprobantes en Supabase (ver más abajo).
3. Completar los `.env`:

   | Archivo         | Variables                                                |
   | --------------- | -------------------------------------------------------- |
   | `apps/api/.env` | `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`               |
   | `apps/web/.env` | `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_PUBLISHABLE_KEY` |

4. En la configuración de URL de Authentication, indicar `http://localhost:5173` como _Site URL_ y añadir `http://localhost:5173/**` a las _Redirect URLs_. Sin esto, los enlaces de los correos no vuelven a la aplicación.
5. En el proveedor _Email_, fijar en 8 la longitud mínima de contraseña, igual que el formulario.

El correo incluido en Supabase tiene un límite muy bajo de envíos: sirve para desarrollar, pero producción necesita un SMTP propio.

**Comprobantes.** Por defecto se guardan en disco (`apps/api/.data/receipts`; en Docker, el volumen `receipts`). Para usar Supabase Storage, crear un bucket **privado** llamado `receipts` y definir en `apps/api/.env` `RECEIPT_STORAGE=supabase` y `SUPABASE_SECRET_KEY`. Esa clave salta todas las reglas de acceso: nunca va en `apps/web` ni en el repositorio.

**Lectura con IA (opcional).** En `apps/api/.env`:

```dotenv
AI_PROVIDER=openrouter
AI_MODEL=google/gemma-4-31b-it:free
OPENROUTER_API_KEY=tu_clave
AI_TEST_DATA_ONLY=true
```

Probar el modelo con un comprobante ficticio:

```bash
bun run --cwd apps/api ai:check test-receipts/yape-ficticio.png
```

Después, en la configuración del equipo, elegir "Con ayuda de IA" y crear un partido nuevo. Para cambiar de modelo basta con `AI_MODEL` (cualquiera de OpenRouter que acepte imágenes). Un modelo gratuito puede guardar lo que recibe: nunca usar con él comprobantes reales.

**Lectura local (sin internet).** Alternativa a la anterior para la pantalla "¡Yapeaste!". Crear el entorno de `experiments/receipt-ocr` (ver su README) y definir en `apps/api/.env`:

```dotenv
AI_PROVIDER=local
OCR_PYTHON=../../experiments/receipt-ocr/.venv/Scripts/python.exe
OCR_SCRIPT=../../experiments/receipt-ocr/receipt_ocr.py
```

En Linux o macOS el ejecutable es `.venv/bin/python`. La imagen de Docker de la API no incluye Python: en contenedores este modo todavía no funciona.

**Web Push.** Generar un par de claves con `bun run --cwd apps/api web-push generate-vapid-keys` y definir en `apps/api/.env` `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` y `VAPID_SUBJECT` (`mailto:` o `https:`). Sin ellas, los avisos solo se ven dentro de la aplicación. En producción necesita HTTPS; en iPhone, además, la aplicación instalada (fase 7).

La base de datos puede seguir siendo la local. Para usar la de Supabase, poner en `DATABASE_URL` la cadena de conexión del _Session pooler_.

## 4. Ejecutar

```sh
bun dev
```

Abrir http://localhost:5173. En http://localhost:5173/status se comprueba si la API y la base de datos responden.

### Todo en contenedores

```sh
docker compose --profile app up --build
```

Aplica las migraciones y levanta base de datos, API y web en los mismos puertos. Lee `SUPABASE_URL` y `SUPABASE_PUBLISHABLE_KEY` de un `.env` en la raíz. No puede ejecutarse a la vez que `bun dev`.

### Publicación temporal (Cloudflare)

Para que otros la prueben desde su celular, con la base levantada y `bun dev` detenido:

```powershell
.\scripts\publish-tunnel.ps1
```

Aplica las migraciones, compila la web y abre dos Quick Tunnels. No escribe en los `.env`. Falta un paso manual: poner la dirección que imprime en Supabase (Authentication → URL Configuration). La dirección cambia en cada ejecución y la app solo responde mientras el equipo esté encendido. Los comprobantes se leen con el OCR local (o ninguno), nunca con un modelo en la nube. No sustituye a un despliegue.

## 5. Añadir una funcionalidad

1. **Contrato:** esquema Zod en `packages/contracts/src`, exportado en su `index.ts`.
2. **Datos:** tabla y migración, según [database.md](database.md).
3. **Módulo:** `apps/api/src/modules/<dominio>` con la forma de `players`. Primero el servicio y sus pruebas; después repositorio y rutas.
4. **Registro:** encadenar la ruta en `app.ts` y conectar las dependencias en `server.ts`.
5. **Web:** `apps/web/src/lib/features/<funcionalidad>`, con el cliente de `#lib/api/client.js` y TanStack Query. Cubrir carga, error, vacío y reintento. Los formularios usan `createForm` y el componente `Form`.
6. **Verificación:** `bun lint`, `bun test`, `bun typecheck` y, si cambian dependencias o configuración, `bun run build`.

### Pruebas

- `*.test.ts` junto al código, sin red ni base de datos.
- `*.integration.test.ts` usa la base indicada en `TEST_DATABASE_URL` y se omite si no está definida. Debe ser una base dedicada y con las migraciones aplicadas.

## 6. Fases

Una rama por fase, desde `main`.

| Fase | Rama                                  | Entregable                                        | Estado   |
| ---- | ------------------------------------- | ------------------------------------------------- | -------- |
| 0    | `chore/project-setup`                 | Front y back conectados a la base de datos        | Lista    |
| 1    | `feat/auth-database-foundation`       | Usuarios con perfil y acceso protegido            | Lista    |
| 2    | `feat/team-management`                | Equipo administrable                              | Lista    |
| 3    | `feat/match-management`               | Coordinar un partido real                         | Lista    |
| 4    | `feat/payment-management`             | Control manual de pagos                           | Lista    |
| 5    | `feat/payment-receipts-notifications` | Comprobantes y notificaciones sin IA              | Lista    |
| 6    | `feat/ai-receipt-validation`          | Validación automática con revisión de excepciones | En curso |
| 7    | `feat/pwa-production`                 | Fallas FC v1.0                                    | En curso |
