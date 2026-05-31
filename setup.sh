#!/bin/bash
set -e

echo "🚀 Inventario IO — Setup Inicial"
echo "================================="

if [ ! -f .env ]; then
  echo "📝 Copiando .env.example a .env..."
  cp .env.example .env
  echo "⚠️  IMPORTANTE: Edita el archivo .env y configura TELEGRAM_BOT_TOKEN y TELEGRAM_CHAT_ID"
  echo ""
  read -p "¿Deseas editar .env ahora? (s/n): " edit_env
  if [ "$edit_env" = "s" ] || [ "$edit_env" = "S" ]; then
    ${EDITOR:-nano} .env
  fi
else
  echo "✅ Archivo .env ya existe"
fi

echo ""
echo "📦 Instalando dependencias del backend..."
cd backend && npm install && cd ..

echo ""
echo "🐳 Levantando contenedores Docker..."
docker compose up -d --build

echo ""
echo "⏳ Esperando a que PostgreSQL esté listo..."
sleep 10

echo ""
echo "🔍 Verificando estado de contenedores..."
docker compose ps

echo ""
echo "✅ ¡Sistema listo!"
echo ""
echo "📍 URLs de acceso:"
echo "   - Portal de Usuario:  http://localhost:3000/user"
echo "   - Portal Admin:       http://localhost:3000/admin"
echo "   - API Productos:      http://localhost:3000/api/productos"
echo "   - n8n Editor:         http://localhost:5678 (admin/admin123)"
echo ""
echo "📋 Próximos pasos:"
echo "   1. Configurar el Bot de Telegram en @BotFather"
echo "   2. Importar workflows n8n desde /n8n/workflows/"
echo "   3. Configurar credenciales PostgreSQL en n8n"
echo "   4. Importar workflows y activarlos"
echo ""