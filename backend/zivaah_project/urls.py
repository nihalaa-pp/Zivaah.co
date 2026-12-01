from django.conf import settings
from django.contrib import admin
from django.http import JsonResponse
from django.urls import include, path, re_path
from django.views.static import serve


def health_check(request):
    return JsonResponse({
        'service': 'Zivaah Backend API',
        'status': 'ok',
        'endpoints': {
            'storefront_home': '/api/home/',
            'shop': '/api/shop/',
            'reels': '/api/reels/',
            'chatbot': '/api/chatbot/',
            'admin_login': '/api/manage/login/',
        },
    })


urlpatterns = [
    path('', health_check, name='api_root'),
    path('health/', health_check, name='health_check'),
    path('admin/', admin.site.urls),
    path('', include('store.urls')),
    # Serve uploaded media files both locally and in basic Render deployments
    re_path(r'^media/(?P<path>.*)$', serve, {'document_root': settings.MEDIA_ROOT}),
]
