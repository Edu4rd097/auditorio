"""Genera los iconos de la PWA (monograma "A" en el color de acento sobre fondo blanco).

Uso (desde frontend/): ../backend/.venv/Scripts/python scripts/generar-iconos.py
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ACENTO = (31, 78, 140)
BLANCO = (255, 255, 255)
TAMANOS = [72, 96, 128, 144, 152, 192, 384, 512]
SALIDA = Path(__file__).resolve().parent.parent / "public" / "icons"
FUENTES = [
    "C:/Windows/Fonts/arialbd.ttf",
    "C:/Windows/Fonts/segoeuib.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
]


def cargar_fuente(px: int) -> ImageFont.FreeTypeFont:
    for ruta in FUENTES:
        if Path(ruta).exists():
            return ImageFont.truetype(ruta, px)
    raise SystemExit("No se encontro una fuente en negritas para el monograma.")


def dibujar(tam: int, ocupacion: float) -> Image.Image:
    """`ocupacion` es la fraccion del lado que ocupa la letra (menor en el maskable)."""
    imagen = Image.new("RGB", (tam, tam), BLANCO)
    dibujo = ImageDraw.Draw(imagen)
    fuente = cargar_fuente(int(tam * ocupacion * 1.35))
    dibujo.text((tam / 2, tam / 2), "A", font=fuente, fill=ACENTO, anchor="mm")
    # Centra por el cuadro delimitador real de la letra.
    caja = dibujo.textbbox((tam / 2, tam / 2), "A", font=fuente, anchor="mm")
    desfase = (tam / 2 - (caja[1] + caja[3]) / 2)
    imagen = Image.new("RGB", (tam, tam), BLANCO)
    dibujo = ImageDraw.Draw(imagen)
    dibujo.text((tam / 2, tam / 2 + desfase), "A", font=fuente, fill=ACENTO, anchor="mm")
    return imagen


def main() -> None:
    SALIDA.mkdir(parents=True, exist_ok=True)
    for tam in TAMANOS:
        dibujar(tam, 0.62).save(SALIDA / f"icon-{tam}x{tam}.png")
    # Maskable: contenido dentro del 80 % central (zona segura).
    dibujar(512, 0.46).save(SALIDA / "icon-maskable-512x512.png")
    # Favicon PNG.
    dibujar(96, 0.62).save(SALIDA.parent / "favicon.png")
    dibujar(180, 0.62).save(SALIDA / "apple-touch-icon.png")


if __name__ == "__main__":
    main()
