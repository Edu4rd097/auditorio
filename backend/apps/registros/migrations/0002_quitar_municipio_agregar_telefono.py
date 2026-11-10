from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("registros", "0001_initial")]

    operations = [
        migrations.RemoveField(model_name="asistentegeneral", name="municipio"),
        migrations.AddField(
            model_name="asistentegeneral",
            name="telefono",
            field=models.CharField(default="", max_length=16),
            preserve_default=False,
        ),
        migrations.AddField(
            model_name="usuarioespecial",
            name="telefono",
            field=models.CharField(default="", max_length=16),
            preserve_default=False,
        ),
    ]
