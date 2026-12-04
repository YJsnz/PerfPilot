"""Common chat-completion contract for cloud and local model backends.

The provider transports model requests only. Authorization to disclose project
context and the approval gates for tools, builds, runs, and Patch application
remain owned by the API routes and are never delegated to a provider.
"""
from __future__ import annotations

import json
import os
import urllib.request
from dataclasses import dataclass
from typing import Any, Protocol


@dataclass(frozen=True)
class ToolCall:
    id: str | None
    name: str
    arguments: str


@dataclass(frozen=True)
class Completion:
    content: str | None
    reasoning_content: str | None
    tool_calls: tuple[ToolCall, ...]
    finish_reason: str | None


class ModelProvider(Protocol):
    """Shared request interface; tool execution is deliberately out of scope."""

    name: str
    model: str
    api_key: str

    def complete(
        self,
        messages: list[dict[str, Any]],
        *,
        max_tokens: int,
        temperature: float,
        timeout: int,
        response_format: dict[str, Any] | None = None,
        tools: list[dict[str, Any]] | None = None,
        tool_choice: str | dict[str, Any] | None = None,
    ) -> Completion: ...

    def list_models(self, *, timeout: int = 15) -> set[str]: ...


class OpenAICompatibleProvider:
    """Adapter for chat-completions APIs with the OpenAI request/response shape."""

    def __init__(self, *, name: str, base_url: str, api_key: str, model: str):
        self.name = name
        self.base_url = base_url.rstrip("/")
        self.api_key = api_key.strip()
        self.model = model

    def _request(self, path: str, payload: dict[str, Any] | None, timeout: int) -> Any:
        headers = {"Authorization": f"Bearer {self.api_key}"} if self.api_key else {}
        data = None
        if payload is not None:
            data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
            headers["Content-Type"] = "application/json"
        request = urllib.request.Request(
            f"{self.base_url}/{path.lstrip('/')}", data=data, headers=headers,
            method="POST" if data is not None else "GET",
        )
        with urllib.request.urlopen(request, timeout=timeout) as response:
            return json.loads(response.read())

    def complete(
        self,
        messages: list[dict[str, Any]],
        *,
        max_tokens: int,
        temperature: float,
        timeout: int,
        response_format: dict[str, Any] | None = None,
        tools: list[dict[str, Any]] | None = None,
        tool_choice: str | dict[str, Any] | None = None,
    ) -> Completion:
        payload: dict[str, Any] = {
            "model": self.model,
            "messages": messages,
            "stream": False,
            "max_tokens": max_tokens,
            "temperature": temperature,
        }
        if response_format is not None:
            payload["response_format"] = response_format
        if tools is not None:
            payload["tools"] = tools
        if tool_choice is not None:
            payload["tool_choice"] = tool_choice
        result = self._request("chat/completions", payload, timeout)
        choice = result["choices"][0]
        message = choice["message"]
        calls = tuple(
            ToolCall(
                id=call.get("id"),
                name=str((call.get("function") or {}).get("name") or ""),
                arguments=str((call.get("function") or {}).get("arguments") or ""),
            )
            for call in (message.get("tool_calls") or [])
            if isinstance(call, dict)
        )
        content = message.get("content")
        reasoning = message.get("reasoning_content")
        return Completion(
            content=content if isinstance(content, str) else None,
            reasoning_content=reasoning if isinstance(reasoning, str) else None,
            tool_calls=calls,
            finish_reason=choice.get("finish_reason"),
        )

    def list_models(self, *, timeout: int = 15) -> set[str]:
        result = self._request("models", None, timeout)
        return {item.get("id") for item in result.get("data", []) if isinstance(item, dict) and isinstance(item.get("id"), str)}


class DeepSeekProvider(OpenAICompatibleProvider):
    def __init__(self, api_key: str, model: str):
        super().__init__(name="deepseek", base_url="https://api.deepseek.com", api_key=api_key, model=model)


def configured_provider() -> ModelProvider:
    """Return the active backend; settings selection is a later integration step."""
    return DeepSeekProvider(os.environ.get("DEEPSEEK_API_KEY", ""), os.environ.get("DEEPSEEK_MODEL", "deepseek-flash"))
