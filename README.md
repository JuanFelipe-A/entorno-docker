# 🐳 Entorno Docker — Taller Sistemas Operativos

Entorno de desarrollo con 5 servicios integrados y orquestados mediante Docker Compose, desplegado en macOS con Apple Silicon.

> **Nota:** El taller originalmente especifica WSL2 (exclusivo de Windows). En macOS, Docker Desktop reemplaza completamente a WSL2, ofreciendo el mismo entorno de contenedores de forma nativa. Los conceptos, comandos y resultados son idénticos.

---

## 📋 Descripción del proyecto

Este proyecto configura un entorno de desarrollo controlado basado en contenedores Docker que integra los siguientes servicios:

- **Nginx** — Servidor web con proxy reverso hacia la API
- **Node.js + Express** — Servidor de aplicaciones con API REST
- **PostgreSQL** — Base de datos relacional con persistencia de datos
- **pgAdmin 4** — Interfaz gráfica de administración para PostgreSQL
- **Jupyter Lab** — Entorno de notebooks Python con acceso a la base de datos

---

## 🏗 Arquitectura del entorno

```
┌─────────────────────────────────────────────────────┐
│                     HOST (macOS)                     │
│                                                      │
│  localhost:8080   localhost:3000   localhost:5050    │
│       │                │                │           │
└───────┼────────────────┼────────────────┼───────────┘
        │                │                │
┌───────▼────────────────▼────────────────▼───────────┐
│                  red-entorno (bridge)                │
│                                                      │
│  ┌──────────┐   ┌──────────┐   ┌──────────────────┐ │
│  │  nginx   │──▶│  nodejs  │──▶│    postgres       │ │
│  │ :80      │   │ :3000    │   │    :5432          │ │
│  └──────────┘   └──────────┘   └──────────────────┘ │
│                                        │             │
│  ┌──────────┐   ┌──────────┐           │             │
│  │ pgadmin  │──▶│ postgres │◀──────────┘             │
│  │ :80      │   │          │                         │
│  └──────────┘   └──────────┘                         │
│                                                      │
│  ┌──────────┐                                        │
│  │ jupyter  │   localhost:8888                       │
│  │ :8888    │                                        │
│  └──────────┘                                        │
└─────────────────────────────────────────────────────┘
```

Todos los servicios se comunican a través de una red interna Docker (`red-entorno`). Los datos de PostgreSQL y Jupyter se persisten mediante volúmenes Docker.

---

## ✅ Requisitos previos

- macOS 12 (Monterey) o superior
- Apple Silicon (M1/M2/M3) o Intel
- 8 GB RAM mínimo (16 GB recomendado)
- 20 GB de espacio libre en disco
- Conexión a internet (primera ejecución descarga imágenes)

### Herramientas necesarias

| Herramienta | Versión usada | Instalación |
|-------------|--------------|-------------|
| Docker Desktop | 26.x+ | [docker.com](https://www.docker.com/products/docker-desktop/) |
| Docker Compose | v2.x+ | Incluido con Docker Desktop |
| Git | 2.x+ | `brew install git` |

---

## 🚀 Pasos de instalación

### 1. Clonar el repositorio

```bash
git clone https://github.com/TU_USUARIO/entorno-docker.git
cd entorno-docker
```

### 2. Configurar variables de entorno

Crea el archivo `.env` en la raíz del proyecto:

```bash
POSTGRES_DB=entorno_db
POSTGRES_USER=admin
POSTGRES_PASSWORD=admin123
PGADMIN_EMAIL=admin@admin.com
PGADMIN_PASSWORD=admin123
```

> ⚠️ El archivo `.env` está en `.gitignore` y no se sube al repositorio por seguridad.

### 3. Construir y levantar los servicios

```bash
docker compose up -d --build
```

Este comando construye las imágenes personalizadas (Node.js y Jupyter) y descarga las imágenes oficiales (Nginx, PostgreSQL, pgAdmin).

### 4. Verificar que todo está corriendo

```bash
docker compose ps
```

Todos los servicios deben aparecer con estado `running`.

---

## 🌐 Acceso a los servicios

| Servicio | URL | Credenciales |
|----------|-----|-------------|
| Nginx (web) | http://localhost:8080 | — |
| API Node.js | http://localhost:3000/status | — |
| API → BD | http://localhost:3000/db | — |
| pgAdmin 4 | http://localhost:5050 | admin@admin.com / admin123 |
| Jupyter Lab | http://localhost:8888 | Token: `docker123` |

### Conectar pgAdmin a PostgreSQL

1. Entrar a http://localhost:5050
2. Click derecho en **Servers → Register → Server**
3. **General:** Name = `PostgreSQL Docker`
4. **Connection:** Host = `postgres`, Port = `5432`, User = `admin`, Password = `admin123`
5. Click **Save**

> El host es `postgres` (nombre del servicio en la red Docker), **no** `localhost`.

---

## 📁 Estructura del proyecto

```
entorno-docker/
├── nginx/
│   ├── nginx.conf          # Configuración del servidor y proxy
│   └── html/
│       └── index.html      # Página de prueba
├── nodejs/
│   ├── Dockerfile
│   ├── package.json
│   └── src/
│       └── index.js        # API Express con endpoints de prueba
├── jupyter/
│   └── Dockerfile
├── docker-compose.yml      # Orquestación de los 5 servicios
├── .env                    # Variables de entorno (no en repo)
├── .gitignore
└── README.md
```

---

## 🛠 Comandos utilizados

### Docker Compose

```bash
# Construir y levantar todos los servicios
docker compose up -d --build

# Ver estado de los contenedores
docker compose ps

# Ver logs en tiempo real
docker compose logs -f

# Ver logs de un servicio específico
docker compose logs nodejs

# Reiniciar un servicio
docker compose restart nodejs

# Detener todos los servicios
docker compose down

# Detener y eliminar volúmenes (borra datos)
docker compose down -v
```

### Docker

```bash
# Listar contenedores activos
docker ps

# Ver uso de recursos
docker stats

# Entrar a un contenedor interactivo
docker exec -it entorno-docker-postgres-1 psql -U admin -d entorno_db

# Ver redes
docker network ls

# Ver volúmenes
docker volume ls
```

### Git

```bash
# Inicializar repositorio
git init

# Agregar archivos
git add .

# Hacer commit
git commit -m "feat: entorno docker con 5 servicios integrados"

# Subir a GitHub
git push -u origin main
```

---

## 📸 Capturas de pantalla


### `docker compose ps` — todos los servicios activos
<img width="1329" height="618" alt="Captura de pantalla 2026-05-20 a la(s) 9 04 57 a m" src="https://github.com/user-attachments/assets/5c3099fc-2a33-4c1f-b1d2-02ff104ff188" />

### Nginx — servidor web en localhost:8080
<img width="817" height="905" alt="Captura de pantalla 2026-05-20 a la(s) 9 05 50 a m" src="https://github.com/user-attachments/assets/77fd0752-a0e3-41a4-987d-8f31ab30d9a0" />



### API Node.js — endpoint /status
<img width="817" height="905" alt="Captura de pantalla 2026-05-20 a la(s) 9 06 43 a m" src="https://github.com/user-attachments/assets/499222cb-563e-40fd-8e8c-99dac50d6b5b" />



### API Node.js — endpoint /db (conexión con PostgreSQL)
<img width="817" height="905" alt="Captura de pantalla 2026-05-20 a la(s) 9 06 58 a m" src="https://github.com/user-attachments/assets/66a6e0ad-2074-4069-a6e4-6e2a15436e90" />



### pgAdmin 4 — base de datos conectada
<img width="817" height="905" alt="Captura de pantalla 2026-05-20 a la(s) 9 07 20 a m" src="https://github.com/user-attachments/assets/6246bfd9-781d-4f10-bd14-9d92e3e4da9f" />



### Jupyter Lab — notebook funcionando
<img width="1047" height="905" alt="Captura de pantalla 2026-05-20 a la(s) 9 07 46 a m" src="https://github.com/user-attachments/assets/467a6fb4-b447-40bf-9806-ae3d5a1b1502" />



---

## ✔️ Evidencias de funcionamiento

- Todos los contenedores en estado `running` al ejecutar `docker compose ps`
- Nginx sirve la página de prueba en `localhost:8080`
- La API responde en `localhost:3000/status` con `{"status":"ok"}`
- La API se conecta exitosamente a PostgreSQL en `localhost:3000/db`
- pgAdmin puede explorar la base de datos `entorno_db`
- Jupyter Lab acepta y ejecuta notebooks Python

---

## 👥 Integrantes

- Juan Felipe Aristizabal

**Universidad del Valle — Ingeniería de Sistemas**  
Taller: Configuración del Entorno Base · Sistemas Operativos
