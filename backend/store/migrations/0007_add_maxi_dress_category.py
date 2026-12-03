from django.db import migrations


def add_maxi_dress_category(apps, schema_editor):
    Category = apps.get_model('store', 'Category')
    Category.objects.get_or_create(
        slug='maxi-dress',
        defaults={
            'name': 'Maxi Dress',
            'subtitle': 'Flowing ankle & floor-length maxi silhouettes',
            'image': 'categories/maxi-dress.jpg',
            'display_order': 7,
            'is_featured': True,
        },
    )


def remove_maxi_dress_category(apps, schema_editor):
    Category = apps.get_model('store', 'Category')
    Category.objects.filter(slug='maxi-dress').delete()


class Migration(migrations.Migration):

    dependencies = [
        ('store', '0006_customerprofile_last_offer_sent_at_and_more'),
    ]

    operations = [
        migrations.RunPython(add_maxi_dress_category, reverse_code=remove_maxi_dress_category),
    ]
