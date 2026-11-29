from django.contrib import admin

from .models import SupportTicket, TicketAttachment, TicketMessage


class TicketMessageInline(admin.TabularInline):
    model = TicketMessage
    extra = 0


@admin.register(SupportTicket)
class SupportTicketAdmin(admin.ModelAdmin):
    list_display = ("ticket_number", "user", "order", "category", "status", "updated_at")
    list_filter = ("status", "category")
    search_fields = ("ticket_number", "subject", "user__email")
    inlines = [TicketMessageInline]


@admin.register(TicketAttachment)
class TicketAttachmentAdmin(admin.ModelAdmin):
    list_display = ("file", "created_at")
