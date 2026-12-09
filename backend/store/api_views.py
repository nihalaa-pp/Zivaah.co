from decimal import Decimal
import json
import re

from django.contrib.auth import authenticate, get_user_model
from django.core.signing import BadSignature, SignatureExpired, TimestampSigner
from django.db.models import Avg, F, Q
from django.http import HttpResponse, HttpResponseForbidden, JsonResponse
from django.shortcuts import get_object_or_404
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_GET, require_http_methods, require_POST

from .invoice import generate_order_invoice_pdf
from .notifications import dispatch_login_welcome_offers, dispatch_newsletter_welcome, resolve_store_url
from .models import (
    AuthToken,
    Cart,
    CartItem,
    Category,
    Collection,
    CustomerProfile,
    Dress,
    DressReel,
    HeroBanner,
    NewsletterSubscriber,
    Order,
    OrderItem,
    Review,
    WishlistItem,
)


def abs_url(request, field_or_url):
    if not field_or_url:
        return ''
    url = field_or_url.url if hasattr(field_or_url, 'url') else str(field_or_url)
    if not url:
        return ''
    if url.startswith('http://') or url.startswith('https://'):
        return url
    return request.build_absolute_uri(url)


_TOKEN_SIGNER = TimestampSigner(salt='zivaah-auth')
_SIGNED_TOKEN_PREFIX = 'ztok.'
_TOKEN_MAX_AGE_SECONDS = 30 * 24 * 3600


def issue_auth_token(user):
    """Issue an HMAC-signed token so sessions survive ephemeral DB resets."""
    payload = f'{user.id}:{user.username}:{1 if user.is_staff else 0}'
    return _SIGNED_TOKEN_PREFIX + _TOKEN_SIGNER.sign(payload)


def get_token_user(request):
    auth = request.headers.get('Authorization', '')
    token_key = ''
    if auth.startswith('Bearer '):
        token_key = auth[7:].strip()
    elif request.GET.get('token'):
        token_key = request.GET.get('token', '').strip()
    if not token_key:
        return None
    if token_key.startswith(_SIGNED_TOKEN_PREFIX):
        try:
            raw = _TOKEN_SIGNER.unsign(
                token_key[len(_SIGNED_TOKEN_PREFIX):],
                max_age=_TOKEN_MAX_AGE_SECONDS,
            )
            uid_str, username, staff_flag = raw.split(':', 2)
            uid = int(uid_str)
        except (BadSignature, SignatureExpired, ValueError):
            return None
        user = get_user_model().objects.filter(id=uid, username=username, is_active=True).first()
        if not user or (staff_flag == '1' and not user.is_staff):
            return None
        return user
    tok = AuthToken.objects.select_related('user').filter(key=token_key).first()
    return tok.user if tok and tok.user.is_active else None


def get_session_key(request):
    key = (
        request.headers.get('X-Zivaah-Session')
        or request.GET.get('session')
        or ''
    ).strip()
    if key:
        return key[:64]
    if not request.session.session_key:
        request.session.create()
    return request.session.session_key


def parse_body(request):
    if request.content_type and 'application/json' in request.content_type:
        try:
            return json.loads(request.body.decode('utf-8'))
        except Exception:
            return {}
    return request.POST


def serialize_category(request, c):
    return {
        'id': c.id,
        'name': c.name,
        'slug': c.slug,
        'subtitle': c.subtitle,
        'image': abs_url(request, c.image),
        'display_order': c.display_order,
    }


def serialize_collection(request, col):
    return {
        'id': col.id,
        'name': col.name,
        'slug': col.slug,
        'tagline': col.tagline,
        'description': col.description,
        'accent_badge': col.accent_badge,
        'banner_image': abs_url(request, col.banner_image),
    }


def serialize_banner(request, b):
    return {
        'id': b.id,
        'eyebrow': b.eyebrow,
        'title': b.title,
        'subtitle': b.subtitle,
        'cta_text': b.cta_text,
        'cta_url': _frontend_route(b.cta_url),
        'secondary_cta_text': b.secondary_cta_text,
        'secondary_cta_url': _frontend_route(b.secondary_cta_url),
        'badge_text': b.badge_text,
        'image': abs_url(request, b.image),
    }


def _frontend_route(path):
    """Map Django-style paths like /shop/?tag=new to clean HTML file routes."""
    if not path:
        return ''
    if path.startswith('/shop/'):
        return 'shop.html' + path[len('/shop/'):]
    if path.startswith('/atelier/'):
        return 'atelier.html'
    if path.startswith('/reels/'):
        return 'reels.html'
    return path


def serialize_dress_card(request, d):
    return {
        'id': d.id,
        'name': d.name,
        'slug': d.slug,
        'sku': d.sku,
        'brand_line': d.brand_line,
        'category': {'name': d.category.name, 'slug': d.category.slug},
        'collection': {'name': d.collection.name, 'slug': d.collection.slug} if d.collection else None,
        'short_description': d.short_description,
        'price': float(d.price),
        'mrp': float(d.mrp),
        'discount_percent': d.discount_percent,
        'savings': float(d.savings),
        'fabric': d.fabric,
        'occasion': d.occasion,
        'fit_type': d.fit_type,
        'color_name': d.color_name,
        'color_hex': d.color_hex,
        'primary_image': abs_url(request, d.primary_image),
        'secondary_image': abs_url(request, d.secondary_image),
        'has_video': d.has_video,
        'rating': float(d.rating),
        'review_count': d.review_count,
        'is_trending': d.is_trending,
        'is_new_arrival': d.is_new_arrival,
        'is_bestseller': d.is_bestseller,
        'is_flash_deal': d.is_flash_deal,
        'url': f'dress.html?slug={d.slug}',
        'variants': [
            {'size': v.size, 'stock': v.stock}
            for v in d.variants.all()
        ],
    }


def serialize_reel(request, r):
    d = r.dress
    return {
        'id': r.id,
        'title': r.title,
        'caption': r.caption,
        'duration_label': r.duration_label,
        'views_count': r.views_count,
        'video_src': abs_url(request, r.video_file) if r.video_file else (r.video_url if not r.embed_url else ''),
        'embed_url': r.embed_url,
        'poster_url': abs_url(request, r.thumbnail) if r.thumbnail else (abs_url(request, d.primary_image) if d else ''),
        'dress': {
            'id': d.id,
            'name': d.name,
            'slug': d.slug,
            'price': float(d.price),
            'primary_image': abs_url(request, d.primary_image),
            'url': f'dress.html?slug={d.slug}',
        } if d else None,
    }


def serialize_cart(request, cart):
    items = []
    for item in cart.items.select_related('dress'):
        items.append({
            'id': item.id,
            'dress_id': item.dress_id,
            'dress_name': item.dress.name,
            'dress_slug': item.dress.slug,
            'brand_line': item.dress.brand_line,
            'color_name': item.dress.color_name,
            'image': abs_url(request, item.dress.primary_image),
            'url': f'dress.html?slug={item.dress.slug}',
            'size': item.size,
            'quantity': item.quantity,
            'unit_price': float(item.dress.price),
            'line_total': float(item.line_total),
        })
    return {
        'item_count': cart.item_count,
        'promo_code': cart.promo_code,
        'subtotal': float(cart.subtotal),
        'discount_amount': float(cart.discount_amount),
        'shipping_fee': float(cart.shipping_fee),
        'total': float(cart.total),
        'free_shipping_remaining': float(cart.free_shipping_remaining),
        'free_shipping_progress': cart.free_shipping_progress,
        'items': items,
    }


def serialize_order(request, o):
    return {
        'id': o.id,
        'order_number': o.order_number,
        'full_name': o.full_name,
        'email': o.email,
        'phone': o.phone,
        'address_line': o.address_line,
        'city': o.city,
        'state': o.state,
        'pincode': o.pincode,
        'payment_method': o.payment_method,
        'payment_label': o.get_payment_method_display(),
        'promo_code': o.promo_code,
        'subtotal': float(o.subtotal),
        'discount_amount': float(o.discount_amount),
        'shipping_fee': float(o.shipping_fee),
        'total_amount': float(o.total_amount),
        'status': o.status,
        'created_at': o.created_at.strftime('%b %d, %Y'),
        'items': [
            {
                'dress_name': it.dress_name,
                'size': it.size,
                'quantity': it.quantity,
                'unit_price': float(it.unit_price),
                'line_total': float(it.line_total),
                'image': abs_url(request, it.dress.primary_image) if it.dress and it.dress.primary_image else '',
            }
            for it in o.items.select_related('dress')
        ],
    }


def _merge_guest_state_to_user(sk, user):
    if not user:
        return None
    user_cart, _ = Cart.objects.get_or_create(user=user, defaults={'session_key': None})
    if sk:
        guest_cart = Cart.objects.filter(session_key=sk, user__isnull=True).first()
        if guest_cart:
            for g_item in guest_cart.items.select_related('dress'):
                existing = CartItem.objects.filter(
                    cart=user_cart, dress=g_item.dress, size=g_item.size
                ).first()
                if existing:
                    existing.quantity = min(10, existing.quantity + g_item.quantity)
                    existing.save(update_fields=['quantity'])
                else:
                    CartItem.objects.create(
                        cart=user_cart,
                        dress=g_item.dress,
                        size=g_item.size,
                        quantity=g_item.quantity,
                    )
            if guest_cart.promo_code and not user_cart.promo_code:
                user_cart.promo_code = guest_cart.promo_code
                user_cart.save(update_fields=['promo_code'])
            guest_cart.delete()

        legacy_wishes = list(WishlistItem.objects.filter(session_key=sk, user__isnull=True))
        for lw in legacy_wishes:
            WishlistItem.objects.get_or_create(user=user, dress=lw.dress)
            lw.delete()

        Order.objects.filter(session_key=sk, user__isnull=True).update(user=user)
    return user_cart


def _get_active_cart(request):
    sk = get_session_key(request)
    user = get_token_user(request)
    if user:
        cart = _merge_guest_state_to_user(sk, user)
    else:
        cart, _ = Cart.objects.get_or_create(session_key=sk, user__isnull=True)
    return sk, cart, user


def _session_meta(request):
    sk, cart, user = _get_active_cart(request)
    wish_ids = (
        list(WishlistItem.objects.filter(user=user).values_list('dress_id', flat=True))
        if user
        else []
    )
    return sk, cart, wish_ids, user


@require_GET
def store_bootstrap_api(request):
    sk, cart, wish_ids, user = _session_meta(request)
    return JsonResponse({
        'session_key': sk,
        'nav_categories': [serialize_category(request, c) for c in Category.objects.filter(is_featured=True)[:8]],
        'nav_collections': [serialize_collection(request, col) for col in Collection.objects.filter(is_active=True)[:5]],
        'bag': serialize_cart(request, cart),
        'wishlist_ids': wish_ids,
        'wishlist_count': len(wish_ids),
        'user': {
            'id': user.id,
            'username': user.username,
            'email': user.email,
            'full_name': user.get_full_name() or user.username,
            'is_staff': user.is_staff,
        } if user else None,
    })


@require_GET
def home_api(request):
    banners = HeroBanner.objects.filter(is_active=True)
    categories = Category.objects.filter(is_featured=True)
    collections = Collection.objects.filter(is_active=True)
    active_dresses = (
        Dress.objects.filter(is_active=True)
        .select_related('category', 'collection')
        .prefetch_related('variants', 'reels')
    )
    reels = DressReel.objects.filter(is_active=True).select_related('dress')[:8]

    return JsonResponse({
        'hero_banners': [serialize_banner(request, b) for b in banners],
        'categories': [serialize_category(request, c) for c in categories],
        'collections': [serialize_collection(request, col) for col in collections],
        'trending_dresses': [serialize_dress_card(request, d) for d in active_dresses.filter(is_trending=True)[:8]],
        'new_arrivals': [serialize_dress_card(request, d) for d in active_dresses.filter(is_new_arrival=True)[:8]],
        'bestsellers': [serialize_dress_card(request, d) for d in active_dresses.filter(is_bestseller=True)[:8]],
        'flash_deals': [serialize_dress_card(request, d) for d in active_dresses.filter(is_flash_deal=True)[:6]],
        'reels': [serialize_reel(request, r) for r in reels],
    })


@require_GET
def shop_api(request):
    dresses = (
        Dress.objects.filter(is_active=True)
        .select_related('category', 'collection')
        .prefetch_related('variants', 'reels')
    )

    q = request.GET.get('q', '').strip()
    selected_categories = [c for c in request.GET.getlist('category') if c]
    selected_collection = request.GET.get('collection', '').strip()
    selected_occasions = [o for o in request.GET.getlist('occasion') if o]
    selected_fabrics = [f for f in request.GET.getlist('fabric') if f]
    selected_sizes = [s for s in request.GET.getlist('size') if s]
    selected_colors = [c for c in request.GET.getlist('color') if c]
    max_price = request.GET.get('max_price', '').strip()
    min_discount = request.GET.get('min_discount', '').strip()
    tag = request.GET.get('tag', '').strip()
    sort = request.GET.get('sort', 'trending').strip()

    if q:
        dresses = dresses.filter(
            Q(name__icontains=q)
            | Q(short_description__icontains=q)
            | Q(fabric__icontains=q)
            | Q(occasion__icontains=q)
            | Q(color_name__icontains=q)
            | Q(brand_line__icontains=q)
            | Q(category__name__icontains=q)
        )
    if selected_categories:
        dresses = dresses.filter(category__slug__in=selected_categories)

    active_collection = None
    if selected_collection:
        col_obj = Collection.objects.filter(slug=selected_collection).first()
        if col_obj:
            active_collection = serialize_collection(request, col_obj)
        dresses = dresses.filter(collection__slug=selected_collection)

    if selected_occasions:
        dresses = dresses.filter(occasion__in=selected_occasions)
    if selected_fabrics:
        dresses = dresses.filter(fabric__in=selected_fabrics)
    if selected_sizes:
        dresses = dresses.filter(variants__size__in=selected_sizes, variants__stock__gt=0).distinct()
    if selected_colors:
        dresses = dresses.filter(color_name__in=selected_colors)
    if max_price:
        try:
            dresses = dresses.filter(price__lte=Decimal(max_price))
        except Exception:
            pass
    if min_discount:
        try:
            disc = int(min_discount)
            dresses = dresses.filter(mrp__gt=0).annotate(
                calc_disc=((F('mrp') - F('price')) * 100) / F('mrp')
            ).filter(calc_disc__gte=disc)
        except Exception:
            pass

    if tag == 'trending':
        dresses = dresses.filter(is_trending=True)
    elif tag == 'new':
        dresses = dresses.filter(is_new_arrival=True)
    elif tag == 'bestseller':
        dresses = dresses.filter(is_bestseller=True)
    elif tag == 'flash':
        dresses = dresses.filter(is_flash_deal=True)

    if sort == 'price_asc':
        dresses = dresses.order_by('price')
    elif sort == 'price_desc':
        dresses = dresses.order_by('-price')
    elif sort == 'newest':
        dresses = dresses.order_by('-created_at')
    elif sort == 'rating':
        dresses = dresses.order_by('-rating', '-review_count')
    elif sort == 'discount':
        dresses = dresses.annotate(
            calc_disc=((F('mrp') - F('price')) * 100) / F('mrp')
        ).order_by('-calc_disc')
    else:
        dresses = dresses.order_by('-is_trending', '-is_bestseller', '-created_at')

    all_active = Dress.objects.filter(is_active=True)
    dress_list = list(dresses)
    return JsonResponse({
        'ok': True,
        'total_count': len(dress_list),
        'active_collection': active_collection,
        'dresses': [serialize_dress_card(request, d) for d in dress_list],
        'facets': {
            'categories': [serialize_category(request, c) for c in Category.objects.all()],
            'occasions': sorted(set(all_active.values_list('occasion', flat=True))),
            'fabrics': sorted(set(all_active.values_list('fabric', flat=True))),
            'colors': list(all_active.values('color_name', 'color_hex').distinct().order_by('color_name')),
            'sizes': ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
        },
    })


@require_GET
def dress_detail_api(request, slug):
    dress = get_object_or_404(
        Dress.objects.select_related('category', 'collection').prefetch_related(
            'variants', 'gallery_images', 'reviews', 'reels'
        ),
        slug=slug,
        is_active=True,
    )
    related = (
        Dress.objects.filter(is_active=True)
        .exclude(id=dress.id)
        .filter(Q(category=dress.category) | Q(collection=dress.collection))
        .distinct()
        .prefetch_related('variants', 'reels')[:4]
    )

    data = serialize_dress_card(request, dress)
    data.update({
        'description': dress.description,
        'neckline': dress.neckline,
        'care_instructions': dress.care_instructions,
        'video_src': abs_url(request, dress.video_src) if dress.video_src and dress.video_src.startswith('/') else dress.video_src,
        'video_embed_url': dress.video_embed_url,
        'gallery_images': [
            {'url': abs_url(request, g.image), 'caption': g.caption}
            for g in dress.gallery_images.all()
        ],
        'reviews': [
            {
                'id': rev.id,
                'reviewer_name': rev.reviewer_name,
                'rating': rev.rating,
                'title': rev.title,
                'comment': rev.comment,
                'created_at': rev.created_at.strftime('%b %d, %Y'),
            }
            for rev in dress.reviews.all()
        ],
    })
    return JsonResponse({
        'ok': True,
        'dress': data,
        'related_dresses': [serialize_dress_card(request, r) for r in related],
    })


@csrf_exempt
@require_POST
def dress_review_api(request, slug):
    dress = get_object_or_404(Dress, slug=slug, is_active=True)
    data = parse_body(request)
    reviewer_name = (data.get('reviewer_name') or '').strip() or 'Zivaah Patron'
    title = (data.get('title') or '').strip()
    comment = (data.get('comment') or '').strip()
    try:
        rating = max(1, min(5, int(data.get('rating', 5))))
    except (TypeError, ValueError):
        rating = 5
    if not title or not comment:
        return JsonResponse({'ok': False, 'message': 'Please fill in headline and review.'}, status=400)

    rev = Review.objects.create(
        dress=dress, reviewer_name=reviewer_name, rating=rating, title=title, comment=comment
    )
    agg = dress.reviews.aggregate(avg=Avg('rating'))
    if agg['avg']:
        dress.rating = round(Decimal(str(agg['avg'])), 1)
        dress.review_count = dress.reviews.count()
        dress.save(update_fields=['rating', 'review_count'])

    return JsonResponse({
        'ok': True,
        'review': {
            'id': rev.id,
            'reviewer_name': rev.reviewer_name,
            'rating': rev.rating,
            'title': rev.title,
            'comment': rev.comment,
            'created_at': rev.created_at.strftime('%b %d, %Y'),
        },
        'rating': float(dress.rating),
        'review_count': dress.review_count,
    })


@require_GET
def reels_api(request):
    cat_slug = request.GET.get('category', '').strip()
    reels = DressReel.objects.filter(is_active=True).select_related('dress', 'dress__category')
    if cat_slug:
        reels = reels.filter(dress__category__slug=cat_slug)
    return JsonResponse({
        'ok': True,
        'reels': [serialize_reel(request, r) for r in reels],
        'categories': [serialize_category(request, c) for c in Category.objects.all()],
    })


@csrf_exempt
@require_POST
def reel_view_count_api(request, pk):
    reel = get_object_or_404(DressReel, pk=pk, is_active=True)
    DressReel.objects.filter(pk=reel.pk).update(views_count=F('views_count') + 1)
    return JsonResponse({'ok': True, 'views_count': reel.views_count + 1})


@require_GET
def atelier_api(request):
    collections = Collection.objects.filter(is_active=True)
    featured = Dress.objects.filter(is_active=True, is_bestseller=True)[:4]
    return JsonResponse({
        'ok': True,
        'collections': [serialize_collection(request, col) for col in collections],
        'featured_dresses': [serialize_dress_card(request, d) for d in featured],
    })


@require_GET
def search_suggest_api(request):
    q = request.GET.get('q', '').strip()
    if len(q) < 2:
        return JsonResponse({'dresses': [], 'categories': []})
    matches = Dress.objects.filter(is_active=True).filter(
        Q(name__icontains=q)
        | Q(fabric__icontains=q)
        | Q(occasion__icontains=q)
        | Q(color_name__icontains=q)
        | Q(category__name__icontains=q)
    )[:6]
    categories = Category.objects.filter(name__icontains=q)[:4]
    return JsonResponse({
        'dresses': [
            {
                'name': d.name,
                'url': f'dress.html?slug={d.slug}',
                'price': float(d.price),
                'mrp': float(d.mrp),
                'discount': d.discount_percent,
                'category': d.category.name,
                'image': abs_url(request, d.primary_image),
            }
            for d in matches
        ],
        'categories': [
            {'name': c.name, 'url': f'shop.html?category={c.slug}'}
            for c in categories
        ],
    })


@require_GET
def bag_api(request):
    _, cart, _ = _get_active_cart(request)
    recommended = Dress.objects.filter(is_active=True, is_trending=True).prefetch_related('variants', 'reels')[:4]
    return JsonResponse({
        'ok': True,
        'bag': serialize_cart(request, cart),
        'recommended': [serialize_dress_card(request, d) for d in recommended],
    })


@csrf_exempt
@require_POST
def bag_add_api(request):
    data = parse_body(request)
    dress_id = data.get('dress_id')
    size = (data.get('size') or 'M').upper()
    try:
        quantity = max(1, min(10, int(data.get('quantity', 1))))
    except (TypeError, ValueError):
        quantity = 1
    dress = get_object_or_404(Dress, id=dress_id, is_active=True)
    _, cart, _ = _get_active_cart(request)
    item, created = CartItem.objects.get_or_create(
        cart=cart, dress=dress, size=size, defaults={'quantity': quantity}
    )
    if not created:
        item.quantity = min(10, item.quantity + quantity)
        item.save()
    return JsonResponse({
        'ok': True,
        'message': f'Added {dress.name} ({size}) to your bag.',
        'bag': serialize_cart(request, cart),
    })


@csrf_exempt
@require_POST
def bag_update_api(request):
    data = parse_body(request)
    _, cart, _ = _get_active_cart(request)
    item = get_object_or_404(CartItem, id=data.get('item_id'), cart=cart)
    action = data.get('action', 'set')
    if action == 'remove':
        item.delete()
        msg = 'Removed item from bag.'
    elif action == 'inc':
        item.quantity = min(10, item.quantity + 1)
        item.save()
        msg = 'Updated quantity.'
    elif action == 'dec':
        if item.quantity <= 1:
            item.delete()
            msg = 'Removed item from bag.'
        else:
            item.quantity -= 1
            item.save()
            msg = 'Updated quantity.'
    else:
        qty = int(data.get('quantity', 1) or 1)
        if qty <= 0:
            item.delete()
            msg = 'Removed item from bag.'
        else:
            item.quantity = min(10, qty)
            item.save()
            msg = 'Updated quantity.'
    return JsonResponse({'ok': True, 'message': msg, 'bag': serialize_cart(request, cart)})


@csrf_exempt
@require_POST
def bag_promo_api(request):
    data = parse_body(request)
    code = (data.get('promo_code') or '').strip().upper()
    _, cart, _ = _get_active_cart(request)
    if not code:
        cart.promo_code = ''
        cart.save(update_fields=['promo_code'])
        return JsonResponse({'ok': True, 'message': 'Promo code removed.', 'bag': serialize_cart(request, cart)})
    if code not in Cart.PROMO_CODES:
        return JsonResponse({
            'ok': False,
            'message': 'Try ZIVAAH15 (15% off), WORKWEAR20 (20% off), or CASUAL10 (10% off).',
            'bag': serialize_cart(request, cart),
        }, status=400)
    cart.promo_code = code
    cart.save(update_fields=['promo_code'])
    pct = int(Cart.PROMO_CODES[code] * 100)
    return JsonResponse({
        'ok': True,
        'message': f'Code {code} applied ({pct}% savings)!',
        'bag': serialize_cart(request, cart),
    })


@require_GET
def wishlist_api(request):
    user = get_token_user(request)
    if not user:
        return JsonResponse(
            {'ok': False, 'auth_required': True, 'message': 'Please sign in to view your Wishlist.'},
            status=401,
        )
    items = WishlistItem.objects.filter(user=user).select_related('dress', 'dress__category')
    dresses = [serialize_dress_card(request, item.dress) for item in items if item.dress.is_active]
    return JsonResponse({'ok': True, 'dresses': dresses, 'count': len(dresses)})


@csrf_exempt
@require_POST
def wishlist_toggle_api(request):
    user = get_token_user(request)
    if not user:
        return JsonResponse(
            {'ok': False, 'auth_required': True, 'message': 'Please sign in to save items to your Wishlist.'},
            status=401,
        )
    data = parse_body(request)
    dress = get_object_or_404(Dress, id=data.get('dress_id'), is_active=True)
    existing = WishlistItem.objects.filter(user=user, dress=dress).first()
    if existing:
        existing.delete()
        wishlisted = False
        msg = f'Removed {dress.name} from Wishlist.'
    else:
        WishlistItem.objects.create(user=user, dress=dress)
        wishlisted = True
        msg = f'Saved {dress.name} to Wishlist.'
    ids = list(WishlistItem.objects.filter(user=user).values_list('dress_id', flat=True))
    return JsonResponse({'ok': True, 'wishlisted': wishlisted, 'count': len(ids), 'wishlist_ids': ids, 'message': msg})


@require_GET
def checkout_summary_api(request):
    sk, cart, user = _get_active_cart(request)
    if not user:
        return JsonResponse(
            {'ok': False, 'auth_required': True, 'message': 'Please sign in to proceed to checkout.'},
            status=401,
        )
    profile, _ = CustomerProfile.objects.get_or_create(user=user)
    initial = {
        'full_name': user.get_full_name() or user.username,
        'email': user.email,
        'phone': profile.phone,
        'address_line': profile.address_line,
        'city': profile.city,
        'state': profile.state,
        'pincode': profile.pincode,
    }
    return JsonResponse({'ok': True, 'bag': serialize_cart(request, cart), 'initial': initial})


@csrf_exempt
@require_POST
def checkout_submit_api(request):
    sk, cart, user = _get_active_cart(request)
    if not user:
        return JsonResponse(
            {'ok': False, 'auth_required': True, 'message': 'Please sign in to place your order.'},
            status=401,
        )
    if cart.item_count == 0:
        return JsonResponse({'ok': False, 'message': 'Your shopping bag is empty.'}, status=400)

    data = parse_body(request)
    full_name = (data.get('full_name') or '').strip()
    email = (data.get('email') or '').strip()
    phone = (data.get('phone') or '').strip()
    address_line = (data.get('address_line') or '').strip()
    city = (data.get('city') or '').strip()
    state = (data.get('state') or '').strip()
    pincode = (data.get('pincode') or '').strip()
    payment_method = (data.get('payment_method') or 'UPI').strip()

    if not all([full_name, email, phone, address_line, city, state, pincode]):
        return JsonResponse({'ok': False, 'message': 'Please fill in all delivery fields.'}, status=400)

    order = Order.objects.create(
        user=user,
        session_key=sk,
        full_name=full_name,
        email=email,
        phone=phone,
        address_line=address_line,
        city=city,
        state=state,
        pincode=pincode,
        payment_method=payment_method,
        promo_code=cart.promo_code,
        subtotal=cart.subtotal,
        discount_amount=cart.discount_amount,
        shipping_fee=cart.shipping_fee,
        total_amount=cart.total,
    )
    for item in cart.items.select_related('dress'):
        OrderItem.objects.create(
            order=order,
            dress=item.dress,
            dress_name=item.dress.name,
            size=item.size,
            unit_price=item.dress.price,
            quantity=item.quantity,
        )
    if user:
        profile, _ = CustomerProfile.objects.get_or_create(user=user)
        profile.phone = phone
        profile.address_line = address_line
        profile.city = city
        profile.state = state
        profile.pincode = pincode
        profile.save()

    cart.items.all().delete()
    cart.promo_code = ''
    cart.save(update_fields=['promo_code'])

    return JsonResponse({'ok': True, 'order_number': order.order_number, 'order': serialize_order(request, order)})


@require_GET
def order_detail_api(request, order_number):
    order = get_object_or_404(Order.objects.prefetch_related('items__dress'), order_number=order_number)
    user = get_token_user(request)
    sk = get_session_key(request)
    is_owner = (
        (user and user.is_staff)
        or (user and order.user_id == user.id)
        or (sk and order.session_key == sk)
    )
    if not is_owner:
        return JsonResponse({'ok': False, 'message': 'Unauthorized'}, status=403)
    return JsonResponse({'ok': True, 'order': serialize_order(request, order)})


@require_GET
def order_invoice_pdf_api(request, order_number):
    order = get_object_or_404(Order.objects.prefetch_related('items'), order_number=order_number)
    user = get_token_user(request)
    sk = (request.headers.get('X-Zivaah-Session') or request.GET.get('session') or '').strip()
    is_owner = (
        (user and user.is_staff)
        or (user and order.user_id == user.id)
        or (sk and order.session_key == sk)
    )
    if not is_owner:
        return HttpResponseForbidden('You do not have permission to access this invoice.')

    pdf_bytes = generate_order_invoice_pdf(order)
    disposition = 'attachment' if request.GET.get('download') == '1' else 'inline'
    resp = HttpResponse(pdf_bytes, content_type='application/pdf')
    resp['Content-Disposition'] = f'{disposition}; filename="Zivaah-Invoice-{order.order_number}.pdf"'
    return resp


@csrf_exempt
@require_POST
def auth_login_api(request):
    data = parse_body(request)
    identifier = (data.get('username') or '').strip()
    password = data.get('password') or ''
    sk = get_session_key(request)

    User = get_user_model()
    user = authenticate(username=identifier, password=password)
    if user is None and identifier:
        matched = User.objects.filter(Q(username__iexact=identifier) | Q(email__iexact=identifier)).first()
        if matched:
            user = authenticate(username=matched.username, password=password)

    if user is None:
        return JsonResponse({'ok': False, 'message': 'Invalid email/username or password.'}, status=401)

    token_key = issue_auth_token(user)
    merged_cart = _merge_guest_state_to_user(sk, user)
    offer_dispatched = dispatch_login_welcome_offers(
        user, resolve_store_url(request), trigger='LOGIN'
    )
    return JsonResponse({
        'ok': True,
        'token': token_key,
        'bag': serialize_cart(request, merged_cart),
        'offer_dispatched': offer_dispatched,
        'user': {
            'id': user.id,
            'username': user.username,
            'email': user.email,
            'full_name': user.get_full_name() or user.username,
            'is_staff': user.is_staff,
        },
    })


@csrf_exempt
@require_POST
def auth_register_api(request):
    data = parse_body(request)
    full_name = (data.get('full_name') or '').strip()
    email = (data.get('email') or '').strip().lower()
    phone = (data.get('phone') or '').strip()
    password = data.get('password') or ''
    confirm = data.get('confirm_password') or ''

    User = get_user_model()
    if not all([full_name, email, password]):
        return JsonResponse({'ok': False, 'message': 'Please fill in name, email, and password.'}, status=400)
    if confirm and password != confirm:
        return JsonResponse({'ok': False, 'message': 'Passwords do not match.'}, status=400)
    if len(password) < 6:
        return JsonResponse({'ok': False, 'message': 'Password must be at least 6 characters.'}, status=400)
    if User.objects.filter(Q(email__iexact=email) | Q(username__iexact=email)).exists():
        return JsonResponse({'ok': False, 'message': 'An account with this email already exists.'}, status=400)

    parts = full_name.split(' ', 1)
    user = User.objects.create_user(
        username=email,
        email=email,
        password=password,
        first_name=parts[0],
        last_name=parts[1] if len(parts) > 1 else '',
    )
    raw_opt = data.get('offers_opt_in', True)
    offers_opt_in = (
        raw_opt.lower() not in ('false', '0', 'no', 'off')
        if isinstance(raw_opt, str)
        else bool(raw_opt)
    )
    CustomerProfile.objects.create(user=user, phone=phone, offers_opt_in=offers_opt_in)
    token_key = issue_auth_token(user)
    sk = get_session_key(request)
    merged_cart = _merge_guest_state_to_user(sk, user)
    offer_dispatched = dispatch_login_welcome_offers(
        user, resolve_store_url(request), trigger='WELCOME', force=True
    )

    return JsonResponse({
        'ok': True,
        'token': token_key,
        'bag': serialize_cart(request, merged_cart),
        'offer_dispatched': offer_dispatched,
        'user': {
            'id': user.id,
            'username': user.username,
            'email': user.email,
            'full_name': full_name,
            'is_staff': False,
        },
    })


@csrf_exempt
@require_POST
def auth_logout_api(request):
    auth = request.headers.get('Authorization', '')
    if auth.startswith('Bearer '):
        token_key = auth[7:].strip()
        if not token_key.startswith(_SIGNED_TOKEN_PREFIX):
            AuthToken.objects.filter(key=token_key).delete()
    return JsonResponse({'ok': True})


@require_GET
def my_orders_api(request):
    user = get_token_user(request)
    if not user:
        return JsonResponse({'ok': False, 'message': 'Authentication required.'}, status=401)
    profile, _ = CustomerProfile.objects.get_or_create(user=user)
    sk = get_session_key(request)
    orders_qs = Order.objects.filter(Q(user=user) | Q(email__iexact=user.email))
    if sk:
        orders_qs = Order.objects.filter(Q(user=user) | Q(email__iexact=user.email) | Q(session_key=sk))
    orders = orders_qs.distinct().prefetch_related('items__dress')
    return JsonResponse({
        'ok': True,
        'user': {
            'full_name': user.get_full_name() or user.username,
            'email': user.email,
            'phone': profile.phone,
            'offers_opt_in': profile.offers_opt_in,
        },
        'orders': [serialize_order(request, o) for o in orders],
    })


@csrf_exempt
@require_http_methods(['GET', 'POST'])
def account_preferences_api(request):
    user = get_token_user(request)
    if not user:
        return JsonResponse({'ok': False, 'message': 'Authentication required.'}, status=401)
    profile, _ = CustomerProfile.objects.get_or_create(user=user)
    if request.method == 'POST':
        data = parse_body(request)
        if 'phone' in data:
            profile.phone = (data.get('phone') or '').strip()[:20]
        if 'offers_opt_in' in data:
            raw_opt = data.get('offers_opt_in')
            profile.offers_opt_in = (
                raw_opt.lower() not in ('false', '0', 'no', 'off')
                if isinstance(raw_opt, str)
                else bool(raw_opt)
            )
        profile.save()
        if profile.offers_opt_in and not profile.last_offer_sent_at:
            dispatch_login_welcome_offers(user, resolve_store_url(request), trigger='WELCOME', force=True)
        return JsonResponse({
            'ok': True,
            'message': 'Saved WhatsApp & Email offer preferences.',
            'phone': profile.phone,
            'offers_opt_in': profile.offers_opt_in,
        })
    return JsonResponse({
        'ok': True,
        'phone': profile.phone,
        'offers_opt_in': profile.offers_opt_in,
    })


@csrf_exempt
@require_POST
def newsletter_api(request):
    data = parse_body(request)
    email = (data.get('email') or '').strip().lower()
    if not email or '@' not in email:
        return JsonResponse({'ok': False, 'message': 'Please enter a valid email address.'}, status=400)
    _, created = NewsletterSubscriber.objects.get_or_create(email=email)
    if created:
        dispatch_newsletter_welcome(email, resolve_store_url(request))
    msg = (
        'Welcome to Zivaah! Use code ZIVAAH15 for 15% off your first workwear or casual dress.'
        if created
        else 'You are already on our VIP list — enjoy 15% off with ZIVAAH15.'
    )
    return JsonResponse({'ok': True, 'message': msg})


@csrf_exempt
@require_POST
def chatbot_api(request):
    data = parse_body(request)
    raw_msg = (data.get('message') or '').strip()
    msg = raw_msg.lower()
    user = get_token_user(request)
    sk = get_session_key(request)

    if not msg:
        return JsonResponse({
            'ok': True,
            'reply': 'Hi! Ask me for office wear suggestions, casual wraps, promo codes, size guidance, or order tracking.',
            'products': [],
            'links': [],
        })

    order_match = re.search(r'zvh-[a-z0-9]{4,12}', msg)
    if order_match or any(k in msg for k in ['track', 'my order', 'order status', 'where is my']):
        target_order = None
        if order_match:
            code = order_match.group(0).upper()
            cand = Order.objects.filter(order_number=code).first()
            if cand and (
                (user and user.is_staff)
                or (user and cand.user_id == user.id)
                or (sk and cand.session_key == sk)
            ):
                target_order = cand
        elif user:
            target_order = Order.objects.filter(Q(user=user) | Q(email__iexact=user.email)).first()
        elif sk:
            target_order = Order.objects.filter(session_key=sk).first()

        if target_order:
            return JsonResponse({
                'ok': True,
                'reply': (
                    f'Order {target_order.order_number} is currently **{target_order.status}** '
                    f'(Total: ₹{int(target_order.total_amount):,}, delivering to {target_order.city}).'
                ),
                'products': [],
                'links': [
                    {'label': 'Download PDF Invoice', 'url': abs_url(request, f'/api/orders/{target_order.order_number}/invoice.pdf?download=1&session={sk}')},
                    {'label': 'View My Orders', 'url': 'my-orders.html'},
                ],
            })
        return JsonResponse({
            'ok': True,
            'reply': 'Sign in to view all your placed orders and download PDF invoices, or share your Order ID (e.g. ZVH-XXXXXXXX) from this session.',
            'products': [],
            'links': [{'label': 'Sign In / My Orders', 'url': 'my-orders.html'}],
        })

    if any(k in msg for k in ['promo', 'coupon', 'code', 'discount', 'offer']):
        flash = Dress.objects.filter(is_active=True, is_flash_deal=True)[:3]
        return JsonResponse({
            'ok': True,
            'reply': (
                'Here are our active Zivaah codes you can apply in your bag:\n'
                '• **ZIVAAH15** — 15% off sitewide\n'
                '• **WORKWEAR20** — 20% off workwear & casuals\n'
                '• **CASUAL10** — 10% instant savings\n'
                'Plus enjoy free shipping above ₹1,499!'
            ),
            'products': [
                {
                    'name': d.name,
                    'price': int(d.price),
                    'discount': d.discount_percent,
                    'url': f'dress.html?slug={d.slug}',
                    'image': abs_url(request, d.primary_image),
                }
                for d in flash
            ],
            'links': [{'label': 'Shop Flash Deals', 'url': 'shop.html?tag=flash'}],
        })

    if any(k in msg for k in ['reel', 'video', 'short', 'try on', 'motion']):
        reel_count = DressReel.objects.filter(is_active=True).count()
        return JsonResponse({
            'ok': True,
            'reply': f'We have {reel_count} shoppable dress reels & try-on shorts so you can inspect fabric drape before ordering!',
            'products': [],
            'links': [{'label': 'Watch Style Reels ▶', 'url': 'reels.html'}],
        })

    if any(k in msg for k in ['size', 'bust', 'waist', 'measurement', 'fit']):
        return JsonResponse({
            'ok': True,
            'reply': (
                'Zivaah dresses follow standard sizing (Bust / Waist):\n'
                '• **XS:** 32" / 26" | **S:** 34" / 28"\n'
                '• **M:** 36" / 30" | **L:** 38" / 32"\n'
                '• **XL:** 40" / 34" | **XXL:** 42" / 36"\n'
                'Every dress includes a 1.5" inner seam margin plus 14-day easy size exchanges.'
            ),
            'products': [],
            'links': [{'label': 'Browse All Dresses', 'url': 'shop.html'}],
        })

    if any(k in msg for k in ['contact', 'phone', 'call', 'number', 'email', 'mail', 'support', 'whatsapp', 'instagram', 'facebook', 'youtube', 'social']):
        return JsonResponse({
            'ok': True,
            'reply': (
                'Connect with Zivaah anytime:\n'
                '• **Email:** zivaah.co@gmail.com\n'
                '• **Phone / WhatsApp:** +91 83300 72698 | +91 94000 37023 | +91 77363 82335'
            ),
            'products': [],
            'links': [
                {'label': 'Instagram', 'url': 'https://www.instagram.com/zivaah.co'},
                {'label': 'Facebook', 'url': 'https://www.facebook.com/share/19fn7Dytcu/?mibextid=wwXIfr'},
                {'label': 'YouTube', 'url': 'https://www.youtube.com/@Zivaah-clothing'},
            ],
        })

    if any(k in msg for k in ['ship', 'deliver', 'return', 'exchange', 'refund', 'cod', 'cash']):
        return JsonResponse({
            'ok': True,
            'reply': (
                'Express delivery takes 2–4 business days across India. Shipping is **FREE above ₹1,499** '
                '(₹99 below that), Cash on Delivery & UPI are supported, and we offer 14-day doorstep size exchanges.'
            ),
            'products': [],
            'links': [{'label': 'Open Shopping Bag', 'url': 'bag.html'}],
        })

    qs = Dress.objects.filter(is_active=True)
    price_match = re.search(r'(?:under|below|less than|max|<=?)\s*(?:rs\.?|₹)?\s*(\d{3,5})', msg)
    if price_match:
        qs = qs.filter(price__lte=Decimal(price_match.group(1)))

    if any(k in msg for k in ['office', 'work', 'meeting', 'boardroom', 'formal']):
        qs = qs.filter(Q(occasion__icontains='Office') | Q(occasion__icontains='Boardroom') | Q(category__slug='workwear-midis'))
    elif any(k in msg for k in ['casual', 'weekend', 'brunch', 'travel', 'everyday']):
        qs = qs.filter(Q(occasion__icontains='Casual') | Q(occasion__icontains='Weekend') | Q(category__slug__in=['casual-maxis', 'everyday-kurtis']))
    elif 'kurti' in msg or 'kurta' in msg or 'chanderi' in msg:
        qs = qs.filter(Q(name__icontains='Kurti') | Q(fabric__icontains='Chanderi'))
    elif 'wrap' in msg:
        qs = qs.filter(Q(name__icontains='Wrap') | Q(fit_type__icontains='Wrap'))
    elif 'maxi' in msg:
        qs = qs.filter(Q(category__slug__in=['maxi-dress', 'casual-maxis']) | Q(name__icontains='Maxi'))

    for kw in ['maroon', 'burgundy', 'navy', 'olive', 'emerald', 'green', 'ivory', 'charcoal', 'espresso', 'champagne', 'indigo', 'mauve', 'linen', 'cotton', 'crepe', 'satin']:
        if kw in msg:
            qs = qs.filter(
                Q(name__icontains=kw)
                | Q(color_name__icontains=kw)
                | Q(fabric__icontains=kw)
                | Q(short_description__icontains=kw)
            )

    if 'trending' in msg:
        qs = qs.filter(is_trending=True)
    elif 'new' in msg:
        qs = qs.filter(is_new_arrival=True)

    matches = list(qs[:3])
    if not matches and any(k in msg for k in ['dress', 'show', 'suggest', 'recommend', 'hello', 'hi', 'hey']):
        matches = list(Dress.objects.filter(is_active=True, is_trending=True)[:3])
        intro = 'Hello! Here are our top-rated office wear & casual favorites right now:'
    elif matches:
        intro = 'Here are curated Zivaah dresses matching your request:'
    else:
        return JsonResponse({
            'ok': True,
            'reply': 'I can help pick office wear, casual kurtis, wrap midis, share discount codes, check sizes, or track orders!',
            'products': [],
            'links': [
                {'label': 'Browse Catalog', 'url': 'shop.html'},
                {'label': 'Watch Reels ▶', 'url': 'reels.html'},
            ],
        })

    return JsonResponse({
        'ok': True,
        'reply': intro,
        'products': [
            {
                'name': d.name,
                'price': int(d.price),
                'discount': d.discount_percent,
                'url': f'dress.html?slug={d.slug}',
                'image': abs_url(request, d.primary_image),
            }
            for d in matches
        ],
        'links': [{'label': 'View Full Catalog →', 'url': 'shop.html'}],
    })

