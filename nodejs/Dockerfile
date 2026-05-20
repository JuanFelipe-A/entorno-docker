# Imagen base de Node.js (versión LTS)
FROM node:20-alpine

# Directorio de trabajo dentro del contenedor
WORKDIR /app

# Copiar dependencias primero (aprovecha caché de Docker)
COPY package.json .
RUN npm install

# Copiar el código fuente
COPY src/ ./src/

# Puerto que expone el contenedor
EXPOSE 3000

# Comando para iniciar la aplicación
CMD ["node", "src/index.js"]