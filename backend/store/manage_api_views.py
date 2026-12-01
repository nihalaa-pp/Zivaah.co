from decimal import Decimal
from functools import wraps
import uuid

from django.contrib.auth import authenticate, get_user_model
from django.db.models import Q, Sum
from django.http import JsonResponse
from django.shortcuts import get_object_or_404
from django.utils.text import slugify
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_GET, require_http_methods, require_POST

from .api_views import (
    abs_url,
    get_token_user,
    parse_body,
    serialize_banner,
    serialize_category,
    serialize_collection,
    serialize_dress_card,
    serialize_order,
    serialize_reel,
)
from .models import (
    AuthToken,
    Category,
    Collection,
    Dress,
    DressGalleryImage,
    DressReel,
    DressVariant,
    HeroBanner,
    Order,
)


def admin_token_required(view_func):
    @wraps(view_func)
    def _wrapped(request, *args, **kwargs):
        user = get_token_user(request)
        if not user or not user.is_staff:
            return JsonResponse({'ok': False, 'message': 'Admin authentication required.'}, status=401)
        request.api_user = user
        return view_func(request, *args, **kwargs)

    return _wrapped


def _unique_slug(model_cls, raw_text, instance_id=None):
    base = slugify(raw_text) or f'item-{uuid.uuid4().hex[:6]}'
    candidate = base
    idx = 2
    while model_cls.objects.filter(slug=candidate).exclude(id=instance_id).exists():
        candidate = f'{base}-{idx}'
        idx += 1
    return candidate


@csrf_exempt
@require_POST
def manage_login_api(request):
    data = parse_body(request)
    username = (data.get('username') or '').strip()
    password = data.get('password') or ''

    user = authenticate(username=username, password=password)
    if user is None and username:
        User = get_user_model()
        matched = User.objects.filter(username__iexact=username).first()
        if matched:
            user = authenticate(username=matched.username, password=password)

    if user is None or not user.is_staff:
        return JsonResponse(
            {'ok': False, 'message': 'Invalid admin credentials or insufficient permissions.'},
            status=401,
        )

    token = AuthToken.objects.create(user=user)
    return JsonResponse({
        'ok': True,
        'token': token.key,
        'user': {
            'id': user.id,
            'username': user.username,
            'email': user.email,
            'is_staff': user.is_staff,
        },
    })


@csrf_exempt
@require_POST
def manage_logout_api(request):
    auth = request.headers.get('Authorization', '')
    if auth.startswith('Bearer '):
        AuthToken.objects.filter(key=auth[7:].strip()).delete()
    return JsonResponse({'ok': True})


@require_GET
@admin_token_required
def manage_dashboard_api(request):
    dresses = Dress.objects.all()
    orders = Order.objects.all()
    total_revenue = orders.aggregate(total=Sum('total_amount'))['total'] or Decimal('0.00')
    return JsonResponse({
        'ok': True,
        'stats': {
            'dress_count': dresses.count(),
            'active_dress_count': dresses.filter(is_active=True).count(),
            'category_count': Category.objects.count(),
            'reel_count': DressReel.objects.count(),
            'order_count': orders.count(),
            'pending_orders': orders.filter(status__in=['CONFIRMED', 'PACKED']).count(),
            'total_revenue': float(total_revenue),
        },
        'recent_dresses': [serialize_dress_card(request, d) for d in dresses.select_related('category', 'collection')[:6]],
        'recent_reels': [serialize_reel(request, r) for r in DressReel.objects.select_related('dress')[:4]],
        'recent_orders': [serialize_order(request, o) for o in orders[:6]],
    })


@csrf_exempt
@require_http_methods(['GET', 'POST'])
@admin_token_required
def manage_dresses_api(request):
    if request.method == 'GET':
        q = request.GET.get('q', '').strip()
        cat_slug = request.GET.get('category', '').strip()
        dresses = Dress.objects.select_related('category', 'collection').prefetch_related('variants', 'reels').all()
        if q:
            dresses = dresses.filter(Q(name__icontains=q) | Q(sku__icontains=q) | Q(fabric__icontains=q))
        if cat_slug:
            dresses = dresses.filter(category__slug=cat_slug)
        return JsonResponse({
            'ok': True,
            'dresses': [
                {
                    **serialize_dress_card(request, d),
                    'is_active': d.is_active,
                }
                for d in dresses
            ],
            'categories': [serialize_category(request, c) for c in Category.objects.all()],
            'collections': [serialize_collection(request, col) for col in Collection.objects.all()],
        })

    return _save_dress_from_request(request, dress=None)


def _save_dress_from_request(request, dress=None):
    name = (request.POST.get('name') or '').strip()
    category_id = request.POST.get('category')
    collection_id = request.POST.get('collection') or None
    price_raw = (request.POST.get('price') or '0').strip()
    mrp_raw = (request.POST.get('mrp') or '0').strip()

    if not name or not category_id:
        return JsonResponse({'ok': False, 'message': 'Dress Name and Category are required.'}, status=400)
    if not dress and 'primary_image' not in request.FILES:
        return JsonResponse({'ok': False, 'message': 'Please upload a Primary Dress Photo.'}, status=400)

    category = get_object_or_404(Category, id=category_id)
    collection = Collection.objects.filter(id=collection_id).first() if collection_id else None

    try:
        price = Decimal(price_raw)
    except Exception:
        price = Decimal('1990.00')
    try:
        mrp = Decimal(mrp_raw) if mrp_raw else price
    except Exception:
        mrp = price
    if mrp < price:
        mrp = price

    sku = (request.POST.get('sku') or '').strip() or f'ZVH-{uuid.uuid4().hex[:6].upper()}'
    obj = dress or Dress()
    obj.name = name
    obj.slug = _unique_slug(Dress, (request.POST.get('slug') or '').strip() or name, instance_id=obj.id)
    obj.sku = sku
    obj.brand_line = (request.POST.get('brand_line') or 'ZIVAAH WORKWEAR').strip()
    obj.category = category
    obj.collection = collection
    obj.short_description = (request.POST.get('short_description') or '').strip() or name
    obj.description = (request.POST.get('description') or '').strip() or obj.short_description
    obj.price = price
    obj.mrp = mrp
    obj.fabric = (request.POST.get('fabric') or 'Cotton Blend').strip()
    obj.occasion = (request.POST.get('occasion') or 'Office & Workwear').strip()
    obj.fit_type = (request.POST.get('fit_type') or 'Tailored A-Line Fit').strip()
    obj.neckline = (request.POST.get('neckline') or 'Notch Collar').strip()
    obj.care_instructions = (request.POST.get('care_instructions') or 'Gentle Cold Wash').strip()
    obj.color_name = (request.POST.get('color_name') or 'Deep Burgundy').strip()
    obj.color_hex = (request.POST.get('color_hex') or '#4E0E22').strip()
    obj.video_url = (request.POST.get('video_url') or '').strip()

    obj.is_trending = request.POST.get('is_trending') in ('on', 'true', '1')
    obj.is_new_arrival = request.POST.get('is_new_arrival') in ('on', 'true', '1')
    obj.is_bestseller = request.POST.get('is_bestseller') in ('on', 'true', '1')
    obj.is_flash_deal = request.POST.get('is_flash_deal') in ('on', 'true', '1')
    obj.is_active = request.POST.get('is_active') in ('on', 'true', '1')

    if 'primary_image' in request.FILES:
        obj.primary_image = request.FILES['primary_image']
    if 'secondary_image' in request.FILES:
        obj.secondary_image = request.FILES['secondary_image']
    if request.POST.get('clear_video') == '1':
        obj.video = None
    if 'video' in request.FILES:
        obj.video = request.FILES['video']

    obj.save()

    sizes = ['XS', 'S', 'M', 'L', 'XL', 'XXL']
    for sz in sizes:
        try:
            stk = max(0, int(request.POST.get(f'stock_{sz}', 0)))
        except (TypeError, ValueError):
            stk = 0
        DressVariant.objects.update_or_create(dress=obj, size=sz, defaults={'stock': stk})

    delete_g_ids = request.POST.getlist('delete_gallery_ids')
    if delete_g_ids:
        obj.gallery_images.filter(id__in=delete_g_ids).delete()

    next_order = obj.gallery_images.count() + 1
    for g_file in request.FILES.getlist('gallery_files'):
        DressGalleryImage.objects.create(
            dress=obj, image=g_file, caption=f'{obj.name} view', display_order=next_order
        )
        next_order += 1

    return JsonResponse({
        'ok': True,
        'message': f'Saved "{obj.name}" cleanly.',
        'dress': serialize_dress_card(request, obj),
    })


@csrf_exempt
@require_http_methods(['GET', 'POST', 'DELETE'])
@admin_token_required
def manage_dress_detail_api(request, pk):
    dress = get_object_or_404(Dress, pk=pk)
    if request.method == 'GET':
        data = serialize_dress_card(request, dress)
        data.update({
            'category_id': dress.category_id,
            'collection_id': dress.collection_id,
            'description': dress.description,
            'neckline': dress.neckline,
            'care_instructions': dress.care_instructions,
            'video_url': dress.video_url,
            'video_file_url': abs_url(request, dress.video) if dress.video else '',
            'is_active': dress.is_active,
            'gallery_images': [
                {'id': g.id, 'url': abs_url(request, g.image)}
                for g in dress.gallery_images.all()
            ],
        })
        return JsonResponse({
            'ok': True,
            'dress': data,
            'categories': [serialize_category(request, c) for c in Category.objects.all()],
            'collections': [serialize_collection(request, col) for col in Collection.objects.all()],
        })

    if request.method == 'DELETE':
        title = dress.name
        dress.delete()
        return JsonResponse({'ok': True, 'message': f'Deleted "{title}".'})

    return _save_dress_from_request(request, dress=dress)


@csrf_exempt
@require_POST
@admin_token_required
def manage_dress_toggle_api(request, pk):
    dress = get_object_or_404(Dress, pk=pk)
    dress.is_active = not dress.is_active
    dress.save(update_fields=['is_active'])
    return JsonResponse({'ok': True, 'is_active': dress.is_active})


@csrf_exempt
@require_http_methods(['GET', 'POST'])
@admin_token_required
def manage_reels_api(request):
    if request.method == 'GET':
        reels = DressReel.objects.select_related('dress').all()
        dresses = Dress.objects.order_by('name')
        return JsonResponse({
            'ok': True,
            'reels': [
                {
                    **serialize_reel(request, r),
                    'is_active': r.is_active,
                    'display_order': r.display_order,
                    'video_url': r.video_url,
                }
                for r in reels
            ],
            'dresses': [{'id': d.id, 'name': d.name, 'price': float(d.price)} for d in dresses],
        })

    return _save_reel_from_request(request, reel=None)


def _save_reel_from_request(request, reel=None):
    title = (request.POST.get('title') or '').strip()
    video_url = (request.POST.get('video_url') or '').strip()
    has_file = 'video_file' in request.FILES or (reel and reel.video_file and request.POST.get('clear_video') != '1')
    if not title:
        return JsonResponse({'ok': False, 'message': 'Reel Title is required.'}, status=400)
    if not has_file and not video_url:
        return JsonResponse({'ok': False, 'message': 'Upload a video file or paste a video/Shorts URL.'}, status=400)

    obj = reel or DressReel()
    obj.title = title
    obj.caption = (request.POST.get('caption') or '').strip()
    dress_id = request.POST.get('dress') or None
    obj.dress = Dress.objects.filter(id=dress_id).first() if dress_id else None
    obj.video_url = video_url
    obj.duration_label = (request.POST.get('duration_label') or '0:15').strip()
    obj.display_order = max(0, int(request.POST.get('display_order') or 0))
    obj.is_active = request.POST.get('is_active') in ('on', 'true', '1')

    if request.POST.get('clear_video') == '1':
        obj.video_file = None
    if 'video_file' in request.FILES:
        obj.video_file = request.FILES['video_file']
    if 'thumbnail' in request.FILES:
        obj.thumbnail = request.FILES['thumbnail']
    obj.save()

    return JsonResponse({'ok': True, 'message': f'Saved Reel "{obj.title}".', 'reel': serialize_reel(request, obj)})


@csrf_exempt
@require_http_methods(['GET', 'POST', 'DELETE'])
@admin_token_required
def manage_reel_detail_api(request, pk):
    reel = get_object_or_404(DressReel, pk=pk)
    if request.method == 'GET':
        return JsonResponse({
            'ok': True,
            'reel': {
                **serialize_reel(request, reel),
                'dress_id': reel.dress_id,
                'video_url': reel.video_url,
                'display_order': reel.display_order,
                'is_active': reel.is_active,
            },
            'dresses': [{'id': d.id, 'name': d.name, 'price': float(d.price)} for d in Dress.objects.order_by('name')],
        })
    if request.method == 'DELETE':
        title = reel.title
        reel.delete()
        return JsonResponse({'ok': True, 'message': f'Deleted "{title}".'})
    return _save_reel_from_request(request, reel=reel)


@csrf_exempt
@require_http_methods(['GET', 'POST'])
@admin_token_required
def manage_categories_api(request):
    if request.method == 'GET':
        return JsonResponse({
            'ok': True,
            'categories': [serialize_category(request, c) for c in Category.objects.all()],
            'collections': [serialize_collection(request, col) for col in Collection.objects.all()],
        })

    entity = request.POST.get('entity', 'category')
    name = (request.POST.get('name') or '').strip()
    if not name:
        return JsonResponse({'ok': False, 'message': 'Name is required.'}, status=400)

    if entity == 'collection':
        col = Collection(
            name=name,
            slug=_unique_slug(Collection, name),
            tagline=(request.POST.get('tagline') or '').strip() or name,
            description=(request.POST.get('description') or '').strip(),
            accent_badge=(request.POST.get('accent_badge') or 'CAPSULE EDIT').strip(),
            display_order=int(request.POST.get('display_order') or 0),
            is_active=True,
        )
        if 'banner_image' in request.FILES:
            col.banner_image = request.FILES['banner_image']
        col.save()
        return JsonResponse({'ok': True, 'message': f'Added collection "{col.name}".'})

    cat = Category(
        name=name,
        slug=_unique_slug(Category, name),
        subtitle=(request.POST.get('subtitle') or '').strip(),
        display_order=int(request.POST.get('display_order') or 0),
        is_featured=True,
    )
    if 'image' in request.FILES:
        cat.image = request.FILES['image']
    cat.save()
    return JsonResponse({'ok': True, 'message': f'Added category "{cat.name}".'})


@csrf_exempt
@require_http_methods(['DELETE'])
@admin_token_required
def manage_category_delete_api(request, entity, pk):
    if entity == 'collection':
        col = get_object_or_404(Collection, pk=pk)
        col.delete()
        return JsonResponse({'ok': True, 'message': f'Deleted collection "{col.name}".'})
    cat = get_object_or_404(Category, pk=pk)
    cat.delete()
    return JsonResponse({'ok': True, 'message': f'Deleted category "{cat.name}".'})


@csrf_exempt
@require_http_methods(['GET', 'POST'])
@admin_token_required
def manage_banners_api(request):
    if request.method == 'GET':
        return JsonResponse({
            'ok': True,
            'banners': [
                {**serialize_banner(request, b), 'is_active': b.is_active, 'display_order': b.display_order}
                for b in HeroBanner.objects.all()
            ],
        })
    title = (request.POST.get('title') or '').strip()
    if not title or 'image' not in request.FILES:
        return JsonResponse({'ok': False, 'message': 'Banner Title and Image are required.'}, status=400)
    b = HeroBanner.objects.create(
        eyebrow=(request.POST.get('eyebrow') or 'NEW EDIT').strip(),
        title=title,
        subtitle=(request.POST.get('subtitle') or '').strip(),
        cta_text=(request.POST.get('cta_text') or 'Shop Now').strip(),
        cta_url=(request.POST.get('cta_url') or '/shop/').strip(),
        badge_text=(request.POST.get('badge_text') or '').strip(),
        image=request.FILES['image'],
        display_order=int(request.POST.get('display_order') or 0),
        is_active=True,
    )
    return JsonResponse({'ok': True, 'message': f'Added Hero Banner "{b.title}".'})


@csrf_exempt
@require_http_methods(['POST', 'DELETE'])
@admin_token_required
def manage_banner_action_api(request, pk):
    b = get_object_or_404(HeroBanner, pk=pk)
    if request.method == 'DELETE':
        b.delete()
        return JsonResponse({'ok': True, 'message': 'Banner removed.'})
    b.is_active = not b.is_active
    b.save(update_fields=['is_active'])
    return JsonResponse({'ok': True, 'is_active': b.is_active})


@require_GET
@admin_token_required
def manage_orders_api(request):
    status_filter = request.GET.get('status', '').strip()
    orders = Order.objects.prefetch_related('items__dress').all()
    if status_filter:
        orders = orders.filter(status=status_filter)
    return JsonResponse({'ok': True, 'orders': [serialize_order(request, o) for o in orders]})


@csrf_exempt
@require_http_methods(['GET', 'POST'])
@admin_token_required
def manage_order_detail_api(request, pk):
    order = get_object_or_404(Order.objects.prefetch_related('items__dress'), pk=pk)
    statuses = ['CONFIRMED', 'PACKED', 'SHIPPED', 'DELIVERED', 'CANCELLED']
    if request.method == 'POST':
        data = parse_body(request)
        new_status = (data.get('status') or '').strip().upper()
        if new_status in statuses:
            order.status = new_status
            order.save(update_fields=['status'])
            return JsonResponse({'ok': True, 'message': f'Updated status to {new_status}.', 'order': serialize_order(request, order)})
        return JsonResponse({'ok': False, 'message': 'Invalid status.'}, status=400)

    return JsonResponse({'ok': True, 'order': serialize_order(request, order), 'statuses': statuses})

