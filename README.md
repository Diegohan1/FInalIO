# Inventario IO — Sistema de Inventario Inteligente con n8n y Telegram

Sistema de inventario inteligente 100% local con automatización low-code (n8n) y alertas push via Telegram.

## Arquitectura

```
┌─────────────────┐     ┌─────────────────┐
│  User Portal    │     │  Admin Portal   │
│ (index.html)    │     │ (index.html)    │
│  - Tailwind CDN │     │  - Tailwind CDN │
│  - Fetch API    │     │  - Fetch API    │
└────────┬────────┘     └────────┬────────┘
         └───────────┬───────────┘
                     ▼
         ┌───────────────────────┐
         │   Express.js API      │
         │   (Node.js 20 LTS)   │
         └───────────┬───────────┘
                     │
         ┌───────────┴───────────┐
         ▼                       ▼
┌─────────────────┐     ┌─────────────────┐
│   PostgreSQL    │     │   n8n (CE)      │
│   4 tablas      │◄────│  Workflows x3   │
└─────────────────┘     │  + Error Trigger│
                        └────────┬────────┘
                                 ▼
                        ┌──────────────┐
                        │ Telegram API │
                        └──────────────┘
```

## Inicio Rápido

### 1. Clonar y configurar

```bash
git clone <repo-url>
cd ProyectoFinal_IO
chmod +x setup.sh
./setup.sh
```

### 2. Configuración manual (alternativa)

```bash
cp .env.example .env
# Editar .env con tus credenciales
cd backend && npm install && cd ..
docker compose up -d --build
```

### 3. Configurar n8n

1. Ir a http://localhost:5678 (admin/admin123)
2. **Crear credenciales de PostgreSQL:** Settings → Credentials → Add Credential → PostgreSQL
   - Host: `postgres`, Port: `5432`, Database: `inventario_db`, User: `postgres`, Password: `postgres`
   - **Nombre: exactamente** `PostgreSQL Inventario`
3. **Crear credenciales de Telegram:** Settings → Credentials → Add Credential → Telegram API
   - Token: el de tu bot de @BotFather
   - **Nombre: exactamente** `Telegram Bot Inventario`
4. **Importar workflows** (en orden): `wf3` → `wf2` → `wf1` → `error-handler`
5. En cada nodo **PostgreSQL** → seleccionar `PostgreSQL Inventario`
6. En cada nodo **Telegram** → seleccionar `Telegram Bot Inventario` y escribir tu Chat ID en el campo `chatId`
7. En nodos **Ejecutar WF2/WF3** → seleccionar el workflow destino del dropdown
8. Activar los 4 workflows

### 4. Configurar Telegram Bot

1. Ir a @BotFather en Telegram y crear un nuevo bot con `/newbot`
2. Copiar el token del bot
3. Obtener tu chat_id (puedes usar @userinfobot)
4. En n8n: Settings → Credentials → Add Credential → Telegram API → pegar el token
5. Escribir tu chat_id en cada nodo Telegram (campo `chatId`) de WF3 y Error Handler

> **Nota:** El `.env` aún necesita `TELEGRAM_BOT_TOKEN` y `TELEGRAM_CHAT_ID` para el backend, pero n8n usa su propia credencial nativa de Telegram.

## URLs de Acceso

| Servicio | URL |
|----------|-----|
| Portal de Usuario | http://localhost:3000/user |
| Portal Administrativo | http://localhost:3000/admin |
| API Productos | http://localhost:3000/api/productos |
| API Compras | http://localhost:3000/api/compras |
| API Reabastecer | http://localhost:3000/api/reabastecer |
| API Logs | http://localhost:3000/api/logs |
| Webhook Stock | http://localhost:3000/api/webhook/stock-update |
| n8n Editor | http://localhost:5678 |
| PostgreSQL | localhost:5432 |

## Endpoints de la API

### Productos
- `GET /api/productos` — Obtener todos los productos
- `GET /api/productos/stats` — Estadísticas del inventario

### Compras
- `POST /api/compras` — Registrar una compra
  ```json
  { "producto_id": 1, "cantidad": 1 }
  ```

### Administración
- `POST /api/reabastecer` — Reabastecer stock (+20 unidades)
  ```json
  { "producto_id": 1, "cantidad": 20 }
  ```
  Header: `X-Role: admin`

### Logs
- `GET /api/logs?tipo=auditoria&limit=50&offset=0` — Logs de auditoría
- `GET /api/logs?tipo=errores&limit=50&offset=0` — Logs de errores

### Webhook
- `POST /api/webhook/stock-update` — Recibir notificaciones de stock

## Workflows n8n

Se incluyen **3 workflows conectados** + **1 Error Handler**, usando **nodos nativos de n8n** (Telegram, PostgreSQL, Webhook, IF, Code, Set, Execute Workflow, Error Trigger). Sin dependencias externas.

### WF1 — Ingesta de Datos (`wf1-ingesta-datos.json`)

```
              POST /webhook/stock-event
                        ↓
              Webhook Stock Event
                   ╱         ╲
          Responder OK    Normalizar Variables
                              ↓
                       Ejecutar WF2 ──→ (llama a WF2)
```

**Nodos nativos:** Webhook, Respond to Webhook, Set, Execute Workflow

Recibe el evento del backend, responde OK inmediatamente, normaliza las variables del producto y despacha el flujo al WF2.

### WF2 — Procesamiento y Reglas de Negocio (`wf2-procesamiento-reglas.json`)

```
Workflow Trigger ← (recibe datos de WF1)
        ↓
  IF Stock <= 5?
   ╱              ╲
TRUE               FALSE
  ↓                  ↓
Formatear Mensaje   Registrar Sin Alerta (PostgreSQL)
  ↓
Ejecutar WF3 ──→ (llama a WF3)
```

**Nodos nativos:** Workflow Trigger, IF, Code, PostgreSQL, Execute Workflow

Evalúa si el stock es crítico. Si sí, formatea el mensaje de alerta y llama al WF3. Si no, registra en auditoría como `SUCCESS_NO_ALERT`.

### WF3 — Notificación Telegram y Auditoría (`wf3-notificacion-telegram.json`)

```
Workflow Trigger ← (recibe datos de WF2)
        ↓
Enviar Alerta Telegram (nodo Telegram nativo, retry 3x/5s)
        ↓
Registrar Auditoría (nodo PostgreSQL nativo → logs_auditoria)
```

**Nodos nativos:** Workflow Trigger, Telegram, PostgreSQL

Envía la alerta al administrador via **nodo nativo Telegram** de n8n (con 3 reintentos y backoff de 5s) y registra la auditoría en la base de datos.

### Error Handler (`error-handler.json`)

```
Error Trigger → Extraer Datos Error (Set) → Registrar Error en BD (PostgreSQL) → Notificar Error Telegram
```

**Nodos nativos:** Error Trigger, Set, PostgreSQL, Telegram

Captura errores de **cualquier** workflow, los inserta en `logs_errores` y notifica por Telegram.

### Credenciales necesarias

Todas las credenciales se crean dentro de n8n (Settings → Credentials):

1. **PostgreSQL Inventario** (tipo: PostgreSQL)
   - Host: `postgres`, Port: `5432`, Database: `inventario_db`, User: `postgres`, Password: `postgres`
2. **Telegram Bot Inventario** (tipo: Telegram API)
   - Token: el de tu bot de @BotFather

### Importar y conectar workflows

1. Ir a http://localhost:5678 (admin/admin123)
2. Crear las **2 credenciales** indicadas arriba
3. **Importar en orden** (WF3 primero para que exista cuando WF2 lo referencie):
   - Workflows → Import from File → `wf3-notificacion-telegram.json` → Guardar
   - Workflows → Import from File → `wf2-procesamiento-reglas.json` → Guardar
   - Workflows → Import from File → `wf1-ingesta-datos.json` → Guardar
   - Workflows → Import from File → `error-handler.json` → Guardar
4. En cada workflow importado:
   - En cada nodo **PostgreSQL** → seleccionar credencial `PostgreSQL Inventario`
   - En cada nodo **Telegram** → seleccionar credencial `Telegram Bot Inventario` → escribir tu Chat ID en el campo `chatId`
   - En WF2, nodo **"Ejecutar WF3"** → seleccionar WF3 del dropdown
   - En WF1, nodo **"Ejecutar WF2"** → seleccionar WF2 del dropdown
5. Activar los 4 workflows (toggle ON)
6. Activar los 4 workflows (toggle ON)

## Estructura del Proyecto

```
ProyectoFinal_IO/
├── backend/
│   ├── config/
│   │   └── db.js
│   ├── controllers/
│   │   └── index.js
│   ├── models/
│   │   ├── Compra.js
│   │   ├── Log.js
│   │   └── Producto.js
│   ├── routes/
│   │   ├── api.js
│   │   └── static.js
│   ├── server.js
│   ├── package.json
│   └── Dockerfile
├── database/
│   ├── schema.sql
│   └── seed.sql
├── frontend/
│   ├── admin/
│   │   └── index.html
│   └── user/
│       └── index.html
├── n8n/
│   └── workflows/
│       ├── wf1-ingesta-datos.json
│       ├── wf2-procesamiento-reglas.json
│       ├── wf3-notificacion-telegram.json
│       └── error-handler.json
├── docker-compose.yml
├── .env.example
├── .gitignore
├── setup.sh
└── README.md
```

## Modelo de Datos

### Tabla `productos`
| Campo | Tipo | Restricciones |
|-------|------|---------------|
| id | SERIAL | PRIMARY KEY |
| nombre | VARCHAR(100) | NOT NULL, UNIQUE |
| visualizador | VARCHAR(50) | NOT NULL |
| precio | DECIMAL(10,2) | NOT NULL, > 0 |
| stock | INT | NOT NULL, >= 0 |

### Tabla `compras`
| Campo | Tipo | Restricciones |
|-------|------|---------------|
| id | SERIAL | PRIMARY KEY |
| producto_id | INT | FK → productos(id) |
| cantidad | INT | NOT NULL, > 0 |
| fecha_compra | TIMESTAMP | DEFAULT NOW() |

### Tabla `logs_auditoria`
| Campo | Tipo | Restricciones |
|-------|------|---------------|
| id | SERIAL | PRIMARY KEY |
| flujo | VARCHAR(50) | NOT NULL |
| nodo_origen | VARCHAR(50) | |
| payload | JSONB | |
| resultado | VARCHAR(20) | NOT NULL |
| creado_en | TIMESTAMP | DEFAULT NOW() |

### Tabla `logs_errores`
| Campo | Tipo | Restricciones |
|-------|------|---------------|
| id | SERIAL | PRIMARY KEY |
| flujo | VARCHAR(50) | NOT NULL |
| nodo_origen | VARCHAR(50) | |
| mensaje_error | TEXT | |
| stack_trace | TEXT | |
| creado_en | TIMESTAMP | DEFAULT NOW() |

## Comandos Útiles

```bash
# Levantar servicios
docker compose up -d --build

# Ver logs
docker compose logs -f app
docker compose logs -f postgres
docker compose logs -f n8n

# Detener servicios
docker compose down

# Reconstruir después de cambios
docker compose up -d --build

# Conectar a PostgreSQL
docker compose exec postgres psql -U postgres -d inventario_db

# Ver estado de contenedores
docker compose ps
```