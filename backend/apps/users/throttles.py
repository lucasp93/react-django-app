from rest_framework.throttling import SimpleRateThrottle


class ResetEmailThrottle(SimpleRateThrottle):
    """Limits the reset emails one account receives, whoever asks for them and from wherever."""

    scope = "password_reset_account"

    def __init__(self, user):
        self.user = user
        super().__init__()

    def get_cache_key(self, request, view):
        return self.cache_format % {"scope": self.scope, "ident": self.user.pk}
