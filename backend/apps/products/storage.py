"""PostgreSQL-backed storage for CHOCOCANDY, replacing ephemeral container filesystem storage."""
import hashlib
import io
import mimetypes
import uuid
from typing import Any

from django.core.files.base import ContentFile, File
from django.core.files.storage import Storage
from django.utils.deconstruct import deconstructible


@deconstructible
class DatabaseStorage(Storage):
    """Storage backend that persists binary files directly into PostgreSQL StoredImage table."""

    def __init__(self, **kwargs: Any) -> None:
        super().__init__()

    @staticmethod
    def _get_stored_image_model():
        from apps.products.models import StoredImage
        return StoredImage

    def _open(self, name: str, mode: str = 'rb') -> File:
        StoredImage = self._get_stored_image_model()
        clean_name = name.rsplit('/', 1)[-1]
        img = StoredImage.objects.filter(filename__iexact=clean_name).first()
        if not img:
            try:
                raw_stem = clean_name.split('.')[0]
                img = StoredImage.objects.filter(pk=uuid.UUID(raw_stem)).first()
            except (ValueError, AttributeError):
                pass
        if not img:
            raise FileNotFoundError(f"Stored image '{name}' not found in database.")
        return ContentFile(bytes(img.data), name=img.filename)

    def _save(self, name: str, content: File) -> str:
        StoredImage = self._get_stored_image_model()
        if hasattr(content, 'seek'):
            content.seek(0)
        raw_bytes = content.read()
        if not isinstance(raw_bytes, bytes):
            raw_bytes = str(raw_bytes).encode('utf-8')

        sha256 = hashlib.sha256(raw_bytes).hexdigest()
        clean_name = name.rsplit('/', 1)[-1] or f'{uuid.uuid4().hex[:12]}.png'

        mime_type, _ = mimetypes.guess_type(clean_name)
        if not mime_type:
            mime_type = 'image/png' if clean_name.lower().endswith('.png') else 'image/jpeg'

        # Deduplicate: if an image with the exact same binary content already exists, reuse it
        existing = StoredImage.objects.filter(sha256=sha256).first()
        if existing:
            return f'db-images/{existing.id}/{existing.filename}'

        stored = StoredImage.objects.create(
            filename=clean_name,
            content_type=mime_type,
            size_bytes=len(raw_bytes),
            data=raw_bytes,
            sha256=sha256,
        )
        return f'db-images/{stored.id}/{stored.filename}'

    def exists(self, name: str) -> bool:
        StoredImage = self._get_stored_image_model()
        clean_name = name.rsplit('/', 1)[-1]
        if StoredImage.objects.filter(filename__iexact=clean_name).exists():
            return True
        try:
            raw_stem = clean_name.split('.')[0]
            return StoredImage.objects.filter(pk=uuid.UUID(raw_stem)).exists()
        except (ValueError, AttributeError):
            return False

    def url(self, name: str) -> str:
        if not name:
            return ''
        if name.startswith(('http://', 'https://', '/api/products/images/')):
            return name

        # Format: db-images/<uuid>/<filename>
        parts = name.split('/')
        StoredImage = self._get_stored_image_model()
        for part in parts:
            try:
                val_uuid = uuid.UUID(part)
                img = StoredImage.objects.filter(pk=val_uuid).first()
                if img:
                    return f'/api/products/images/{img.id}/{img.filename}'
            except ValueError:
                pass

        # Match by filename
        clean_name = parts[-1]
        img = StoredImage.objects.filter(filename__iexact=clean_name).first()
        if img:
            return f'/api/products/images/{img.id}/{img.filename}'

        return f'/api/products/images/{name}'

    def size(self, name: str) -> int:
        StoredImage = self._get_stored_image_model()
        clean_name = name.rsplit('/', 1)[-1]
        img = StoredImage.objects.filter(filename__iexact=clean_name).first()
        if img:
            return img.size_bytes
        return 0

    def delete(self, name: str) -> None:
        StoredImage = self._get_stored_image_model()
        clean_name = name.rsplit('/', 1)[-1]
        StoredImage.objects.filter(filename__iexact=clean_name).delete()

    def path(self, name: str) -> str:
        raise NotImplementedError('DatabaseStorage does not expose direct local filesystem paths.')
