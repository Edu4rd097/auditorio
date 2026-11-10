"""Genera los iconos de la PWA y el favicon con el monograma "E.M".

Monograma: cuadro redondeado azul institucional (#1e3a8a) con "E.M" en blanco.
- icon-NxN.png: cuadro redondeado sobre fondo transparente (purpose "any").
- icon-maskable-512x512.png: azul a sangre completa, texto dentro de la zona segura.
- apple-touch-icon.png: azul a sangre completa (iOS redondea las esquinas).
- favicon.png: cuadro redondeado.

Uso (desde frontend/): ../backend/.venv/Scripts/python scripts/generar-iconos.py
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ACENTO = (30, 58, 138, 255)
BLANCO = (255, 255, 255, 255)
TRANSPARENTE = (255, 255, 255, 0)
TEXTO = "E.M"
TAMANOS = [72, 96, 128, 144, 152, 192, 384, 512]
SALIDA = Path(__file__).resolve().parent.parent / "public" / "icons"
FUENTES = [
    "C:/Windows/Fonts/segoeuib.ttf",
    "C:/Windows/Fonts/arialbd.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
]
SUPERMUESTREO = 4  # se dibuja en grande y se reduce para suavizar bordes


def cargar_fuente(px: int) -> ImageFont.FreeTypeFont:
    for ruta in FUENTES:
        if Path(ruta).exists():
            return ImageFont.truetype(ruta, px)
    raise SystemExit("No se encontro una fuente en negritas para el monograma.")


def ancho_con_espaciado(dibujo: ImageDraw.ImageDraw, fuente, espaciado: float) -> float:
    return sum(dibujo.textlength(c, font=fuente) for c in TEXTO) + espaciado * (len(TEXTO) - 1)


def escribir_monograma(dibujo: ImageDraw.ImageDraw, lado: int, ancho_texto: float) -> None:
    """Escribe "E.M" centrado, con letras espaciadas, ocupando `ancho_texto` px."""
    px = lado
    fuente = cargar_fuente(px)
    espaciado = px * 0.04
    # Ajusta el tamano de fuente hasta que el texto quepa en el ancho pedido.
    while ancho_con_espaciado(dibujo, fuente, espaciado) > ancho_texto and px > 4:
        px -= 1
        fuente = cargar_fuente(px)
        espaciado = px * 0.04
    total = ancho_con_espaciado(dibujo, fuente, espaciado)
    caja = dibujo.textbbox((0, 0), TEXTO, font=fuente, anchor="ls")
    alto = -caja[1]  # altura de las mayusculas sobre la linea base
    x = (lado - total) / 2
    y = (lado + alto) / 2
    for c in TEXTO:
        dibujo.text((x, y), c, font=fuente, fill=BLANCO, anchor="ls")
        x += dibujo.textlength(c, font=fuente) + espaciado


def dibujar(tam: int, sangre_completa: bool, fraccion_texto: float) -> Image.Image:
    lado = tam * SUPERMUESTREO
    imagen = Image.new("RGBA", (lado, lado), ACENTO if sangre_completa else TRANSPARENTE)
    dibujo = ImageDraw.Draw(imagen)
    if not sangre_completa:
        dibujo.rounded_rectangle((0, 0, lado - 1, lado - 1), radius=int(lado * 0.22), fill=ACENTO)
    escribir_monograma(dibujo, lado, lado * fraccion_texto)
    return imagen.resize((tam, tam), Image.LANCZOS)


def main() -> None:
    SALIDA.mkdir(parents=True, exist_ok=True)
    for tam in TAMANOS:
        dibujar(tam, False, 0.70).save(SALIDA / f"icon-{tam}x{tam}.png")
    # Maskable: el texto queda dentro del 80 % central (zona segura).
    dibujar(512, True, 0.56).save(SALIDA / "icon-maskable-512x512.png")
    dibujar(180, True, 0.62).save(SALIDA / "apple-touch-icon.png")
    dibujar(96, False, 0.74).save(SALIDA.parent / "favicon.png")


if __name__ == "__main__":
    main()
