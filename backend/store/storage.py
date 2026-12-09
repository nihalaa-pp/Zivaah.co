import mimetypes

from django.apps import apps
from django.core.files.base import ContentFile
from django.core.files.storage import FileSystemStorage
from django.db.utils import OperationalError, ProgrammingError


class PersistentMediaStorage(FileSystemStorage):
    """Stores uploads on local disk and mirrors file bytes into StoredMediaFile."""

    @staticmethod
    def _normalize_name(name):
        return (name or '').replace('\\', '/').lstrip('/')

    @staticmethod
    def _media_model():
        return apps.get_model('store', 'StoredMediaFile')

    def exists(self, name):
        if super().exists(name):
            return True
        norm = self._normalize_name(name)
        if not norm:
            return False
        try:
            return self._media_model().objects.filter(name=norm).exists()
        except (OperationalError, ProgrammingError):
            return False

    def _open(self, name, mode='rb'):
        if super().exists(name):
            return super()._open(name, mode)
        norm = self._normalize_name(name)
        try:
            obj = self._media_model().objects.filter(name=norm).first()
            if obj is not None:
                return ContentFile(bytes(obj.data), name=norm)
        except (OperationalError, ProgrammingError):
            pass
        return super()._open(name, mode)

    def _save(self, name, content):
        if hasattr(content, 'seek'):
            content.seek(0)
        raw_bytes = content.read()
        saved_name = super()._save(name, ContentFile(raw_bytes))
        norm = self._normalize_name(saved_name)
        ct = (
            getattr(content, 'content_type', None)
            or mimetypes.guess_type(norm)[0]
            or 'application/octet-stream'
        )
        try:
            self._media_model().objects.update_or_create(
                name=norm[:255],
                defaults={
                    'content_type': ct[:120],
                    'data': raw_bytes,
                    'size': len(raw_bytes),
                },
            )
        except (OperationalError, ProgrammingError):
            pass
        return saved_name

    def delete(self, name):
        super().delete(name)
        norm = self._normalize_name(name)
        if norm:
            try:
                self._media_model().objects.filter(name=norm).delete()
            except (OperationalError, ProgrammingError):
                pass

    def size(self, name):
        if super().exists(name):
            return super().size(name)
        norm = self._normalize_name(name)
        try:
            sz = (
                self._media_model()
                .objects.filter(name=norm)
                .values_list('size', flat=True)
                .first()
            )
            if sz is not None:
                return sz
        except (OperationalError, ProgrammingError):
            pass
        return super().size(name)
