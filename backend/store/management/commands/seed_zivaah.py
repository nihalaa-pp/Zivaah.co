from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand

from store.models import (
    Category,
    Collection,
    Dress,
    DressGalleryImage,
    DressReel,
    DressVariant,
    HeroBanner,
    Review,
)


class Command(BaseCommand):
    help = 'Seed SQLite database with Zivaah office wear & everyday casual dresses, collections, categories, and banners.'

    def add_arguments(self, parser):
        parser.add_argument(
            '--reset',
            action='store_true',
            help='Clear existing catalog tables before seeding.',
        )

    def handle(self, *args, **options):
        categories_data = [
            {
                'name': 'Workwear Midis',
                'slug': 'workwear-midis',
                'subtitle': 'Tailored A-line & collared office midis',
                'image': 'categories/workwear-midis.jpg',
                'display_order': 1,
            },
            {
                'name': 'Everyday Kurtis',
                'slug': 'everyday-kurtis',
                'subtitle': 'Breathable cotton & Chanderi work kurtas',
                'image': 'categories/everyday-kurtis.jpg',
                'display_order': 2,
            },
            {
                'name': 'Wrap & Belted',
                'slug': 'wrap-belted',
                'subtitle': 'Flattering pleated wrap & tie-waist fits',
                'image': 'categories/wrap-belted.jpg',
                'display_order': 3,
            },
            {
                'name': 'Tailored & Blazers',
                'slug': 'coord-sets',
                'subtitle': 'Structured office dresses & sleek collars',
                'image': 'categories/coord-sets.jpg',
                'display_order': 4,
            },
            {
                'name': 'Casual Maxis',
                'slug': 'casual-maxis',
                'subtitle': 'Relaxed flowy dresses for errands & brunch',
                'image': 'categories/casual-maxis.jpg',
                'display_order': 5,
            },
            {
                'name': 'Desk to Dinner',
                'slug': 'desk-to-dinner',
                'subtitle': 'Transitional workwear for 9 AM to 8 PM',
                'image': 'categories/desk-to-dinner.jpg',
                'display_order': 6,
            },
            {
                'name': 'Maxi Dress',
                'slug': 'maxi-dress',
                'subtitle': 'Flowing ankle & floor-length maxi silhouettes',
                'image': 'categories/maxi-dress.jpg',
                'display_order': 7,
            },
        ]

        if options.get('reset'):
            DressReel.objects.all().delete()
            Dress.objects.all().delete()
            Category.objects.all().delete()
            Collection.objects.all().delete()
            HeroBanner.objects.all().delete()

        cat_map = {}
        for item in categories_data:
            cat, _ = Category.objects.get_or_create(slug=item['slug'], defaults=item)
            cat_map[item['slug']] = cat

        collections_data = [
            {
                'name': '9-to-5 Tailored',
                'slug': '9-to-5-tailored',
                'tagline': 'Structured Office Silhouettes with Deep Pockets',
                'description': 'Crisp collars, cinched waists, and all-day comfort engineered for meetings and focus.',
                'accent_badge': 'OFFICE ESSENTIAL',
                'banner_image': 'collections/tailored-9to5.jpg',
                'display_order': 1,
            },
            {
                'name': 'Linen & Cotton Loom',
                'slug': 'linen-cotton-loom',
                'tagline': 'Airy Handloom Kurtis & Breathable Workwear',
                'description': 'Lightweight Chanderi and pure cotton weaves tailored for warm commutes and everyday grace.',
                'accent_badge': 'EVERYDAY CASUAL',
                'banner_image': 'collections/linen-loom.jpg',
                'display_order': 2,
            },
            {
                'name': 'Desk to Dinner',
                'slug': 'desk-to-dinner-edit',
                'tagline': 'Signature Maroon & Neutral Transitional Fits',
                'description': 'Effortless pieces in deep burgundy, charcoal, and champagne that shift seamlessly past 6 PM.',
                'accent_badge': 'VERSATILE EDIT',
                'banner_image': 'collections/desk-dinner.jpg',
                'display_order': 3,
            },
            {
                'name': 'Weekend Ease',
                'slug': 'weekend-ease',
                'tagline': 'Pleated Wraps & Breezy Casual Midis',
                'description': 'Wrinkle-friendly georgette and soft crepe wraps made for coffee catch-ups and travel.',
                'accent_badge': 'CASUAL CHIC',
                'banner_image': 'collections/weekend-ease.jpg',
                'display_order': 4,
            },
            {
                'name': 'Everyday Elegance',
                'slug': 'everyday-elegance',
                'tagline': 'Refined Daily Dresses for Effortless Grace',
                'description': 'Fluid satin midis, pleated wraps, and poised silhouettes made for elevated daily dressing.',
                'accent_badge': 'TIMELESS DAILY',
                'banner_image': 'collections/everyday-elegance.jpg',
                'display_order': 5,
            },
        ]

        col_map = {}
        for item in collections_data:
            col, _ = Collection.objects.get_or_create(slug=item['slug'], defaults=item)
            col_map[item['slug']] = col

        # Ensure starter admin exists even when catalog already populated
        User = get_user_model()
        if not User.objects.filter(is_staff=True).exists():
            User.objects.create_superuser('admin', 'admin@zivaah.local', 'Zivaah@2026')

        if Dress.objects.exists() and not options.get('reset'):
            self.stdout.write(self.style.SUCCESS(
                f'Catalog verified ({Category.objects.count()} categories, {Collection.objects.count()} collections, {Dress.objects.count()} dresses).'
            ))
            return

        banners_data = [
            {
                'eyebrow': '9-TO-5 WORKWEAR EDIT',
                'title': 'Tailored Poise for Every Workday',
                'subtitle': 'Structured collar dresses, pleated office wraps, and pocketed midis stitched in Zivaah’s signature maroon and espresso palette.',
                'cta_text': 'Shop Office Wear',
                'cta_url': '/shop/?occasion=Office+%26+Workwear',
                'secondary_cta_text': 'All Dresses',
                'secondary_cta_url': '/shop/',
                'badge_text': 'NEW WORKWEAR • UP TO 25% OFF',
                'image': 'banners/hero-1.jpg',
                'display_order': 1,
            },
            {
                'eyebrow': 'EVERYDAY CASUALS & KURTIS',
                'title': 'Effortless Comfort from Desk to Coffee',
                'subtitle': 'Breathable Chanderi cotton kurtis and olive tailored shifts designed for long commutes and relaxed days.',
                'cta_text': 'Shop Casual Wear',
                'cta_url': '/shop/?occasion=Everyday+Casual',
                'secondary_cta_text': 'Our Fabrics',
                'secondary_cta_url': '/atelier/',
                'badge_text': 'BREATHABLE COTTON & CREPE',
                'image': 'banners/hero-2.jpg',
                'display_order': 2,
            },
            {
                'eyebrow': 'DESK-TO-DINNER CAPSULE',
                'title': 'Refined Minimalism, Built to Move',
                'subtitle': 'Wrinkle-friendly pleated wraps and deep navy tailored silhouettes that look crisp from morning standups to evening dinners.',
                'cta_text': 'Explore Transitional Edit',
                'cta_url': '/shop/?collection=desk-to-dinner-edit',
                'secondary_cta_text': 'Flash Steals',
                'secondary_cta_url': '/shop/?tag=flash',
                'badge_text': 'USE CODE ZIVAAH15',
                'image': 'banners/hero-3.jpg',
                'display_order': 3,
            },
        ]

        for b in banners_data:
            HeroBanner.objects.create(**b)

        dresses_data = [
            {
                'name': 'Anya Maroon Pocketed Work Dress',
                'slug': 'anya-maroon-pocketed-work-dress',
                'sku': 'ZVH-WRK-101',
                'brand_line': 'ZIVAAH WORKWEAR',
                'category': cat_map['workwear-midis'],
                'collection': col_map['9-to-5-tailored'],
                'short_description': 'Structured deep maroon A-line office dress with notch neckline, piped waist, and deep side pockets.',
                'description': (
                    'Designed for confident 9-to-5 days, the Anya Work Dress combines sharp princess-seam tailoring '
                    'with subtle champagne piping along the waistband and deep functional pockets for your phone and ID card.'
                ),
                'price': Decimal('2690.00'),
                'mrp': Decimal('3490.00'),
                'fabric': 'Brushed Cotton Blend',
                'occasion': 'Office & Workwear',
                'fit_type': 'Tailored A-Line Fit',
                'neckline': 'Mandarin Notch Collar',
                'care_instructions': 'Gentle Cold Machine Wash / Steam',
                'color_name': 'Deep Burgundy',
                'color_hex': '#4E0E22',
                'primary_image': 'dresses/work-maroon-collar.jpg',
                'secondary_image': 'dresses/work-maroon-collar-detail.jpg',
                'rating': Decimal('4.9'),
                'review_count': 64,
                'is_trending': True,
                'is_new_arrival': False,
                'is_bestseller': True,
                'is_flash_deal': True,
            },
            {
                'name': 'Nora Espresso Pleated Wrap Midi',
                'slug': 'nora-espresso-pleated-wrap-midi',
                'sku': 'ZVH-WRP-102',
                'brand_line': 'ZIVAAH STUDIO',
                'category': cat_map['wrap-belted'],
                'collection': col_map['desk-to-dinner-edit'],
                'short_description': 'Wrinkle-friendly espresso brown sunray-pleated wrap midi dress with self-tie waist belt.',
                'description': (
                    'An office-to-evening hero. Crisp accordion pleats resist creasing through long commutes and flights, '
                    'while the adjustable wrap waist flatters every posture comfortably.'
                ),
                'price': Decimal('2490.00'),
                'mrp': Decimal('3290.00'),
                'fabric': 'Crepe Chiffon',
                'occasion': 'Office & Workwear',
                'fit_type': 'Adjustable Wrap Fit',
                'neckline': 'Tailored Surplice V',
                'care_instructions': 'Cold Machine Wash in Bag',
                'color_name': 'Espresso Brown',
                'color_hex': '#4E3127',
                'primary_image': 'dresses/work-espresso-wrap.jpg',
                'secondary_image': 'dresses/work-espresso-wrap-detail.jpg',
                'rating': Decimal('4.9'),
                'review_count': 52,
                'is_trending': True,
                'is_new_arrival': True,
                'is_bestseller': True,
                'is_flash_deal': True,
            },
            {
                'name': 'Tara Ivory Chanderi Work Kurti Set',
                'slug': 'tara-ivory-chanderi-kurti',
                'sku': 'ZVH-KRT-103',
                'brand_line': 'ZIVAAH EVERYDAY',
                'category': cat_map['everyday-kurtis'],
                'collection': col_map['linen-cotton-loom'],
                'short_description': 'Breathable ivory Chanderi cotton-blend straight kurta & trouser set with keyhole collar.',
                'description': (
                    'Airy everyday ethnic workwear lined in soft cotton mulmul. Features subtle woven motifs, 3/4 sleeves '
                    'for effortless keyboard comfort, and relaxed cigarette trousers.'
                ),
                'price': Decimal('2290.00'),
                'mrp': Decimal('2990.00'),
                'fabric': 'Chanderi Cotton',
                'occasion': 'Everyday Casual',
                'fit_type': 'Straight Tailored Fit',
                'neckline': 'Keyhole Round Neck',
                'care_instructions': 'Mild Handwash / Gentle Cycle',
                'color_name': 'Warm Ivory',
                'color_hex': '#EFE7DA',
                'primary_image': 'dresses/casual-ivory-kurti.jpg',
                'secondary_image': 'dresses/casual-ivory-kurti-detail.jpg',
                'rating': Decimal('4.8'),
                'review_count': 78,
                'is_trending': True,
                'is_new_arrival': True,
                'is_bestseller': True,
                'is_flash_deal': False,
            },
            {
                'name': 'Elena Midnight Navy Tailored Work Dress',
                'slug': 'elena-navy-tailored-work-dress',
                'sku': 'ZVH-BLZ-104',
                'brand_line': 'ZIVAAH WORKWEAR',
                'category': cat_map['coord-sets'],
                'collection': col_map['9-to-5-tailored'],
                'short_description': 'Boardroom-ready midnight navy tailored long-sleeve dress with pockets and clean piping.',
                'description': (
                    'Built for presentations and client meetings. Structured shoulder framing, breathable inner lining, '
                    'and tailored slash pockets give a poised, polished silhouette.'
                ),
                'price': Decimal('2890.00'),
                'mrp': Decimal('3790.00'),
                'fabric': 'Tailored Suiting',
                'occasion': 'Boardroom & Formal',
                'fit_type': 'Structured Fit & Flare',
                'neckline': 'Notched Collar V',
                'care_instructions': 'Gentle Wash / Dry Clean',
                'color_name': 'Midnight Navy',
                'color_hex': '#1A2D4F',
                'primary_image': 'dresses/work-navy-tailored.jpg',
                'secondary_image': 'dresses/work-navy-tailored-detail.jpg',
                'rating': Decimal('4.8'),
                'review_count': 39,
                'is_trending': True,
                'is_new_arrival': False,
                'is_bestseller': True,
                'is_flash_deal': True,
            },
            {
                'name': 'Sienna Burgundy Belted Casual Wrap',
                'slug': 'sienna-burgundy-casual-wrap',
                'sku': 'ZVH-CAS-105',
                'brand_line': 'ZIVAAH STUDIO',
                'category': cat_map['casual-maxis'],
                'collection': col_map['weekend-ease'],
                'short_description': 'Signature burgundy pleated casual wrap midi dress with soft blouson sleeves.',
                'description': (
                    'Effortlessly chic from Friday desk hours to Saturday coffee runs. Lightweight pleated fabric '
                    'packs flat without wrinkling and ties securely at the natural waist.'
                ),
                'price': Decimal('2390.00'),
                'mrp': Decimal('3190.00'),
                'fabric': 'Crepe Chiffon',
                'occasion': 'Weekend & Travel',
                'fit_type': 'Relaxed Wrap Fit',
                'neckline': 'Wrap V-Neck',
                'care_instructions': 'Cold Machine Wash',
                'color_name': 'Deep Burgundy',
                'color_hex': '#5A1426',
                'primary_image': 'dresses/casual-burgundy-wrap.jpg',
                'secondary_image': 'dresses/casual-burgundy-wrap-detail.jpg',
                'rating': Decimal('4.9'),
                'review_count': 46,
                'is_trending': True,
                'is_new_arrival': True,
                'is_bestseller': False,
                'is_flash_deal': True,
            },
            {
                'name': 'Rhea Sage Olive Pocketed Office Dress',
                'slug': 'rhea-sage-olive-office-dress',
                'sku': 'ZVH-WRK-106',
                'brand_line': 'ZIVAAH WORKWEAR',
                'category': cat_map['workwear-midis'],
                'collection': col_map['linen-cotton-loom'],
                'short_description': 'Earthy sage olive tailored long-sleeve dress with waist panel and utility pockets.',
                'description': (
                    'A refreshing neutral shift from black and grey workwear. Breathable woven suiting keeps you cool '
                    'through busy studio and office schedules.'
                ),
                'price': Decimal('2590.00'),
                'mrp': Decimal('3390.00'),
                'fabric': 'Pure Linen',
                'occasion': 'Office & Workwear',
                'fit_type': 'Tailored A-Line Fit',
                'neckline': 'Mandarin Collar',
                'care_instructions': 'Gentle Machine Wash',
                'color_name': 'Sage Olive',
                'color_hex': '#354F2E',
                'primary_image': 'dresses/work-olive-tailored.jpg',
                'secondary_image': 'dresses/work-olive-tailored-detail.jpg',
                'rating': Decimal('4.7'),
                'review_count': 33,
                'is_trending': False,
                'is_new_arrival': True,
                'is_bestseller': False,
                'is_flash_deal': False,
            },
            {
                'name': 'Clara Charcoal Slate Desk-to-Dinner Dress',
                'slug': 'clara-charcoal-slate-dress',
                'sku': 'ZVH-DSK-107',
                'brand_line': 'ZIVAAH WORKWEAR',
                'category': cat_map['desk-to-dinner'],
                'collection': col_map['desk-to-dinner-edit'],
                'short_description': 'Charcoal slate tailored office dress with subtle trim and deep side pockets.',
                'description': (
                    'Minimalist corporate polish with all-day stretch ease. Pair with loafers for work hours or swap '
                    'into heels for post-office dinners.'
                ),
                'price': Decimal('2790.00'),
                'mrp': Decimal('3590.00'),
                'fabric': 'Viscose Blend',
                'occasion': 'Desk to Dinner',
                'fit_type': 'Tailored A-Line Fit',
                'neckline': 'Keyhole V Collar',
                'care_instructions': 'Machine Wash Cold',
                'color_name': 'Charcoal Slate',
                'color_hex': '#36393F',
                'primary_image': 'dresses/work-charcoal-tailored.jpg',
                'secondary_image': 'dresses/work-charcoal-tailored-detail.jpg',
                'rating': Decimal('4.8'),
                'review_count': 28,
                'is_trending': True,
                'is_new_arrival': False,
                'is_bestseller': True,
                'is_flash_deal': False,
            },
            {
                'name': 'Maya Forest Green Pleated Casual Midi',
                'slug': 'maya-forest-green-casual-midi',
                'sku': 'ZVH-CAS-108',
                'brand_line': 'ZIVAAH EVERYDAY',
                'category': cat_map['wrap-belted'],
                'collection': col_map['weekend-ease'],
                'short_description': 'Breezy forest green micro-pleated wrap midi dress for casual Fridays and weekend brunches.',
                'description': (
                    'Soft airy drape with elastic-cuffed sheer sleeves that push up cleanly while working. '
                    'Zero-iron fabric makes morning outfit prep effortless.'
                ),
                'price': Decimal('2190.00'),
                'mrp': Decimal('2890.00'),
                'fabric': 'Crepe Chiffon',
                'occasion': 'Everyday Casual',
                'fit_type': 'Easy Wrap Fit',
                'neckline': 'Surplice V-Neck',
                'care_instructions': 'Machine Wash Gentle',
                'color_name': 'Forest Green',
                'color_hex': '#165338',
                'primary_image': 'dresses/casual-emerald-wrap.jpg',
                'secondary_image': 'dresses/casual-emerald-wrap-detail.jpg',
                'rating': Decimal('4.7'),
                'review_count': 41,
                'is_trending': False,
                'is_new_arrival': True,
                'is_bestseller': False,
                'is_flash_deal': True,
            },
            {
                'name': 'Kavya Indigo Slate Casual Pleated Dress',
                'slug': 'kavya-indigo-slate-casual-dress',
                'sku': 'ZVH-CAS-109',
                'brand_line': 'ZIVAAH EVERYDAY',
                'category': cat_map['casual-maxis'],
                'collection': col_map['weekend-ease'],
                'short_description': 'Relaxed indigo-blue pleated midi wrap dress made for travel and casual Fridays.',
                'description': (
                    'Cool-toned indigo wrap midi engineered for breathable daytime wear. Comfortable bodice alignment '
                    'with hidden modesty snap at the neckline.'
                ),
                'price': Decimal('2090.00'),
                'mrp': Decimal('2790.00'),
                'fabric': 'Cotton Poplin',
                'occasion': 'Everyday Casual',
                'fit_type': 'Relaxed Flared Fit',
                'neckline': 'Wrap V-Neck',
                'care_instructions': 'Machine Wash Cold',
                'color_name': 'Indigo Slate',
                'color_hex': '#2A446E',
                'primary_image': 'dresses/casual-indigo-wrap.jpg',
                'secondary_image': 'dresses/casual-indigo-wrap-detail.jpg',
                'rating': Decimal('4.6'),
                'review_count': 25,
                'is_trending': False,
                'is_new_arrival': True,
                'is_bestseller': False,
                'is_flash_deal': False,
            },
            {
                'name': 'Zoya Mauve Plum Everyday Wrap Midi',
                'slug': 'zoya-mauve-plum-wrap-midi',
                'sku': 'ZVH-CAS-110',
                'brand_line': 'ZIVAAH STUDIO',
                'category': cat_map['wrap-belted'],
                'collection': col_map['weekend-ease'],
                'short_description': 'Soft plum-mauve pleated wrap dress that transitions cleanly from office desk to coffee dates.',
                'description': (
                    'A flattering warm mauve tone paired with fluid micro-pleats and an easy self-tie belt for customized comfort.'
                ),
                'price': Decimal('2250.00'),
                'mrp': Decimal('2990.00'),
                'fabric': 'Viscose Blend',
                'occasion': 'Weekend & Travel',
                'fit_type': 'Adjustable Wrap Fit',
                'neckline': 'Surplice V-Neck',
                'care_instructions': 'Gentle Cold Wash',
                'color_name': 'Mauve Plum',
                'color_hex': '#633753',
                'primary_image': 'dresses/casual-mauve-wrap.jpg',
                'secondary_image': 'dresses/casual-mauve-wrap-detail.jpg',
                'rating': Decimal('4.8'),
                'review_count': 34,
                'is_trending': True,
                'is_new_arrival': True,
                'is_bestseller': False,
                'is_flash_deal': True,
            },
            {
                'name': 'Meera Charcoal Minimalist Pleated Work Dress',
                'slug': 'meera-charcoal-pleated-work-dress',
                'sku': 'ZVH-WRK-111',
                'brand_line': 'ZIVAAH WORKWEAR',
                'category': cat_map['workwear-midis'],
                'collection': col_map['9-to-5-tailored'],
                'short_description': 'Crisp charcoal grey pleated work midi with full sleeves and cinched waist tie.',
                'description': (
                    'A wardrobe staple for formal meetings and travel days. Zero-crease pleats stay sharp straight out of a suitcase.'
                ),
                'price': Decimal('2390.00'),
                'mrp': Decimal('3090.00'),
                'fabric': 'Viscose Blend',
                'occasion': 'Boardroom & Formal',
                'fit_type': 'Classic Belted Fit',
                'neckline': 'V-Neck Wrap',
                'care_instructions': 'Cold Machine Wash',
                'color_name': 'Charcoal Slate',
                'color_hex': '#3A3B3F',
                'primary_image': 'dresses/casual-charcoal-wrap.jpg',
                'secondary_image': 'dresses/casual-charcoal-wrap-detail.jpg',
                'rating': Decimal('4.8'),
                'review_count': 47,
                'is_trending': False,
                'is_new_arrival': False,
                'is_bestseller': True,
                'is_flash_deal': False,
            },
            {
                'name': 'Ira Champagne Layering Slip Midi',
                'slug': 'ira-champagne-layering-slip-midi',
                'sku': 'ZVH-DSK-112',
                'brand_line': 'ZIVAAH STUDIO',
                'category': cat_map['desk-to-dinner'],
                'collection': col_map['desk-to-dinner-edit'],
                'short_description': 'Bias-cut champagne satin midi designed to layer under an office blazer or worn solo after hours.',
                'description': (
                    'Your ultimate desk-to-dinner layering essential. Wear under a crisp linen blazer during work hours, '
                    'then slip off the jacket for an effortless evening silhouette.'
                ),
                'price': Decimal('2490.00'),
                'mrp': Decimal('3290.00'),
                'fabric': 'Matte Satin',
                'occasion': 'Desk to Dinner',
                'fit_type': 'Bias Skim Fit',
                'neckline': 'Soft Cowl Neck',
                'care_instructions': 'Cold Gentle Wash',
                'color_name': 'Champagne Sand',
                'color_hex': '#DFC086',
                'primary_image': 'dresses/work-champagne-midi.jpg',
                'secondary_image': 'dresses/work-champagne-midi-detail.jpg',
                'rating': Decimal('4.7'),
                'review_count': 31,
                'is_trending': False,
                'is_new_arrival': True,
                'is_bestseller': True,
                'is_flash_deal': False,
            },
        ]

        sample_reviews = [
            ('Aanya Kapoor', 5, 'My new go-to office dress!', 'Super comfortable for a full 10-hour workday and the pockets fit my phone easily without bulging.'),
            ('Meera Nair', 5, 'Zero wrinkles even after commute', 'Wore this through a 1-hour metro ride and an afternoon client meeting — still looked freshly pressed.'),
        ]

        for data in dresses_data:
            dress = Dress.objects.create(**data)
            for sz, stk in [('XS', 6), ('S', 12), ('M', 16), ('L', 12), ('XL', 8), ('XXL', 4)]:
                DressVariant.objects.create(dress=dress, size=sz, stock=stk)
            DressGalleryImage.objects.create(
                dress=dress, image=data['primary_image'], caption='Full Silhouette', display_order=1
            )
            if data.get('secondary_image'):
                DressGalleryImage.objects.create(
                    dress=dress, image=data['secondary_image'], caption='Fabric & Tailoring Detail', display_order=2
                )
            for r_name, r_rating, r_title, r_comment in sample_reviews:
                Review.objects.create(
                    dress=dress,
                    reviewer_name=r_name,
                    rating=r_rating,
                    title=r_title,
                    comment=r_comment,
                )

        # Seed shoppable Dress Reels / Video Shorts
        reel_specs = [
            (
                'Anya Maroon Dress — 9-to-5 Motion Check',
                'See the tailored A-line drape, collar piping, and concealed side pockets.',
                'anya-maroon-pocketed-work-dress',
                'reels/reel-maroon-work.mp4',
                '0:05',
                420,
                1,
            ),
            (
                'Nora Espresso Wrap — Zero-Wrinkle Commute',
                'Watch the sunray micro-pleats flow effortlessly from metro to meetings.',
                'nora-espresso-pleated-wrap-midi',
                'reels/reel-espresso-wrap.mp4',
                '0:05',
                385,
                2,
            ),
            (
                'Tara Ivory Chanderi — Everyday Breathable Fit',
                'Lightweight Chanderi cotton-blend work kurti styled for warm office days.',
                'tara-ivory-chanderi-kurti',
                'reels/reel-ivory-kurti.mp4',
                '0:05',
                310,
                3,
            ),
            (
                'Elena Navy Work Dress — Boardroom Ready',
                'Crisp sleeve tailoring and structured polish from morning standups onward.',
                'elena-navy-tailored-work-dress',
                'reels/reel-navy-tailored.mp4',
                '0:05',
                275,
                4,
            ),
        ]
        for title, caption, d_slug, v_file, dur, views, order in reel_specs:
            linked = Dress.objects.filter(slug=d_slug).first()
            if linked and not linked.video:
                linked.video = v_file
                linked.save(update_fields=['video'])
            DressReel.objects.create(
                title=title,
                caption=caption,
                dress=linked,
                video_file=v_file,
                duration_label=dur,
                views_count=views,
                display_order=order,
                is_active=True,
            )

        # Starter admin verified above
        self.stdout.write(self.style.SUCCESS(
            f'Seeded Zivaah Office & Casual DB: {Category.objects.count()} categories, '
            f'{Collection.objects.count()} collections, {HeroBanner.objects.count()} banners, '
            f'{Dress.objects.count()} dresses, {DressReel.objects.count()} reels.'
        ))
