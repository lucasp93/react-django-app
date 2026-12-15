"""How emails are shown in the terminal when there is no SMTP."""

from django.core.mail.backends.console import EmailBackend


def printable(text, keep=""):
    """
    Escapes invisible characters. The contact form is public, and they could
    rewrite what the terminal shows or run its commands.
    """
    return "".join(
        char if char.isprintable() or char in keep else char.encode("unicode_escape").decode("ascii")
        for char in text
    )


class ReadableConsoleBackend(EmailBackend):
    """
    Prints emails as they are read. Django's own prints them encoded for delivery,
    which cuts long lines and breaks the links that are copied or clicked.
    """

    def write_message(self, message):
        headers = {
            "Subject": str(message.subject),
            "From": str(message.from_email),
            "To": ", ".join(message.to),
            "Cc": ", ".join(message.cc),
            "Bcc": ", ".join(message.bcc),
            "Reply-To": ", ".join(message.reply_to),
        }
        lines = [f"{name}: {printable(value)}" for name, value in headers.items() if value]
        body = printable(str(message.body).replace("\r\n", "\n"), keep="\n\t")
        text = "\n".join([*lines, "", body, "-" * 79, ""])
        # A terminal that is not UTF-8 must not make the request fail.
        encoding = getattr(self.stream, "encoding", None) or "utf-8"
        self.stream.write(text.encode(encoding, "backslashreplace").decode(encoding))
