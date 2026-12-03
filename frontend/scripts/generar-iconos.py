"""Genera los iconos de la PWA y el favicon con una trompeta (Auditorio Moisés).

Monograma: cuadro redondeado verde oliva (#5a7a1d) con una trompeta blanca.
- icon-NxN.png: cuadro redondeado sobre fondo transparente (purpose "any").
- icon-maskable-512x512.png: azul a sangre completa, texto dentro de la zona segura.
- apple-touch-icon.png: azul a sangre completa (iOS redondea las esquinas).
- favicon.png: cuadro redondeado.

Uso (desde frontend/): ../backend/.venv/Scripts/python scripts/generar-iconos.py
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ACENTO = (90, 122, 29, 255)
BLANCO = (255, 255, 255, 255)
TRANSPARENTE = (255, 255, 255, 0)
TEXTO = "AM"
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
    """Escribe "AM" centrado, con letras espaciadas, ocupando `ancho_texto` px."""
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


# Trompeta en una cuadricula de 48 x 48 (la misma figura que el SVG de shared/logo).
RECTANGULOS = [  # (x, y, ancho, alto, radio)
    (6, 22.4, 3.4, 4.2, 1.2),      # boquilla
    (8.6, 23.4, 23, 2.4, 1.2),     # tubo
    (15.6, 17.2, 2.6, 6.8, 0.8),   # pistones
    (19.9, 17.2, 2.6, 6.8, 0.8),
    (24.2, 17.2, 2.6, 6.8, 0.8),
    (15, 15.2, 3.8, 2.2, 1.1),     # botones de los pistones
    (19.3, 15.2, 3.8, 2.2, 1.1),
    (23.6, 15.2, 3.8, 2.2, 1.1),
]
VUELTA = (13.6, 25.4, 28.6, 31.8, 2.2)  # x1, y_arriba, x2, y_abajo, grosor


def campana() -> list[tuple[float, float]]:
    """Campana: de (30.6, 23.6) a (40.6, 17.2), curva cuadratica hasta (40.6, 32) y de vuelta."""
    puntos = [(30.6, 23.6), (40.6, 17.2)]
    for i in range(1, 20):
        t = i / 20
        x = (1 - t) ** 2 * 40.6 + 2 * (1 - t) * t * 42.6 + t * t * 40.6
        y = (1 - t) ** 2 * 17.2 + 2 * (1 - t) * t * 24.6 + t * t * 32
        puntos.append((x, y))
    puntos += [(40.6, 32), (30.6, 25.6)]
    return puntos


def dibujar_trompeta(dibujo: ImageDraw.ImageDraw, lado: int, escala: float) -> None:
    """Dibuja la trompeta centrada; `escala` = fraccion del lado que ocupa la cuadricula de 48."""
    k = lado * escala / 48
    desplazamiento = (lado - 48 * k) / 2

    def p(x: float, y: float) -> tuple[float, float]:
        return (desplazamiento + x * k, desplazamiento + y * k)

    for x, y, w, h, r in RECTANGULOS:
        dibujo.rounded_rectangle((*p(x, y), *p(x + w, y + h)), radius=r * k, fill=BLANCO)
    dibujo.polygon([p(x, y) for x, y in campana()], fill=BLANCO)
    # Vuelta del tubo bajo los pistones: su borde superior queda oculto por el tubo principal.
    x1, ya, x2, yb, grosor = VUELTA
    g = grosor * k
    dibujo.rounded_rectangle((*p(x1 - grosor / 2, 24.6), *p(x2 + grosor / 2, yb + grosor / 2)),
                             radius=(2.2 + grosor / 2) * k, outline=BLANCO, width=max(1, round(g)))


def dibujar(tam: int, sangre_completa: bool, fraccion: float) -> Image.Image:
    lado = tam * SUPERMUESTREO
    imagen = Image.new("RGBA", (lado, lado), ACENTO if sangre_completa else TRANSPARENTE)
    dibujo = ImageDraw.Draw(imagen)
    if not sangre_completa:
        dibujo.rounded_rectangle((0, 0, lado - 1, lado - 1), radius=int(lado * 0.22), fill=ACENTO)
    dibujar_trompeta(dibujo, lado, fraccion)
    return imagen.resize((tam, tam), Image.LANCZOS)


def main() -> None:
    SALIDA.mkdir(parents=True, exist_ok=True)
    for tam in TAMANOS:
        dibujar(tam, False, 1.0).save(SALIDA / f"icon-{tam}x{tam}.png")
    # Maskable: la trompeta queda dentro del 80 % central (zona segura).
    dibujar(512, True, 0.78).save(SALIDA / "icon-maskable-512x512.png")
    dibujar(180, True, 0.9).save(SALIDA / "apple-touch-icon.png")
    dibujar(96, False, 1.05).save(SALIDA.parent / "favicon.png")


if __name__ == "__main__":
    main()
