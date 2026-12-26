from django.db import transaction
from rest_framework import serializers

from orders.models import Order

from .models import SupportTicket, TicketAttachment, TicketMessage


class TicketAttachmentSerializer(serializers.ModelSerializer):
    file_name = serializers.SerializerMethodField()

    class Meta:
        model = TicketAttachment
        fields = ["id", "file", "file_name", "created_at"]

    def get_file_name(self, obj):
        return obj.file.name.rsplit("/", 1)[-1] if obj.file else ""


class TicketMessageSerializer(serializers.ModelSerializer):
    sender_name = serializers.CharField(
        source="sender.full_name", read_only=True, default="Support"
    )
    sender_type = serializers.ReadOnlyField()
    attachments = TicketAttachmentSerializer(many=True, read_only=True)

    class Meta:
        model = TicketMessage
        fields = [
            "id",
            "sender_name",
            "sender_type",
            "body",
            "attachments",
            "created_at",
        ]


class SupportTicketListSerializer(serializers.ModelSerializer):
    customer_id = serializers.IntegerField(source="user.id", read_only=True)
    customer_name = serializers.CharField(source="user.full_name", read_only=True)
    customer_email = serializers.EmailField(source="user.email", read_only=True)
    order_number = serializers.CharField(
        source="order.order_number", read_only=True, default=None
    )
    message_count = serializers.IntegerField(source="messages.count", read_only=True)
    description = serializers.SerializerMethodField()

    class Meta:
        model = SupportTicket
        fields = [
            "id",
            "ticket_number",
            "customer_id",
            "customer_name",
            "customer_email",
            "order",
            "order_number",
            "subject",
            "category",
            "status",
            "message_count",
            "description",
            "created_at",
            "updated_at",
        ]

    def get_description(self, obj):
        msgs = sorted(obj.messages.all(), key=lambda m: m.created_at)
        return msgs[0].body if msgs else obj.subject


class SupportTicketDetailSerializer(SupportTicketListSerializer):
    messages = TicketMessageSerializer(many=True, read_only=True)

    class Meta(SupportTicketListSerializer.Meta):
        fields = SupportTicketListSerializer.Meta.fields + ["messages"]


class SupportTicketCreateSerializer(serializers.Serializer):
    order_id = serializers.IntegerField(required=False, allow_null=True)
    subject = serializers.CharField(max_length=200)
    category = serializers.ChoiceField(
        choices=SupportTicket.Category.choices,
        default=SupportTicket.Category.OTHER,
    )
    message = serializers.CharField()

    def validate_order_id(self, value):
        if value is None:
            return None
        user = self.context["request"].user
        order = Order.objects.filter(pk=value, user=user).first()
        if not order:
            raise serializers.ValidationError("Referenced order not found.")
        return order

    @transaction.atomic
    def create(self, validated_data):
        request = self.context["request"]
        order = validated_data.pop("order_id", None)
        body = validated_data.pop("message")
        ticket = SupportTicket.objects.create(
            user=request.user,
            order=order,
            **validated_data,
        )
        msg = TicketMessage.objects.create(
            ticket=ticket,
            sender=request.user,
            body=body,
        )
        _save_uploaded_attachments(msg, request.FILES.getlist("attachments"))
        return ticket


class TicketReplySerializer(serializers.Serializer):
    body = serializers.CharField()


class AdminTicketUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = SupportTicket
        fields = ["status"]


def _save_uploaded_attachments(message, uploaded_files):
    TicketAttachment.objects.bulk_create(
        [TicketAttachment(message=message, file=f) for f in uploaded_files]
    )
