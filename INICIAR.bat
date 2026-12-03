@echo off
rem Arranca el sistema Auditorio Moises en esta computadora (modo demostracion local).
rem Si el puerto esta ocupado, el servidor no arranca: use otro con la variable PUERTO.
rem Requiere Python 3.12 o superior e Internet la primera vez (instala dependencias).
setlocal
rem Puerto: 8000 por omision. Para usar otro, en la consola: set PUERTO=8080  y luego  INICIAR.bat
if "%PUERTO%"=="" set "PUERTO=8000"
cd /d "%~dp0backend"

set "PY=python"
where py >nul 2>nul && set "PY=py -3"

if not exist ".venv\Scripts\python.exe" (
  echo Creando entorno de Python...
  %PY% -m venv .venv || goto error
)
if not exist ".venv\instalado.txt" (
  echo Instalando dependencias, esto tarda unos minutos la primera vez...
  ".venv\Scripts\python.exe" -m pip install --disable-pip-version-check -q -r requirements.txt || goto error
  echo ok> ".venv\instalado.txt"
)
if not exist ".env" copy ".env.local.example" ".env" >nul

".venv\Scripts\python.exe" manage.py migrate --noinput || goto error

echo.
echo ============================================================
echo  Sistema Auditorio Moises listo
echo  En esta computadora:  http://localhost:%PUERTO%
echo  Panel de administracion: http://localhost:%PUERTO%/admin/login
echo  Desde un celular en la misma red: http://IP-DE-ESTA-PC:%PUERTO%
echo  Credenciales: archivo CREDENCIALES.txt
echo  Para detener el sistema cierre esta ventana o pulse Ctrl+C.
echo ============================================================
echo.
start "" "http://localhost:%PUERTO%"
".venv\Scripts\python.exe" -m waitress --listen=0.0.0.0:%PUERTO% config.wsgi:application
goto fin

:error
echo.
echo No se pudo iniciar el sistema. Revise el mensaje anterior.
echo Verifique que Python 3.12 o superior este instalado (https://www.python.org/downloads/).
pause
:fin
endlocal
