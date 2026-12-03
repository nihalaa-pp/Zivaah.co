from django.db import migrations


def add_everyday_elegance_collection(apps, schema_editor):
    Collection = apps.get_model('store', 'Collection')
    Collection.objects.get_or_create(
        slug='everyday-elegance',
        defaults={
            'name': 'Everyday Elegance',
            'tagline': 'Refined Daily Dresses for Effortless Grace',
            'description': 'Fluid satin midis, pleated wraps, and poised silhouettes made for elevated daily dressing.',
            'accent_badge': 'TIMELESS DAILY',
            'banner_image': 'collections/everyday-elegance.jpg',
            'display_order': 5,
            'is_active': True,
        },
    )


def remove_everyday_elegance_collection(apps, schema_editor):
    Collection = apps.get_model('store', 'Collection')
    Collection.objects.filter(slug='everyday-elegance').delete()


class Migration(migrations.Migration):

    dependencies = [
        ('store', '0007_add_maxi_dress_category'),
    ]

    operations = [
        migrations.RunPython(
            add_everyday_elegance_collection,
            reverse_code=remove_everyday_elegance_collection,
        ),
    ]
