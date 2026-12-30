import hashlib
import json
import math
import os
import re
from typing import Any, Dict, List

import httpx
from fastapi import HTTPException
from pydantic import ValidationError

# Importing config loads the backend environment file.
from app.core import config  # noqa: F401


def provider() -> str:
    selected = os.getenv("AI_PROVIDER", "auto").strip().lower() or "auto"
    if selected == "auto":
        return "openai" if api_key() else "demo"
    if selected not in ("openai", "ollama", "demo"):
        raise HTTPException(status_code=503, detail="AI_PROVIDER must be auto, openai, ollama, or demo.")
    return selected


def api_key() -> str:
    return (os.getenv("AI_API_KEY") or os.getenv("OPENAI_API_KEY") or "").strip()


def base_url() -> str:
    default = "http://localhost:11434/v1" if provider() == "ollama" else "https://api.openai.com/v1"
    return (os.getenv("AI_BASE_URL", "").strip() or default).rstrip("/")


def chat_model() -> str:
    default = "llama3.1" if provider() == "ollama" else "gpt-4o-mini"
    return os.getenv("AI_CHAT_MODEL", "").strip() or default


def embedding_model() -> str:
    default = "nomic-embed-text" if provider() == "ollama" else "text-embedding-3-small"
    return os.getenv("AI_EMBEDDING_MODEL", "").strip() or default


def embedding_id() -> str:
    p = provider()
    if p == "demo":
        return "demo:hashed-v1"
    raw = "{}:{}:{}".format(p, base_url(), embedding_model())
    if len(raw) <= 255:
        return raw
    return hashlib.sha256(raw.encode()).hexdigest()


def status_info() -> Dict[str, Any]:
    p = provider()
    return {
        "provider": p,
        "demo": p == "demo",
        "chat_model": "Demo mode" if p == "demo" else chat_model(),
        "embedding_model": "Demo keyword vectors" if p == "demo" else embedding_model(),
        "vector_store": "MySQL",
    }


def _post(path: str, payload: dict) -> dict:
    headers = {"Content-Type": "application/json"}
    key = api_key()
    if provider() == "openai" and not key:
        raise HTTPException(status_code=503, detail="Set AI_API_KEY in backend/.env to use the AI provider.")
    if key:
        headers["Authorization"] = "Bearer " + key
    try:
        response = httpx.post(base_url() + path, json=payload, headers=headers, timeout=60.0)
    except httpx.TimeoutException:
        raise HTTPException(status_code=504, detail="The AI provider timed out. Please try again.")
    except httpx.HTTPError:
        raise HTTPException(status_code=502, detail="Could not connect to the AI provider.")
    if response.status_code >= 400:
        if response.status_code in (401, 403):
            detail = "The AI provider rejected the configured API credentials."
        elif response.status_code == 429:
            detail = "The AI provider rate limit or quota was reached. Please try again later."
        else:
            detail = "The AI provider returned an error (HTTP {}). Check the configured models and provider settings.".format(response.status_code)
        raise HTTPException(status_code=502, detail=detail)
    try:
        data = response.json()
        if not isinstance(data, dict):
            raise ValueError()
        return data
    except ValueError:
        raise HTTPException(status_code=502, detail="The AI provider returned an invalid response.")


def chat(messages: List[dict], **kwargs) -> dict:
    payload = {"model": chat_model(), "messages": messages}
    payload.update(kwargs)
    data = _post("/chat/completions", payload)
    try:
        message = data["choices"][0]["message"]
        if not isinstance(message, dict):
            raise ValueError()
    except (KeyError, IndexError, TypeError, ValueError):
        raise HTTPException(status_code=502, detail="The AI provider returned an invalid chat response.")
    if message.get("refusal"):
        raise HTTPException(status_code=422, detail="The AI provider declined to process this request.")
    return message


def strict_schema(model) -> dict:
    schema = model.model_json_schema()

    def clean(node):
        if isinstance(node, dict):
            node.pop("title", None)
            node.pop("default", None)
            if node.get("type") == "object" and "properties" in node:
                node["additionalProperties"] = False
                node["required"] = list(node["properties"].keys())
            for key, value in list(node.items()):
                if key == "properties":
                    for child in value.values():
                        clean(child)
                else:
                    clean(value)
        elif isinstance(node, list):
            for child in node:
                clean(child)

    clean(schema)
    return schema


def structured(system: str, user: str, model):
    schema = strict_schema(model)
    mode = os.getenv("AI_STRUCTURED_MODE", "json_schema").strip().lower()
    if mode == "json_object":
        response_format = {"type": "json_object"}
    else:
        response_format = {
            "type": "json_schema",
            "json_schema": {"name": model.__name__, "strict": True, "schema": schema},
        }
    messages = [
        {
            "role": "system",
            "content": system + "\nReturn only a JSON object matching this schema:\n" + json.dumps(schema),
        },
        {"role": "user", "content": user},
    ]
    for attempt in range(2):
        message = chat(messages, response_format=response_format)
        content = message.get("content") or ""
        try:
            cleaned = content.strip()
            if cleaned.startswith("```"):
                cleaned = re.sub(r"^```(?:json)?\s*|\s*```$", "", cleaned)
            return model.model_validate_json(cleaned)
        except (ValidationError, ValueError, AttributeError):
            if attempt == 0:
                messages.append({"role": "assistant", "content": content if isinstance(content, str) else ""})
                messages.append({"role": "user", "content": "The previous response did not match the required schema. Return a corrected JSON object."})
    raise HTTPException(status_code=502, detail="The AI provider returned data that did not match the required structure.")


STOPWORDS = set(
    "a an the and or but is are was were be been being to of in on for with at by from as it this that these those "
    "i you we they he she my our your me what which who whom how when where why do does did can could would should "
    "will please tell about show find list get give me any all there have has had into if".split()
)

# Small synonym groups make the offline demonstration a little less dependent on exact wording.
SYNONYMS = {
    "refund": "refund", "refunds": "refund", "refunded": "refund", "reimbursement": "refund", "moneyback": "refund",
    "price": "price", "prices": "price", "pricing": "price", "cost": "price", "costs": "price", "fee": "price", "fees": "price",
    "cancel": "cancel", "cancellation": "cancel", "cancelled": "cancel", "canceled": "cancel",
    "support": "support", "help": "support", "assistance": "support",
    "phone": "phone", "mobile": "phone", "telephone": "phone",
    "hours": "hours", "timing": "hours", "timings": "hours", "schedule": "hours",
}


def tokens(value: str) -> List[str]:
    result = []
    for word in re.findall(r"\w+", value.lower(), flags=re.UNICODE):
        if word in STOPWORDS:
            continue
        word = SYNONYMS.get(word, word)
        if len(word) > 4 and word.endswith("s") and not word.endswith("ss"):
            word = word[:-1]
        result.append(word)
    return result


def demo_embedding(value: str) -> List[float]:
    vector = [0.0] * 384
    for word in tokens(value):
        digest = hashlib.sha256(word.encode("utf-8")).digest()
        index = int.from_bytes(digest[:4], "big") % len(vector)
        sign = 1.0 if digest[4] % 2 == 0 else -1.0
        vector[index] += sign
    norm = math.sqrt(sum(x * x for x in vector))
    if norm:
        vector = [x / norm for x in vector]
    return vector


def embed(values: List[str]) -> List[List[float]]:
    if provider() == "demo":
        return [demo_embedding(v) for v in values]
    vectors = []
    for start in range(0, len(values), 32):
        batch = values[start:start + 32]
        data = _post("/embeddings", {"model": embedding_model(), "input": batch})
        try:
            items = sorted(data["data"], key=lambda item: item["index"])
            if len(items) != len(batch):
                raise ValueError()
            for item in items:
                vector = [float(x) for x in item["embedding"]]
                if not vector or not all(math.isfinite(x) for x in vector):
                    raise ValueError()
                vectors.append(vector)
        except (KeyError, TypeError, ValueError):
            raise HTTPException(status_code=502, detail="The AI provider returned invalid embeddings.")
    return vectors


def cosine(a: List[float], b: List[float]) -> float:
    if not a or len(a) != len(b):
        return 0.0
    denominator = math.sqrt(sum(x * x for x in a)) * math.sqrt(sum(y * y for y in b))
    if denominator == 0:
        return 0.0
    return sum(x * y for x, y in zip(a, b)) / denominator
