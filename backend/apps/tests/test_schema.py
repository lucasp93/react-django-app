import pytest
from django.urls import reverse
from drf_spectacular.drainage import GENERATOR_STATS
from drf_spectacular.generators import SchemaGenerator
from drf_spectacular.validation import validate_schema


@pytest.mark.parametrize(
    "name, url", [("schema", "/api/schema/"), ("swagger-ui", "/api/docs/"), ("redoc", "/api/redoc/")]
)
def test_documentation_is_public_even_with_a_bad_token(client, name, url):
    assert reverse(name) == url
    assert client.get(url, HTTP_AUTHORIZATION="Token expired").status_code == 200


def test_public_reads_do_not_require_a_token():
    paths = SchemaGenerator().get_schema(request=None, public=True)["paths"]
    for path in ["/api/albums/", "/api/albums/{id}/", "/api/photos/", "/api/photos/{id}/"]:
        assert {} in paths[path]["get"]["security"], path


def test_every_operation_has_its_own_summary_and_description():
    paths = SchemaGenerator().get_schema(request=None, public=True)["paths"]
    operations = [operation for methods in paths.values() for operation in methods.values()]
    for field in ("summary", "description"):
        # A repeated or missing one is usually the class docstring, used for lack of a text of its own.
        texts = [operation.get(field) for operation in operations]
        assert all(texts) and len(set(texts)) == len(texts), field


def test_schema_is_valid_and_has_no_warnings():
    GENERATOR_STATS.reset()
    schema = SchemaGenerator().get_schema(request=None, public=True)
    validate_schema(schema)
    assert not GENERATOR_STATS, [*GENERATOR_STATS._warn_cache, *GENERATOR_STATS._error_cache]
