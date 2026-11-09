"""Pulseras imprimibles: tiras de 254 x 25 mm en hoja carta horizontal."""
import io

from django.conf import settings
from reportlab.lib.colors import HexColor, white
from reportlab.lib.pagesizes import landscape, letter
from reportlab.lib.units import mm
from reportlab.pdfbase.pdfmetrics import stringWidth
from reportlab.pdfgen import canvas

from .tipos import tipo_texto

ACENTO = HexColor("#1f4e8c")
GRIS_GENERAL = HexColor("#4b5563")
GRIS_TEXTO = HexColor("#555555")
NEGRO = HexColor("#000000")

PAGINA_W, PAGINA_H = landscape(letter)
TIRA_W = 254 * mm
TIRA_H = 25 * mm
MARGEN_Y = 10 * mm
SEPARACION = 3 * mm
MARGEN_X = (PAGINA_W - TIRA_W) / 2
BANDA_W = 42 * mm
ZONA_ASIENTO_W = 55 * mm
RELLENO = 4 * mm
RADIO = 3 * mm

# Cuantas tiras caben en vertical respetando margen superior e inferior.
PULSERAS_POR_PAGINA = int(((PAGINA_H - 2 * MARGEN_Y) + SEPARACION) // (TIRA_H + SEPARACION))


def _recortar(texto, fuente, tam, ancho_max):
    if stringWidth(texto, fuente, tam) <= ancho_max:
        return texto
    elipsis = "…"
    while texto and stringWidth(texto + elipsis, fuente, tam) > ancho_max:
        texto = texto[:-1]
    return texto.rstrip() + elipsis


def _dibujar_tira(c, registro, x, y):
    """Dibuja una tira con su esquina inferior izquierda en (x, y)."""
    color = ACENTO if registro.TIPO == "ESPECIAL" else GRIS_GENERAL
    # Banda de color con clip al rectangulo redondeado.
    c.saveState()
    ruta = c.beginPath()
    ruta.roundRect(x, y, TIRA_W, TIRA_H, RADIO)
    c.clipPath(ruta, stroke=0, fill=0)
    c.setFillColor(color)
    c.rect(x, y, BANDA_W, TIRA_H, stroke=0, fill=1)
    c.restoreState()

    c.setStrokeColor(color)
    c.setLineWidth(1)
    c.roundRect(x, y, TIRA_W, TIRA_H, RADIO, stroke=1, fill=0)
    # Linea de corte punteada, ligeramente por fuera de la tira.
    c.setStrokeColor(GRIS_TEXTO)
    c.setLineWidth(0.4)
    c.setDash(3, 2)
    c.rect(x - 1.2 * mm, y - 1.2 * mm, TIRA_W + 2.4 * mm, TIRA_H + 2.4 * mm, stroke=1, fill=0)
    c.setDash()

    # Texto del tipo sobre la banda.
    c.setFillColor(white)
    tipo = _recortar(tipo_texto(registro), "Helvetica-Bold", 9, BANDA_W - 2 * RELLENO)
    c.setFont("Helvetica-Bold", 9)
    c.drawCentredString(x + BANDA_W / 2, y + TIRA_H / 2 - 3, tipo)

    # Evento, nombre y folio.
    x_texto = x + BANDA_W + RELLENO
    ancho_texto = TIRA_W - BANDA_W - ZONA_ASIENTO_W - 2 * RELLENO
    c.setFillColor(GRIS_TEXTO)
    c.setFont("Helvetica", 7)
    c.drawString(x_texto, y + TIRA_H - 12,
                 _recortar(settings.EVENTO_NOMBRE, "Helvetica", 7, ancho_texto))
    c.setFillColor(NEGRO)
    c.setFont("Helvetica-Bold", 13)
    c.drawString(x_texto, y + TIRA_H / 2 - 3,
                 _recortar(registro.nombre_completo, "Helvetica-Bold", 13, ancho_texto))
    c.setFillColor(GRIS_TEXTO)
    c.setFont("Helvetica", 8)
    c.drawString(x_texto, y + 5, f"Folio: {registro.folio}")

    # Asiento en grande, alineado a la derecha.
    c.setFillColor(color)
    c.setFont("Helvetica-Bold", 34)
    etiqueta = registro.asiento.etiqueta
    c.drawRightString(x + TIRA_W - RELLENO, y + TIRA_H / 2 - 12, etiqueta)


def generar_pulseras(registros) -> bytes:
    """PDF con una tira por registro, `PULSERAS_POR_PAGINA` por hoja."""
    buffer = io.BytesIO()
    c = canvas.Canvas(buffer, pagesize=(PAGINA_W, PAGINA_H))
    c.setTitle("Pulseras")
    for i, registro in enumerate(registros):
        pos = i % PULSERAS_POR_PAGINA
        if i and pos == 0:
            c.showPage()
        y = PAGINA_H - MARGEN_Y - (pos + 1) * TIRA_H - pos * SEPARACION
        _dibujar_tira(c, registro, MARGEN_X, y)
    c.showPage()
    c.save()
    return buffer.getvalue()
