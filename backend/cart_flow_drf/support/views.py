from django.db import transaction
from django.db.models import Count, Q
from rest_framework import status, viewsets
from rest_framework.decorators import action

from accounts.models import User
from accounts.permissions import IsActiveCustomer, require_admin_roles
from config.responses import api_success

from .models import SupportTicket, TicketMessage
from .serializers import (
    AdminTicketUpdateSerializer,
    SupportTicketCreateSerializer,
    SupportTicketDetailSerializer,
    SupportTicketListSerializer,
    TicketMessageSerializer,
    TicketReplySerializer,
    _save_uploaded_attachments,
)

IsSupportAdmin = require_admin_roles(
    User.AdminRole.SUPPORT_LEAD, User.AdminRole.ORDERS_LOGISTICS
)


def _create_ticket_reply(ticket, request):
    serializer = TicketReplySerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    with transaction.atomic():
        msg = TicketMessage.objects.create(
            ticket=ticket,
            sender=request.user,
            body=serializer.validated_data["body"],
        )
        _save_uploaded_attachments(msg, request.FILES.getlist("attachments"))
        if (
            request.user.user_type == User.UserType.ADMIN
            and ticket.status == SupportTicket.Status.OPEN
        ):
            ticket.status = SupportTicket.Status.IN_PROGRESS
            ticket.save(update_fields=["status", "updated_at"])
        else:
            ticket.save(update_fields=["updated_at"])
    return api_success(
        data=TicketMessageSerializer(msg, context={"request": request}).data,
        message="Reply sent.",
        status_code=status.HTTP_201_CREATED,
    )


class CustomerTicketViewSet(viewsets.ModelViewSet):
    permission_classes = [IsActiveCustomer]
    http_method_names = ["get", "post"]

    def get_serializer_class(self):
        if self.action == "create":
            return SupportTicketCreateSerializer
        if self.action == "retrieve":
            return SupportTicketDetailSerializer
        return SupportTicketListSerializer

    def get_queryset(self):
        return (
            SupportTicket.objects.filter(user=self.request.user)
            .select_related("user", "order")
            .prefetch_related("messages__sender", "messages__attachments")
        )

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        ticket = serializer.save()
        return api_success(
            data=SupportTicketDetailSerializer(ticket, context={"request": request}).data,
            message="Support ticket raised.",
            status_code=status.HTTP_201_CREATED,
        )

    @action(detail=True, methods=["post"])
    def reply(self, request, pk=None):
        return _create_ticket_reply(self.get_object(), request)


class AdminTicketViewSet(viewsets.ModelViewSet):
    permission_classes = [IsSupportAdmin]
    http_method_names = ["get", "patch", "post"]

    def get_serializer_class(self):
        if self.action == "partial_update":
            return AdminTicketUpdateSerializer
        if self.action == "retrieve":
            return SupportTicketDetailSerializer
        return SupportTicketListSerializer

    def get_queryset(self):
        qs = SupportTicket.objects.select_related("user", "order").prefetch_related(
            "messages__sender", "messages__attachments"
        )
        ticket_status = self.request.query_params.get("status")
        category = self.request.query_params.get("category")
        search = self.request.query_params.get("search", "").strip()

        if ticket_status and ticket_status != "all":
            qs = qs.filter(status=ticket_status)
        if category and category != "all":
            qs = qs.filter(category=category)
        if search:
            qs = qs.filter(
                Q(ticket_number__icontains=search)
                | Q(subject__icontains=search)
                | Q(user__first_name__icontains=search)
                | Q(user__last_name__icontains=search)
                | Q(user__email__icontains=search)
                | Q(order__order_number__icontains=search)
            )
        return qs

    @action(detail=False, methods=["get"])
    def counts(self, request):
        agg = SupportTicket.objects.aggregate(
            total=Count("id"),
            open_count=Count("id", filter=Q(status=SupportTicket.Status.OPEN)),
            in_progress_count=Count("id", filter=Q(status=SupportTicket.Status.IN_PROGRESS)),
            resolved_count=Count(
                "id",
                filter=Q(
                    status__in=[
                        SupportTicket.Status.RESOLVED,
                        SupportTicket.Status.CLOSED,
                    ]
                ),
            ),
        )
        return api_success(
            data={
                "total": int(agg["total"] or 0),
                "open_count": int(agg["open_count"] or 0),
                "in_progress_count": int(agg["in_progress_count"] or 0),
                "resolved_count": int(agg["resolved_count"] or 0),
            }
        )

    @action(detail=True, methods=["post"])
    def reply(self, request, pk=None):
        return _create_ticket_reply(self.get_object(), request)
