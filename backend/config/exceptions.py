"""Standard JSON API exception handling and Django HTTP error views."""
import logging
from typing import Any

from django.http import HttpRequest, JsonResponse
from rest_framework import status
from rest_framework.exceptions import APIException
from rest_framework.response import Response
from rest_framework.views import exception_handler

logger = logging.getLogger('config.api')


def _build_error_payload(
    *,
    code: str,
    message: str,
    status_code: int,
    details: Any = None,
) -> dict[str, Any]:
    payload: dict[str, Any] = {
        'success': False,
        'error': {
            'code': code,
            'message': message,
            'status_code': status_code,
        },
    }
    if details is not None:
        payload['error']['details'] = details
    return payload


def custom_exception_handler(exc: Exception, context: dict[str, Any]) -> Response:
    """Wrap DRF exceptions cleanly and convert unexpected errors into JSON 500 responses."""
    response = exception_handler(exc, context)
    if response is None:
        logger.exception('Unhandled exception in API view', exc_info=exc)
        return Response(
            _build_error_payload(
                code='internal_server_error',
                message='An unexpected server error occurred.',
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            ),
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

    code = exc.get_codes() if isinstance(exc, APIException) else 'api_error'
    if isinstance(code, (dict, list)):
        code = 'validation_error'

    detail_data = response.data
    if isinstance(detail_data, dict) and 'detail' in detail_data and len(detail_data) == 1:
        message = str(detail_data['detail'])
        details = None
    elif isinstance(detail_data, list):
        message = str(detail_data[0]) if detail_data else 'Request error.'
        details = detail_data
    elif isinstance(detail_data, dict):
        message = 'Request validation failed.'
        details = detail_data
    else:
        message = str(detail_data)
        details = None

    response.data = _build_error_payload(
        code=str(code),
        message=message,
        status_code=response.status_code,
        details=details,
    )
    return response


def api_not_found_view(request: HttpRequest, exception: Exception | None = None) -> JsonResponse:
    """Return consistent JSON for unmatched URL routes."""
    return JsonResponse(
        _build_error_payload(
            code='not_found',
            message=f'Endpoint "{request.path}" was not found.',
            status_code=status.HTTP_404_NOT_FOUND,
        ),
        status=status.HTTP_404_NOT_FOUND,
    )


def api_server_error_view(request: HttpRequest) -> JsonResponse:
    """Return consistent JSON for server errors outside DRF dispatch."""
    return JsonResponse(
        _build_error_payload(
            code='internal_server_error',
            message='An unexpected server error occurred.',
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        ),
        status=status.HTTP_500_INTERNAL_SERVER_ERROR,
    )
