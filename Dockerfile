# Usa a versão 22 do Node (Alpine é uma versão Linux super leve)
FROM node:22-alpine

# Instala dependências do sistema necessárias para compilar o better-sqlite3
RUN apk add --no-cache python3 make g++ gcc

# Define a pasta de trabalho dentro do container
WORKDIR /app

# Copia os arquivos de dependências primeiro (otimiza o cache do Docker)
COPY package*.json ./

# Instala os pacotes do Node
RUN npm install

# Copia o restante do código do seu projeto
COPY . .

# Faz o build do seu Frontend (Vite)
RUN npm run build

# Expõe a porta que o Express vai usar
EXPOSE 3000

# Comando para iniciar a aplicação (o mesmo que você usa no dev, mas forçando o modo produção)
ENV NODE_ENV=production
CMD ["npx", "tsx", "server.ts"]