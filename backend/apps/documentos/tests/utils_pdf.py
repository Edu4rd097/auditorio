import io

from pypdf import PdfReader


def texto_pdf(contenido: bytes) -> str:
    """Texto extraido de todas las paginas de un PDF."""
    lector = PdfReader(io.BytesIO(contenido))
    return "\n".join(p.extract_text() or "" for p in lector.pages)


def paginas_pdf(contenido: bytes) -> int:
    return len(PdfReader(io.BytesIO(contenido)).pages)
