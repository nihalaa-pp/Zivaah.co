import io
import json
import os
from pathlib import Path
import tempfile
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.test import TestCase, override_settings
from PIL import Image

from .models import AuthToken, Cart, Category, Dress, DressReel, OfferNotificationLog, Order, StoredMediaFile, WishlistItem
from .notifications import normalize_whatsapp_number


def _make_test_image(name='test.jpg'):
    buf = io.BytesIO()
    Image.new('RGB', (120, 160), (78, 14, 34)).save(buf, format='JPEG')
    return SimpleUploadedFile(name, buf.getvalue(), content_type='image/jpeg')


def _make_test_video(name='test.mp4'):
    return SimpleUploadedFile(name, b'\x00\x00\x00\x18ftypmp42\x00\x00\x00\x00mp42isom', content_type='video/mp4')


@override_settings(SYNC_NOTIFICATIONS=True)
class ZivaahDecoupledBackendTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command('seed_zivaah')

    def test_cors_preflight_and_bootstrap_home_apis(self):
        opt_res = self.client.options('/api/home/', HTTP_ORIGIN='https://zivaah-store.vercel.app')
        self.assertEqual(opt_res.status_code, 200)
        self.assertEqual(opt_res['Access-Control-Allow-Origin'], 'https://zivaah-store.vercel.app')

        boot = self.client.get('/api/bootstrap/', HTTP_X_ZIVAAH_SESSION='sess-123')
        self.assertEqual(boot.status_code, 200)
        self.assertEqual(boot.json()['session_key'], 'sess-123')

        home = self.client.get('/api/home/')
        self.assertEqual(home.status_code, 200)
        payload = home.json()
        self.assertGreaterEqual(len(payload['trending_dresses']), 1)
        self.assertGreaterEqual(len(payload['reels']), 1)

    def test_shop_detail_reels_and_search_apis(self):
        shop = self.client.get('/api/shop/', {'category': 'workwear-midis', 'sort': 'price_asc'})
        self.assertEqual(shop.status_code, 200)
        self.assertGreaterEqual(shop.json()['total_count'], 1)

        dress = Dress.objects.get(slug='anya-maroon-pocketed-work-dress')
        detail = self.client.get(f'/api/dresses/{dress.slug}/')
        self.assertEqual(detail.status_code, 200)
        self.assertTrue(detail.json()['dress']['has_video'])

        rev = self.client.post(
            f'/api/dresses/{dress.slug}/review/',
            data=json.dumps({'reviewer_name': 'Kavya', 'rating': 5, 'title': 'Great fit', 'comment': 'Love the pockets!'}),
            content_type='application/json',
        )
        self.assertEqual(rev.status_code, 200)

        reels = self.client.get('/api/reels/')
        self.assertEqual(reels.status_code, 200)
        reel_id = reels.json()['reels'][0]['id']
        v_res = self.client.post(f'/api/reels/{reel_id}/view/')
        self.assertEqual(v_res.status_code, 200)

        search = self.client.get('/api/search/', {'q': 'Wrap'})
        self.assertEqual(search.status_code, 200)
        self.assertGreater(len(search.json()['dresses']), 0)

    def test_customer_auth_bag_checkout_pdf_invoice_and_chatbot(self):
        sk = 'guest-session-abc'
        dress = Dress.objects.get(slug='anya-maroon-pocketed-work-dress')
        second_dress = Dress.objects.filter(is_active=True).exclude(id=dress.id).first()

        # 1. Guest Wishlist is blocked (401 auth required)
        w_guest = self.client.post(
            '/api/wishlist/toggle/',
            data=json.dumps({'dress_id': dress.id}),
            content_type='application/json',
            HTTP_X_ZIVAAH_SESSION=sk,
        )
        self.assertEqual(w_guest.status_code, 401)
        self.assertTrue(w_guest.json()['auth_required'])
        self.assertEqual(self.client.get('/api/wishlist/', HTTP_X_ZIVAAH_SESSION=sk).status_code, 401)

        # 2. Guest Bag add & promo work cleanly
        bag_add = self.client.post(
            '/api/bag/add/',
            data=json.dumps({'dress_id': dress.id, 'size': 'M', 'quantity': 1}),
            content_type='application/json',
            HTTP_X_ZIVAAH_SESSION=sk,
        )
        self.assertEqual(bag_add.status_code, 200)
        self.assertEqual(bag_add.json()['bag']['item_count'], 1)

        promo = self.client.post(
            '/api/bag/promo/',
            data=json.dumps({'promo_code': 'WORKWEAR20'}),
            content_type='application/json',
            HTTP_X_ZIVAAH_SESSION=sk,
        )
        self.assertGreater(promo.json()['bag']['discount_amount'], 0)

        # 3. Guest Checkout is blocked (401 auth required)
        self.assertEqual(
            self.client.get('/api/checkout/summary/', HTTP_X_ZIVAAH_SESSION=sk).status_code,
            401,
        )
        co_guest = self.client.post(
            '/api/checkout/',
            data=json.dumps({
                'full_name': 'Sneha Menon',
                'email': 'sneha@example.com',
                'phone': '9847012345',
                'address_line': '22 MG Road',
                'city': 'Kochi',
                'state': 'Kerala',
                'pincode': '682016',
            }),
            content_type='application/json',
            HTTP_X_ZIVAAH_SESSION=sk,
        )
        self.assertEqual(co_guest.status_code, 401)
        self.assertTrue(co_guest.json()['auth_required'])

        # 4. Register customer merges guest bag + promo into account Cart
        reg = self.client.post(
            '/api/auth/register/',
            data=json.dumps({
                'full_name': 'Sneha Menon',
                'email': 'sneha@example.com',
                'phone': '9847012345',
                'password': 'password123',
                'confirm_password': 'password123',
            }),
            content_type='application/json',
            HTTP_X_ZIVAAH_SESSION=sk,
        )
        self.assertEqual(reg.status_code, 200)
        token = reg.json()['token']
        self.assertEqual(reg.json()['bag']['item_count'], 1)
        self.assertEqual(reg.json()['bag']['promo_code'], 'WORKWEAR20')
        self.assertFalse(Cart.objects.filter(session_key=sk).exists())

        # Cross-device bag sync via Bearer token only
        other_dev_bag = self.client.get(
            '/api/bag/',
            HTTP_X_ZIVAAH_SESSION='other-device-session',
            HTTP_AUTHORIZATION=f'Bearer {token}',
        )
        self.assertEqual(other_dev_bag.json()['bag']['item_count'], 1)

        # 5. Authenticated Wishlist works & syncs by user
        w_auth = self.client.post(
            '/api/wishlist/toggle/',
            data=json.dumps({'dress_id': dress.id}),
            content_type='application/json',
            HTTP_AUTHORIZATION=f'Bearer {token}',
        )
        self.assertEqual(w_auth.status_code, 200)
        self.assertTrue(w_auth.json()['wishlisted'])
        self.assertEqual(WishlistItem.objects.filter(user__email='sneha@example.com').count(), 1)
        self.assertEqual(
            self.client.get('/api/wishlist/', HTTP_AUTHORIZATION=f'Bearer {token}').json()['count'],
            1,
        )

        # 6. Checkout with Bearer Token succeeds and clears user Cart
        co = self.client.post(
            '/api/checkout/',
            data=json.dumps({
                'full_name': 'Sneha Menon',
                'email': 'sneha@example.com',
                'phone': '9847012345',
                'address_line': '22 MG Road',
                'city': 'Kochi',
                'state': 'Kerala',
                'pincode': '682016',
                'payment_method': 'UPI',
            }),
            content_type='application/json',
            HTTP_X_ZIVAAH_SESSION=sk,
            HTTP_AUTHORIZATION=f'Bearer {token}',
        )
        self.assertEqual(co.status_code, 200)
        order_no = co.json()['order_number']
        self.assertEqual(Cart.objects.get(user__email='sneha@example.com').items.count(), 0)

        # 7. Returning login merges new guest bag items cleanly
        guest_sk2 = 'guest-session-second'
        self.client.post(
            '/api/bag/add/',
            data=json.dumps({'dress_id': second_dress.id, 'size': 'L', 'quantity': 2}),
            content_type='application/json',
            HTTP_X_ZIVAAH_SESSION=guest_sk2,
        )
        login_res = self.client.post(
            '/api/auth/login/',
            data=json.dumps({'username': 'sneha@example.com', 'password': 'password123'}),
            content_type='application/json',
            HTTP_X_ZIVAAH_SESSION=guest_sk2,
        )
        self.assertEqual(login_res.status_code, 200)
        self.assertEqual(login_res.json()['bag']['item_count'], 2)

        # My Orders API
        my_orders = self.client.get('/api/account/orders/', HTTP_AUTHORIZATION=f'Bearer {token}')
        self.assertEqual(my_orders.status_code, 200)
        self.assertEqual(my_orders.json()['orders'][0]['order_number'], order_no)

        # PDF Invoice download & permission check
        pdf = self.client.get(f'/api/orders/{order_no}/invoice.pdf', {'token': token})
        self.assertEqual(pdf.status_code, 200)
        self.assertEqual(pdf['Content-Type'], 'application/pdf')
        self.assertTrue(pdf.content.startswith(b'%PDF-'))

        forbidden = self.client.get(f'/api/orders/{order_no}/invoice.pdf')
        self.assertEqual(forbidden.status_code, 403)

        # Chatbot API
        bot = self.client.post(
            '/api/chatbot/',
            data=json.dumps({'message': f'Track order {order_no}'}),
            content_type='application/json',
            HTTP_AUTHORIZATION=f'Bearer {token}',
        )
        self.assertEqual(bot.status_code, 200)
        self.assertIn(order_no, bot.json()['reply'])

        contact_bot = self.client.post(
            '/api/chatbot/',
            data=json.dumps({'message': 'Contact phone and instagram'}),
            content_type='application/json',
        )
        self.assertEqual(contact_bot.status_code, 200)
        self.assertIn('zivaah.co@gmail.com', contact_bot.json()['reply'])
        self.assertIn('83300 72698', contact_bot.json()['reply'])

    def test_admin_api_token_auth_dress_and_reel_crud(self):
        # Unauthenticated blocked
        self.assertEqual(self.client.get('/api/manage/dashboard/').status_code, 401)

        # Admin login (case-insensitive username)
        login_res = self.client.post(
            '/api/manage/login/',
            data=json.dumps({'username': 'Admin', 'password': 'Zivaah@2026'}),
            content_type='application/json',
        )
        self.assertEqual(login_res.status_code, 200)
        admin_token = login_res.json()['token']

        cat_res = self.client.get('/api/manage/categories/', HTTP_AUTHORIZATION=f'Bearer {admin_token}')
        self.assertEqual(cat_res.status_code, 200)
        cat_names = [c['name'] for c in cat_res.json()['categories']]
        col_names = [c['name'] for c in cat_res.json()['collections']]
        self.assertIn('Maxi Dress', cat_names)
        self.assertIn('Everyday Elegance', col_names)

        with tempfile.TemporaryDirectory() as tmp_media:
            with override_settings(MEDIA_ROOT=tmp_media):
                cat = Category.objects.first()
                create_dress = self.client.post(
                    '/api/manage/dresses/',
                    {
                        'name': 'Riva Olive Work Shirt Dress',
                        'category': cat.id,
                        'price': '2150',
                        'mrp': '2890',
                        'is_active': 'on',
                        'primary_image': _make_test_image('riva.jpg'),
                        'video': _make_test_video('riva.mp4'),
                    },
                    HTTP_AUTHORIZATION=f'Bearer {admin_token}',
                )
                self.assertEqual(create_dress.status_code, 200)
                new_id = create_dress.json()['dress']['id']

                # Edit existing dress with long occasion/care text, 2 images, and URL auto-prefix
                edit_dress = self.client.post(
                    f'/api/manage/dresses/{new_id}/',
                    {
                        'name': 'Riva Ivory Everyday Casual Dress',
                        'category': cat.id,
                        'price': '2250',
                        'mrp': '2990',
                        'occasion': 'Casual, Day Out, Brunch, Everyday Workwear & Travel Editions',
                        'care_instructions': (
                            'Hand wash separately in cold water. Use mild detergent. Do not bleach. '
                            'Do not soak for a long time. Dry in shade away from direct heat.'
                        ),
                        'is_active': 'on',
                        'primary_image': _make_test_image('p1.jpg'),
                        'secondary_image': _make_test_image('p2.jpg'),
                    },
                    HTTP_AUTHORIZATION=f'Bearer {admin_token}',
                )
                self.assertEqual(edit_dress.status_code, 200)
                self.assertEqual(edit_dress.json()['dress']['name'], 'Riva Ivory Everyday Casual Dress')

                # Duplicate SKU returns clean 400 JSON rather than 500
                existing_sku = Dress.objects.exclude(id=new_id).first().sku
                dup_res = self.client.post(
                    f'/api/manage/dresses/{new_id}/',
                    {
                        'name': 'Dup SKU Test',
                        'category': cat.id,
                        'sku': existing_sku,
                        'price': '1990',
                        'mrp': '2490',
                    },
                    HTTP_AUTHORIZATION=f'Bearer {admin_token}',
                )
                self.assertEqual(dup_res.status_code, 400)
                self.assertIn('SKU', dup_res.json()['message'])

                create_reel = self.client.post(
                    '/api/manage/reels/',
                    {
                        'title': 'Riva Olive Try-On',
                        'dress': new_id,
                        'video_file': _make_test_video('reel.mp4'),
                        'is_active': 'on',
                    },
                    HTTP_AUTHORIZATION=f'Bearer {admin_token}',
                )
                self.assertEqual(create_reel.status_code, 200)
                self.assertTrue(DressReel.objects.filter(title='Riva Olive Try-On').exists())

    @override_settings(SYNC_NOTIFICATIONS=True)
    def test_offer_notifications_on_register_preferences_and_admin_campaigns(self):
        self.assertEqual(normalize_whatsapp_number('9847012345'), '919847012345')
        self.assertEqual(normalize_whatsapp_number('+91 98470-12345'), '919847012345')

        reg = self.client.post(
            '/api/auth/register/',
            data=json.dumps({
                'full_name': 'Meera Nair',
                'email': 'meera@example.com',
                'phone': '9847012345',
                'password': 'password123',
                'confirm_password': 'password123',
                'offers_opt_in': True,
            }),
            content_type='application/json',
        )
        self.assertEqual(reg.status_code, 200)
        self.assertTrue(reg.json()['offer_dispatched'])
        token = reg.json()['token']

        # Both Email and WhatsApp welcome offer logs created
        self.assertEqual(
            OfferNotificationLog.objects.filter(
                user__email='meera@example.com', trigger='WELCOME', channel='EMAIL'
            ).count(),
            1,
        )
        self.assertEqual(
            OfferNotificationLog.objects.filter(
                user__email='meera@example.com', trigger='WELCOME', channel='WHATSAPP'
            ).count(),
            1,
        )

        # Customer preferences update
        pref = self.client.post(
            '/api/account/preferences/',
            data=json.dumps({'phone': '+91 98470 55555', 'offers_opt_in': True}),
            content_type='application/json',
            HTTP_AUTHORIZATION=f'Bearer {token}',
        )
        self.assertEqual(pref.status_code, 200)

        # Admin Campaigns API list + broadcast
        admin_token = self.client.post(
            '/api/manage/login/',
            data=json.dumps({'username': 'admin', 'password': 'Zivaah@2026'}),
            content_type='application/json',
        ).json()['token']

        camp_list = self.client.get('/api/manage/campaigns/', HTTP_AUTHORIZATION=f'Bearer {admin_token}')
        self.assertEqual(camp_list.status_code, 200)
        recs = camp_list.json()['recipients']
        self.assertTrue(any(r['email'] == 'meera@example.com' and 'wa.me/919847055555' in r['wa_link'] for r in recs))

        camp_send = self.client.post(
            '/api/manage/campaigns/',
            data=json.dumps({
                'subject': 'Weekend Workwear Drop',
                'headline': '20% Off Office Dresses',
                'promo_code': 'WORKWEAR20',
                'message': 'Limited-time offer!',
                'send_email': True,
                'send_whatsapp': True,
            }),
            content_type='application/json',
            HTTP_AUTHORIZATION=f'Bearer {admin_token}',
        )
        self.assertEqual(camp_send.status_code, 200)
        self.assertEqual(
            OfferNotificationLog.objects.filter(trigger='CAMPAIGN', promo_code='WORKWEAR20').count(),
            2,
        )

    def test_stateless_signed_tokens_survive_db_token_reset_and_reject_invalid(self):
        admin_res = self.client.post(
            '/api/manage/login/',
            data=json.dumps({'username': 'admin', 'password': 'Zivaah@2026'}),
            content_type='application/json',
        )
        self.assertEqual(admin_res.status_code, 200)
        admin_token = admin_res.json()['token']
        self.assertTrue(admin_token.startswith('ztok.'))

        reg_res = self.client.post(
            '/api/auth/register/',
            data=json.dumps({
                'full_name': 'Diya Menon',
                'email': 'diya@example.com',
                'phone': '9847011122',
                'password': 'password123',
                'confirm_password': 'password123',
            }),
            content_type='application/json',
        )
        self.assertEqual(reg_res.status_code, 200)
        cust_token = reg_res.json()['token']
        self.assertTrue(cust_token.startswith('ztok.'))

        # Simulate container/SQLite reset losing all DB AuthToken rows
        AuthToken.objects.all().delete()

        # Admin dress update & customer endpoint both succeed with signed tokens
        dress = Dress.objects.first()
        edit_res = self.client.post(
            f'/api/manage/dresses/{dress.id}/',
            {
                'name': dress.name,
                'category': dress.category_id,
                'price': str(dress.price),
                'mrp': str(dress.mrp),
                'is_active': 'on',
            },
            HTTP_AUTHORIZATION=f'Bearer {admin_token}',
        )
        self.assertEqual(edit_res.status_code, 200)

        orders_res = self.client.get('/api/account/orders/', HTTP_AUTHORIZATION=f'Bearer {cust_token}')
        self.assertEqual(orders_res.status_code, 200)

        # Tampered token rejected
        bad_res = self.client.get(
            '/api/manage/dresses/',
            HTTP_AUTHORIZATION=f'Bearer {admin_token[:-4]}XXXX',
        )
        self.assertEqual(bad_res.status_code, 401)

        # Demoting admin rejects signed admin token
        User = get_user_model()
        admin_user = User.objects.get(username='admin')
        admin_user.is_staff = False
        admin_user.save(update_fields=['is_staff'])
        demoted_res = self.client.get(
            '/api/manage/dresses/',
            HTTP_AUTHORIZATION=f'Bearer {admin_token}',
        )
        self.assertEqual(demoted_res.status_code, 401)
        admin_user.is_staff = True
        admin_user.save(update_fields=['is_staff'])

        # Legacy DB AuthToken compatibility still works
        legacy_tok = AuthToken.objects.create(user=admin_user)
        legacy_res = self.client.get(
            '/api/manage/dresses/',
            HTTP_AUTHORIZATION=f'Bearer {legacy_tok.key}',
        )
        self.assertEqual(legacy_res.status_code, 200)

    def test_persistent_media_survives_disk_wipe_and_health_reports_ephemeral_warning(self):
        admin_res = self.client.post(
            '/api/manage/login/',
            data=json.dumps({'username': 'admin', 'password': 'Zivaah@2026'}),
            content_type='application/json',
        )
        admin_token = admin_res.json()['token']
        dress = Dress.objects.first()

        img_file = _make_test_image('custom-silk.jpg')
        expected_bytes = img_file.read()
        img_file.seek(0)

        with tempfile.TemporaryDirectory() as tmp_media:
            with override_settings(MEDIA_ROOT=tmp_media):
                edit_res = self.client.post(
                    f'/api/manage/dresses/{dress.id}/',
                    {
                        'name': 'Custom Persisted Silk Dress',
                        'category': dress.category_id,
                        'price': '2590',
                        'mrp': '3290',
                        'is_active': 'on',
                        'primary_image': img_file,
                    },
                    HTTP_AUTHORIZATION=f'Bearer {admin_token}',
                )
                self.assertEqual(edit_res.status_code, 200)
                dress.refresh_from_db()
                rel_name = dress.primary_image.name
                stored = StoredMediaFile.objects.filter(name=rel_name).first()
                self.assertIsNotNone(stored)
                self.assertEqual(bytes(stored.data), expected_bytes)

                # Simulate Render container disk wipe removing all files inside MEDIA_ROOT
                disk_file = Path(tmp_media) / rel_name
                self.assertTrue(disk_file.exists())
                disk_file.unlink()
                self.assertFalse(disk_file.exists())

                # Media endpoint still serves exact bytes from DB & re-hydrates local cache
                media_res = self.client.get(f'/media/{rel_name}')
                self.assertEqual(media_res.status_code, 200)
                served_bytes = b''.join(media_res.streaming_content) if getattr(media_res, 'streaming', False) else media_res.content
                self.assertEqual(served_bytes, expected_bytes)
                self.assertTrue(disk_file.exists())

                # Path traversal attempts blocked with 404
                self.assertEqual(self.client.get('/media/../../settings.py').status_code, 404)

        # Health endpoint warns when RENDER env var is set with SQLite
        local_health = self.client.get('/health/').json()
        self.assertEqual(local_health['storage_status']['database_mode'], 'sqlite')
        self.assertFalse(local_health['storage_status']['ephemeral_warning'])

        with patch.dict(os.environ, {'RENDER': 'true'}, clear=False):
            render_health = self.client.get('/health/').json()
            self.assertTrue(render_health['storage_status']['ephemeral_warning'])
            self.assertFalse(render_health['storage_status']['persistent'])
