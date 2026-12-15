from rest_framework.throttling import ScopedRateThrottle


class AddressRateThrottle(ScopedRateThrottle):
    """
    Counts by client address, also for logged-in users: accounts are free, so a
    limit per account would be no limit on the emails that orders send.
    """

    def get_cache_key(self, request, view):
        return self.cache_format % {"scope": self.scope, "ident": self.get_ident(request)}
