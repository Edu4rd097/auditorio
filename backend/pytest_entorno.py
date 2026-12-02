# Plugin de pytest cargado antes que Django (ver pytest.ini): fija variables de entorno de prueba.
import os

# Las pruebas no sirven el frontend compilado aunque exista frontend/dist.
os.environ["FRONTEND_DIST"] = ""
