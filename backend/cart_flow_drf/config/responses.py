from django.http import JsonResponse
from rest_framework import status
from rest_framework.pagination import PageNumberPagination
from rest_framework.renderers import JSONRenderer
from rest_framework.response import Response
from rest_framework.views import exception_handler


def api_success(data=None, message="OK", status_code=status.HTTP_200_OK, meta=None):
    payload = {
        "success": True,
        "status_code": status_code,
        "message": message,
        "data": data,
    }
    if meta is not None:
        payload["meta"] = meta
    return Response(payload, status=status_code)


def api_error(
    message="Request failed", errors=None, status_code=status.HTTP_400_BAD_REQUEST
):
    return Response(
        {
            "success": False,
            "status_code": status_code,
            "message": message,
            "errors": errors,
        },
        status=status_code,
    )


class StandardPagination(PageNumberPagination):
    page_size = 20
    page_size_query_param = "page_size"
    max_page_size = 100

    def get_paginated_response(self, data):
        total_pages = (
            (self.page.paginator.count + self.get_page_size(self.request) - 1)
            // self.get_page_size(self.request)
            if self.page.paginator.count > 0
            else 1
        )
        return Response(
            {
                "success": True,
                "status_code": status.HTTP_200_OK,
                "message": "OK",
                "data": data,
                "meta": {
                    "count": self.page.paginator.count,
                    "page": self.page.number,
                    "page_size": self.get_page_size(self.request),
                    "total_pages": total_pages,
                    "next": self.get_next_link(),
                    "previous": self.get_previous_link(),
                },
            }
        )


def _extract_error_message(data, fallback="Request failed"):
    if isinstance(data, str):
        return data
    if isinstance(data, list) and data:
        return _extract_error_message(data[0], fallback)
    if isinstance(data, dict):
        if "detail" in data:
            return _extract_error_message(data["detail"], fallback)
        if "non_field_errors" in data:
            return _extract_error_message(data["non_field_errors"], fallback)
        for key, val in data.items():
            inner = _extract_error_message(val, "")
            if inner:
                label = str(key).replace("_", " ").capitalize()
                return f"{label}: {inner}"
    return fallback


class StandardJSONRenderer(JSONRenderer):
    """Wraps all DRF responses into a single consistent JSON envelope."""

    def render(self, data, accepted_media_type=None, renderer_context=None):
        response = renderer_context.get("response") if renderer_context else None
        status_code = response.status_code if response else status.HTTP_200_OK

        if status_code == status.HTTP_204_NO_CONTENT:
            return b""

        if isinstance(data, dict) and "success" in data and "status_code" in data:
            return super().render(data, accepted_media_type, renderer_context)

        is_success = status_code < 400
        if is_success:
            wrapped = {
                "success": True,
                "status_code": status_code,
                "message": getattr(response, "status_text", "OK") or "OK",
                "data": data,
            }
        else:
            has_detail_only = isinstance(data, dict) and set(data.keys()) == {"detail"}
            wrapped = {
                "success": False,
                "status_code": status_code,
                "message": _extract_error_message(data),
                "errors": None if has_detail_only else data,
            }

        return super().render(wrapped, accepted_media_type, renderer_context)


def standard_exception_handler(exc, context):
    response = exception_handler(exc, context)
    if response is None:
        return Response(
            {
                "success": False,
                "status_code": status.HTTP_500_INTERNAL_SERVER_ERROR,
                "message": "Internal server error",
                "errors": None,
            },
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

    data = response.data
    has_detail_only = isinstance(data, dict) and set(data.keys()) == {"detail"}
    response.data = {
        "success": False,
        "status_code": response.status_code,
        "message": _extract_error_message(data),
        "errors": None if has_detail_only else data,
    }
    return response


def json_404_handler(request, exception=None):
    return JsonResponse(
        {
            "success": False,
            "status_code": 404,
            "message": "Endpoint not found",
            "errors": None,
        },
        status=404,
    )


def json_500_handler(request):
    return JsonResponse(
        {
            "success": False,
            "status_code": 500,
            "message": "Internal server error",
            "errors": None,
        },
        status=500,
    )
