from django.db import migrations


def rename_site_title(apps, schema_editor):
    SiteSettings = apps.get_model("shop", "SiteSettings")
    SiteSettings.objects.filter(
        site_title="\u0986\u09b2\u09cb\u09b0 \u099b\u09cb\u0981\u09af\u09bc\u09be \u09ae\u09be\u09b0\u09cd\u099f"
    ).update(site_title="NukhbaShop")


class Migration(migrations.Migration):
    dependencies = [("shop", "0026_alter_sitesettings_homepage_layout")]
    operations = [migrations.RunPython(rename_site_title, migrations.RunPython.noop)]
