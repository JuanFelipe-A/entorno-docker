# Servidor de Aplicaciones Bajo Estrés

**Mini-proyecto — Sistemas Operativos**  
Universidad del Valle · Sede Tuluá · Ingeniería de Sistemas  
Estudiante: Juan Felipe Aristizábal · Código: 2459364

---

## Descripción

Entorno de servidor multicapa desplegado con Docker Compose que replica una arquitectura de producción moderna. El proyecto implementa una aplicación web de estrés con cuatro mecanismos de carga controlada sobre un servidor Next.js y una base de datos PostgreSQL, con el objetivo de observar y analizar el comportamiento del sistema operativo (Ubuntu) bajo condiciones de saturación de recursos.

### Servicios del entorno

| Servicio | Tecnología | Puerto |
|----------|-----------|--------|
| Servidor web | Nginx | 8080 |
| API Node.js | Express | 3000 |
| Dashboard de estrés | Next.js 14 | 4000 |
| Base de datos | PostgreSQL 16 | 5432 |
| Panel de administración BD | pgAdmin 4 | 5050 |
| Entorno de análisis IA | Jupyter Lab + PyTorch | 8888 |

---

## Mecanismos de Estrés

El dashboard en `http://localhost:4000` expone cuatro mecanismos de generación de carga, cada uno diseñado para saturar un recurso diferente del sistema operativo:

### Mecanismo 1 — HTTP Flood
Inyección masiva de peticiones HTTP concurrentes al servidor Next.js/Nginx. Configurable en número de peticiones (50–2000) y nivel de concurrencia (1–100). Satura el event loop de Node.js y los workers del servidor web.

**Métrica observable:** CPU% del proceso `node` en htop, conexiones en `pg_stat_activity`.

### Mecanismo 2 — Query Flood
Ejecución concurrente de consultas SQL pesadas con JOIN entre `stress_log` y `stress_categories`, agrupamiento por categoría y cálculo de funciones de agregación (COUNT, AVG, STDDEV, MIN, MAX, SUM). Maximiza el uso de CPU del proceso `postgres`.

**Métrica observable:** CPU% de postgres en htop, filas con estado `active` en `pg_stat_activity`.

### Mecanismo 3 — Insert Flood
Inserción masiva en lotes (batch INSERT) de hasta 50,000 filas por query hacia la tabla `stress_log`. Tres niveles de complejidad (low, medium, high). Estresa el sistema de escritura al WAL (Write-Ahead Log) de PostgreSQL y el I/O de disco.

**Métrica observable:** I/O wait en `iostat`, escrituras en `docker stats` (BLOCK I/O).

### Mecanismo 4 — Lock Contention
Transacciones concurrentes que intentan bloquear las mismas filas (ids 1–5) mediante `SELECT FOR UPDATE`. Solo una transacción obtiene el lock; las demás quedan en estado `lock wait` durante el tiempo de hold configurado (500–5000ms).

**Métrica observable:** Estado `lock wait` en `pg_stat_activity`, entradas en `pg_locks WHERE NOT granted`.

---

## Requisitos Previos

- Docker Desktop instalado y corriendo
- Git
- Al menos 8 GB de RAM libre
- macOS con Apple Silicon o Intel (adaptado para macOS — no requiere WSL2)

---

## Instalación y Ejecución

### 1. Clonar el repositorio

```bash
git clone https://github.com/JuanFelipe-A/entorno-docker.git
cd entorno-docker
```

### 2. Crear el archivo de variables de entorno

```bash
cp .env.example .env
```

Editar `.env` con las credenciales deseadas:

```env
POSTGRES_DB=entorno_db
POSTGRES_USER=admin
POSTGRES_PASSWORD=admin123
PGADMIN_EMAIL=admin@admin.com
PGADMIN_PASSWORD=admin123
```

### 3. Construir y levantar los contenedores

```bash
docker compose up --build
```

El primer build tarda aproximadamente 3–5 minutos mientras descarga las imágenes base e instala las dependencias de Next.js.

### 4. Aplicar la migración de base de datos

Una vez que todos los contenedores estén corriendo, ejecutar:

```bash
cat postgres/migration_add_categories.sql | docker exec -i entorno-docker-postgres-1 psql -U admin -d entorno_db
```

Esto crea la tabla `stress_categories` con 20 categorías de prueba y agrega la columna `category_id` a `stress_log` para habilitar los JOINs del Query Flood.

### 5. Acceder a los servicios

| Servicio | URL | Credenciales |
|----------|-----|-------------|
| Dashboard de estrés | http://localhost:4000 | — |
| Nginx | http://localhost:8080 | — |
| API Node.js | http://localhost:3000 | — |
| pgAdmin | http://localhost:5050 | admin@admin.com / admin123 |
| Jupyter Lab | http://localhost:8888 | Token: docker123 |

---

## Uso del Dashboard

1. Abrir `http://localhost:4000`
2. Ajustar los parámetros de cada mecanismo con los sliders
3. Presionar el botón correspondiente para lanzar el stress
4. Monitorear en tiempo real: conexiones PG activas, historial de latencia y log de actividad

### Monitoreo recomendado durante el stress

```bash
# Terminal 1 — estadísticas de contenedores
docker stats

# Terminal 2 — vmstat dentro del contenedor
docker exec -it entorno-docker-postgres-1 sh -c "vmstat 2 30"

# Terminal 3 — iostat dentro del contenedor
docker exec -it entorno-docker-postgres-1 sh -c "iostat -xz 2 10"

# Terminal 4 — htop dentro del contenedor
docker exec -it entorno-docker-nextjs-1 sh -c "apk add --no-cache htop && htop"
```

### Verificar bloqueos durante Lock Contention (en pgAdmin)

```sql
-- Bloqueos no concedidos
SELECT pid, relation::regclass, mode, granted
FROM pg_locks WHERE NOT granted;

-- Queries activas con duración
SELECT pid, now() - query_start AS duration, state, left(query, 80)
FROM pg_stat_activity WHERE state != 'idle' ORDER BY duration DESC;
```

---

## Estructura del Proyecto

```
entorno-docker/
├── docker-compose.yml          # Orquestación de 6 servicios
├── .env                        # Variables de entorno (no en repo)
├── .env.example                # Plantilla de variables
├── nginx/
│   ├── nginx.conf              # Configuración del proxy
│   └── html/index.html         # Página de prueba
├── nodejs/
│   ├── Dockerfile
│   ├── package.json
│   └── src/index.js            # API Express
├── nextjs/                     # Dashboard de estrés
│   ├── Dockerfile
│   ├── package.json
│   ├── next.config.js
│   └── app/
│       ├── layout.js
│       ├── page.js             # Dashboard principal (4 mecanismos)
│       └── api/
│           ├── stress/         # HTTP Flood
│           ├── db-stress/      # Insert Flood
│           ├── query-flood/    # Query Flood (JOIN + GROUP BY)
│           ├── lock-contention/ # Lock Contention (SELECT FOR UPDATE)
│           └── metrics/        # Métricas en tiempo real de PostgreSQL
├── postgres/
│   ├── init.sql                # Tablas iniciales (stress_log, stress_runs)
│   └── migration_add_categories.sql  # Tabla stress_categories para JOINs
└── jupyter/
    └── Dockerfile              # Jupyter con PyTorch y psutil
```

---

## Detener el entorno

```bash
docker compose down
```

Para detener y eliminar todos los volúmenes (borra los datos de PostgreSQL):

```bash
docker compose down -v
```

---

## Tecnologías utilizadas

- **Docker / Docker Compose** — contenerización y orquestación
- **Next.js 14** — dashboard de estrés (App Router, JavaScript)
- **PostgreSQL 16** — base de datos relacional
- **Nginx** — servidor web y proxy inverso
- **Express.js** — API auxiliar Node.js
- **Jupyter Lab + PyTorch** — entrenamiento de modelo de IA para estrés de CPU/RAM
- **pnpm** — gestor de paquetes Node.js
- **pg** — driver nativo de PostgreSQL para Node.js

---

*Universidad del Valle · Ingeniería de Sistemas · Sistemas Operativos · 2026-1*
