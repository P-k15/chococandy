"""Helpers for resolving catalog image paths safely across serializers."""
from rest_framework.request import Request


def resolve_media_url(request: Request | None, path: str | None) -> str | None:
    """Resolve stored asset paths into absolute URLs when request context is available."""
    if not path:
        return None
    if path.startswith(('http://', 'https://')):
        return path
    normalized = path if path.startswith('/') else f'/{path}'
    if request is not None:
        return request.build_absolute_uri(normalized)
    return normalized
