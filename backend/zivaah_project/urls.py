import os
from pathlib import Path
import posixpath

from django.conf import settings
from django.contrib import admin
from django.core.exceptions import SuspiciousFileOperation
from django.http import Http404, HttpResponse, JsonResponse
from django.urls import include, path, re_path
from django.utils._os import safe_join
from django.views.static import serve

from store.models import StoredMediaFile


def get_storage_status():
    db_engine = settings.DATABASES.get('default', {}).get('ENGINE', '')
    is_postgres = 'postgresql' in db_engine or 'postgis' in db_engine
    is_render = bool(os.environ.get('RENDER') or os.environ.get('RENDER_EXTERNAL_URL'))
    return {
        'database_mode': 'postgresql' if is_postgres else 'sqlite',
        'persistent': is_postgres or not is_render,
        'ephemeral_warning': is_render and not is_postgres,
    }


def health_check(request):
    return JsonResponse({
        'service': 'Zivaah Backend API',
        'status': 'ok',
        'storage_status': get_storage_status(),
        'endpoints': {
            'storefront_home': '/api/home/',
            'shop': '/api/shop/',
            'reels': '/api/reels/',
            'chatbot': '/api/chatbot/',
            'admin_login': '/api/manage/login/',
        },
    })


def serve_persistent_media(request, path):
    clean_path = posixpath.normpath((path or '').replace('\\', '/')).lstrip('/')
    if not clean_path or clean_path == '.' or clean_path.startswith('..'):
        raise Http404('Media file not found.')
    try:
        target_path = Path(safe_join(str(settings.MEDIA_ROOT), clean_path))
    except SuspiciousFileOperation as exc:
        raise Http404('Invalid media path.') from exc

    try:
        return serve(request, clean_path, document_root=settings.MEDIA_ROOT)
    except Http404:
        pass

    media_obj = StoredMediaFile.objects.filter(name=clean_path).first()
    if media_obj is None:
        raise Http404('Media file not found.')

    raw_bytes = bytes(media_obj.data)
    try:
        target_path.parent.mkdir(parents=True, exist_ok=True)
        target_path.write_bytes(raw_bytes)
        return serve(request, clean_path, document_root=settings.MEDIA_ROOT)
    except OSError:
        resp = HttpResponse(
            raw_bytes,
            content_type=media_obj.content_type or 'application/octet-stream',
        )
        resp['Cache-Control'] = 'public, max-age=604800'
        return resp


urlpatterns = [
    path('', health_check, name='api_root'),
    path('health/', health_check, name='health_check'),
    path('admin/', admin.site.urls),
    path('', include('store.urls')),
    # Serve uploaded media from disk first, falling back to DB-persisted uploads after restarts
    re_path(r'^media/(?P<path>.*)$', serve_persistent_media),
]
