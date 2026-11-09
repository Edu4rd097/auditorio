"""Comprobante de registro en PDF (tamano carta) con QR y miniatura del plano."""
import io

import qrcode
from django.conf import settings
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import letter
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen import canvas

from apps.auditorio.models import BLOQUES, FILAS, SILLAS_POR_BLOQUE
from apps.registros.models import AsistenteGeneral

ACENTO = HexColor("#1f4e8c")
GRIS_ASIENTO = HexColor("#d9d9d9")
GRIS_TEXTO = HexColor("#555555")
NEGRO = HexColor("#000000")

# Geometria de la miniatura del plano (puntos).
SILLA_W, SILLA_H, SILLA_GAP = 7.0, 6.0, 1.0
PASILLO = 12.0
ESCENARIO_H = 14.0


def _tipo_texto(registro):
    return "Asistente general" if isinstance(registro, AsistenteGeneral) else "Usuario especial"


def _png_qr(url):
    imagen = qrcode.make(url, box_size=8, border=2)
    buffer = io.BytesIO()
    imagen.save(buffer, format="PNG")
    buffer.seek(0)
    return buffer


def _dibujar_plano(c, x0, y_top, asiento):
    """Dibuja el plano con solo geometria; resalta unicamente el asiento dado."""
    paso_w = SILLA_W + SILLA_GAP
    ancho_bloque = SILLAS_POR_BLOQUE * paso_w - SILLA_GAP
    ancho_total = len(BLOQUES) * ancho_bloque + (len(BLOQUES) - 1) * PASILLO
    c.setFillColor(HexColor("#444444"))
    c.rect(x0, y_top - ESCENARIO_H, ancho_total, ESCENARIO_H, stroke=0, fill=1)
    c.setFillColor(HexColor("#ffffff"))
    c.setFont("Helvetica-Bold", 8)
    c.drawCentredString(x0 + ancho_total / 2, y_top - ESCENARIO_H + 4.5, "ESCENARIO")

    y_filas = y_top - ESCENARIO_H - 6
    paso_h = SILLA_H + SILLA_GAP
    resaltado = None
    for fila in range(1, FILAS + 1):
        y = y_filas - fila * paso_h
        for i, bloque in enumerate(BLOQUES):
            for pos in range(1, SILLAS_POR_BLOQUE + 1):
                x = x0 + i * (ancho_bloque + PASILLO) + (pos - 1) * paso_w
                if bloque == asiento.bloque and fila == asiento.fila and pos == asiento.posicion:
                    resaltado = (x, y)
                    continue
                c.setFillColor(GRIS_ASIENTO)
                c.rect(x, y, SILLA_W, SILLA_H, stroke=0, fill=1)
    if resaltado:
        x, y = resaltado
        c.setFillColor(ACENTO)
        c.rect(x - 1, y - 1, SILLA_W + 2, SILLA_H + 2, stroke=0, fill=1)
    return ancho_total


def generar_comprobante(registro, token) -> bytes:
    """Devuelve el PDF del comprobante de `registro`; `token` va solo en QR y URL."""
    asiento = registro.asiento
    url = f"{settings.URL_PUBLICA_FRONTEND}/mi-asiento/{token}"
    buffer = io.BytesIO()
    c = canvas.Canvas(buffer, pagesize=letter)
    c.setTitle(f"Comprobante {registro.folio}")
    ancho, alto = letter
    margen = 48

    c.setFillColor(ACENTO)
    c.setFont("Helvetica-Bold", 20)
    c.drawString(margen, alto - 64, settings.EVENTO_NOMBRE)
    c.setFillColor(GRIS_TEXTO)
    c.setFont("Helvetica", 11)
    detalle = " - ".join(p for p in (settings.EVENTO_FECHA, settings.EVENTO_LUGAR) if p)
    c.drawString(margen, alto - 82, detalle)
    c.setStrokeColor(ACENTO)
    c.setLineWidth(1.5)
    c.line(margen, alto - 94, ancho - margen, alto - 94)

    c.setFillColor(NEGRO)
    c.setFont("Helvetica-Bold", 14)
    c.drawString(margen, alto - 122, "Comprobante de registro")
    c.setFont("Helvetica", 15)
    c.drawString(margen, alto - 148, registro.nombre_completo)

    c.setFillColor(ACENTO)
    c.setFont("Helvetica-Bold", 56)
    c.drawString(margen, alto - 215, asiento.etiqueta)
    c.setFillColor(NEGRO)
    c.setFont("Helvetica", 13)
    c.drawString(margen, alto - 240, f"Bloque {asiento.bloque} - Fila {asiento.fila}")
    c.drawString(margen, alto - 260, f"Folio: {registro.folio}")
    c.drawString(margen, alto - 280, f"Tipo: {_tipo_texto(registro)}")

    lado = 130
    c.drawImage(ImageReader(_png_qr(url)), ancho - margen - lado, alto - 290, lado, lado)
    c.setFillColor(GRIS_TEXTO)
    c.setFont("Helvetica", 7)
    c.drawString(margen, alto - 306, f"Consulta tu asiento en: {url}")

    c.setFillColor(NEGRO)
    c.setFont("Helvetica-Bold", 11)
    c.drawString(margen, alto - 336, "Ubicacion de tu asiento")
    _dibujar_plano(c, margen, alto - 346, asiento)

    c.showPage()
    c.save()
    return buffer.getvalue()
