import csv
from pathlib import Path

from django.db import migrations

DATOS = Path(__file__).resolve().parent.parent / "data"


def _leer(nombre):
    with open(DATOS / nombre, encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def cargar(apps, schema_editor):
    Pais = apps.get_model("catalogos", "Pais")
    Estado = apps.get_model("catalogos", "Estado")
    Municipio = apps.get_model("catalogos", "Municipio")

    Pais.objects.bulk_create(
        [Pais(iso2=f["iso2"], nombre=f["nombre"]) for f in _leer("paises.csv")]
    )
    mexico = Pais.objects.get(iso2="MX")
    Estado.objects.bulk_create(
        [
            Estado(clave_inegi=f["clave_estado"], nombre=f["nombre"], pais=mexico)
            for f in _leer("estados.csv")
        ]
    )
    estados = {e.clave_inegi: e for e in Estado.objects.all()}
    Municipio.objects.bulk_create(
        [
            Municipio(
                clave_inegi=f["clave_municipio"],
                nombre=f["nombre"],
                estado=estados[f["clave_estado"]],
            )
            for f in _leer("municipios.csv")
        ],
        batch_size=500,
    )


def descargar(apps, schema_editor):
    apps.get_model("catalogos", "Municipio").objects.all().delete()
    apps.get_model("catalogos", "Estado").objects.all().delete()
    apps.get_model("catalogos", "Pais").objects.all().delete()


class Migration(migrations.Migration):
    dependencies = [("catalogos", "0001_initial")]
    operations = [migrations.RunPython(cargar, descargar)]
