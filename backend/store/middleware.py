from django.http import HttpResponse


class ZivaahCorsMiddleware:
    """Allow cross-origin API calls from Vercel / local decoupled frontend & admin origins."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if request.method == 'OPTIONS':
            response = HttpResponse(status=200)
        else:
            response = self.get_response(request)

        origin = request.headers.get('Origin')
        response['Access-Control-Allow-Origin'] = origin if origin else '*'
        response['Vary'] = 'Origin'
        response['Access-Control-Allow-Credentials'] = 'true'
        response['Access-Control-Allow-Headers'] = (
            'Content-Type, Authorization, X-Zivaah-Session, X-Requested-With, Accept'
        )
        response['Access-Control-Allow-Methods'] = 'GET, POST, PUT, PATCH, DELETE, OPTIONS'
        response['Access-Control-Max-Age'] = '86400'
        return response

