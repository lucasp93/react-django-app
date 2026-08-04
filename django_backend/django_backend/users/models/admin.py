from django.contrib import admin
from ..models import User

@admin.register(User)
class UserAdmin(admin.ModelAdmin):
    list_display = ("username", "role", "email", "update_at")
    list_filter = ("role",)
    search_fields = ("username", "email")
    ordering = ("-created_at",)

