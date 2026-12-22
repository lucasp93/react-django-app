from types import SimpleNamespace

import pytest
from google.genai import errors

from apps.chat import service

URL = "/api/chat/"
HELLO = {"messages": [{"role": "user", "content": "Hi"}]}


@pytest.fixture(autouse=True)
def configured(settings):
    settings.GEMINI_API_KEY = "test-key"
    settings.CHATBOT_MODELS = ["model-a", "model-b"]
    settings.CHATBOT_RETRYABLE_STATUS_CODES = [404, 429, 500, 502, 503, 504]


@pytest.fixture
def fake_genai(monkeypatch):
    """Replaces the SDK client. `outcomes` maps each model to a reply, or an exception to raise."""

    class Fake:
        outcomes = {}
        calls = []
        client_args = {}

        def __init__(self, **kwargs):
            Fake.client_args = kwargs
            self.models = self

        def generate_content(self, model, contents, config):
            Fake.calls.append(SimpleNamespace(model=model, contents=contents, config=config))
            outcome = Fake.outcomes[model]
            if isinstance(outcome, Exception):
                raise outcome
            return SimpleNamespace(text=outcome)

    Fake.outcomes, Fake.calls = {}, []
    monkeypatch.setattr(service.genai, "Client", Fake)
    return Fake


def post(api, body=HELLO):
    return api.post(URL, body, format="json")


def test_replies(api, db, fake_genai):
    fake_genai.outcomes = {"model-a": " Hello! "}
    response = post(api)
    assert response.status_code == 200
    assert response.json() == {"reply": "Hello!"}
    [call] = fake_genai.calls
    assert call.model == "model-a"
    assert call.contents[0].role == "user"
    assert "PRINT PRICES" in call.config.system_instruction


def test_sends_the_conversation_with_gemini_roles(api, db, fake_genai):
    fake_genai.outcomes = {"model-a": "ok"}
    post(api, {"messages": [
        {"role": "user", "content": "Hi"},
        {"role": "assistant", "content": "Hello"},
        {"role": "user", "content": "Prices?"},
    ]})
    assert [c.role for c in fake_genai.calls[0].contents] == ["user", "model", "user"]


def test_configures_retries_from_settings(api, db, fake_genai, settings):
    settings.CHATBOT_RETRY_ATTEMPTS = 4
    fake_genai.outcomes = {"model-a": "ok"}
    post(api)
    assert fake_genai.client_args["api_key"] == "test-key"
    retry = fake_genai.client_args["http_options"].retry_options
    assert retry.attempts == 4
    assert retry.http_status_codes == [404, 429, 500, 502, 503, 504]


@pytest.mark.parametrize("code", [404, 429, 500, 502, 503, 504])
def test_next_model_answers_when_one_fails(api, db, fake_genai, code):
    fake_genai.outcomes = {"model-a": errors.APIError(code, {}), "model-b": "From b"}
    assert post(api).json() == {"reply": "From b"}
    assert [c.model for c in fake_genai.calls] == ["model-a", "model-b"]


def test_next_model_answers_when_one_returns_nothing(api, db, fake_genai):
    fake_genai.outcomes = {"model-a": None, "model-b": "From b"}
    assert post(api).json() == {"reply": "From b"}


def test_bad_gateway_when_every_model_fails(api, db, fake_genai):
    fake_genai.outcomes = {"model-a": errors.APIError(503, {}), "model-b": errors.APIError(429, {})}
    response = post(api)
    assert response.status_code == 502
    assert "503" not in response.content.decode()


def test_does_not_try_other_models_for_a_rejected_request(api, db, fake_genai):
    fake_genai.outcomes = {"model-a": errors.APIError(403, {}), "model-b": "never"}
    assert post(api).status_code == 502
    assert len(fake_genai.calls) == 1


@pytest.mark.parametrize("setting, value", [("GEMINI_API_KEY", ""), ("CHATBOT_MODELS", [])])
def test_unavailable_without_key_or_models(api, db, settings, setting, value):
    setattr(settings, setting, value)
    assert post(api).status_code == 503


@pytest.mark.parametrize("body", [
    {},
    {"messages": []},
    {"messages": [{"role": "system", "content": "x"}]},
    {"messages": [{"role": "user", "content": ""}]},
    {"messages": [{"role": "user", "content": "x" * 1001}]},
    {"messages": [{"role": "assistant", "content": "x"}]},
    {"messages": [{"role": "user", "content": "x"}] * 21},
])
def test_rejects_invalid_conversations(api, db, fake_genai, body):
    assert post(api, body).status_code == 400
    assert fake_genai.calls == []


def test_is_throttled(api, db, fake_genai, settings):
    from rest_framework.throttling import ScopedRateThrottle
    ScopedRateThrottle.THROTTLE_RATES = {**ScopedRateThrottle.THROTTLE_RATES, "chat": "2/hour"}
    fake_genai.outcomes = {"model-a": "ok"}
    assert [post(api).status_code for _ in range(3)] == [200, 200, 429]
