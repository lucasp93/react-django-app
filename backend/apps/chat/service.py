"""Answers chat messages with Google's Gemini models, through the google-genai SDK."""

import logging

from django.conf import settings
from google import genai
from google.genai import errors, types

from .knowledge import build_system_instruction

logger = logging.getLogger(__name__)


class ChatNotConfigured(Exception):
    """There is no API key or no model."""


class ChatUnavailable(Exception):
    """No model could answer."""


def _client():
    retry_options = types.HttpRetryOptions(
        attempts=settings.CHATBOT_RETRY_ATTEMPTS,
        initial_delay=settings.CHATBOT_RETRY_INITIAL_DELAY,
        max_delay=settings.CHATBOT_RETRY_MAX_DELAY,
        exp_base=settings.CHATBOT_RETRY_EXP_BASE,
        jitter=settings.CHATBOT_RETRY_JITTER,
        http_status_codes=settings.CHATBOT_RETRYABLE_STATUS_CODES,
    )
    return genai.Client(
        api_key=settings.GEMINI_API_KEY,
        http_options=types.HttpOptions(timeout=settings.CHATBOT_TIMEOUT_MS, retry_options=retry_options),
    )


def _contents(messages):
    return [
        types.Content(
            role="user" if message["role"] == "user" else "model",
            parts=[types.Part(text=message["content"])],
        )
        for message in messages
    ]


def _worth_trying_next_model(error):
    """
    Errors of the model or the connection, not of the request: another model may work.
    A status outside the retryable ones (a wrong key, a bad request) would fail with every model.
    """
    if isinstance(error, errors.APIError):
        return error.code in settings.CHATBOT_RETRYABLE_STATUS_CODES
    return True  # Timeouts and refused connections.


def answer(messages):
    """The reply to a conversation (a list of {"role", "content"}), as Markdown."""
    if not settings.GEMINI_API_KEY or not settings.CHATBOT_MODELS:
        raise ChatNotConfigured

    client = _client()
    config = types.GenerateContentConfig(
        system_instruction=build_system_instruction(),
        temperature=settings.CHATBOT_TEMPERATURE,
        max_output_tokens=settings.CHATBOT_MAX_OUTPUT_TOKENS,
    )
    contents = _contents(messages)

    for model in settings.CHATBOT_MODELS:
        try:
            print("trying model: ", model)
            response = client.models.generate_content(model=model, contents=contents, config=config)
        except Exception as error:
            if not _worth_trying_next_model(error):
                logger.exception("Chatbot request rejected by model %s.", model)
                raise ChatUnavailable from error
            logger.warning("Chatbot model %s failed (%s): trying the next one.", model, error)
            continue
        text = (response.text or "").strip()
        if text:
            return text
        logger.warning("Chatbot model %s returned no text: trying the next one.", model)

    raise ChatUnavailable
