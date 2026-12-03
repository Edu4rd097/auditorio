#!/usr/bin/env sh
# Arranca el sistema Auditorio Moisés en esta computadora (modo demostración local; Linux o macOS).
# Requiere Python 3.12 o superior e Internet la primera vez (instala dependencias).
set -e
# Puerto: 8000 por omisión. Para usar otro:  PUERTO=8080 sh iniciar.sh
PUERTO="${PUERTO:-8000}"
cd "$(dirname "$0")/backend"

if [ ! -x .venv/bin/python ]; then
  echo "Creando entorno de Python..."
  python3 -m venv .venv
fi
if [ ! -f .venv/instalado.txt ]; then
  echo "Instalando dependencias, esto tarda unos minutos la primera vez..."
  .venv/bin/python -m pip install --disable-pip-version-check -q -r requirements.txt
  echo ok > .venv/instalado.txt
fi
[ -f .env ] || cp .env.local.example .env

.venv/bin/python manage.py migrate --noinput

echo
echo "Sistema Auditorio Moisés listo en http://localhost:$PUERTO (panel: http://localhost:$PUERTO/admin/login)"
echo "Desde un celular en la misma red: http://IP-DE-ESTA-PC:$PUERTO"
echo "Credenciales: archivo CREDENCIALES.txt. Ctrl+C detiene el sistema."
echo
exec .venv/bin/python -m waitress --listen=0.0.0.0:$PUERTO config.wsgi:application
