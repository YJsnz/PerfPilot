"""Common chat-completion contract for cloud and local model backends.

The provider transports model requests only. Authorization to disclose project
context and the approval gates for tools, builds, runs, and Patch application
remain owned by the API routes and are never delegated to a provider.
"""
from __future__ import annotations

import json
import ipaddress
import os
import urllib.error
from urllib.parse import urlparse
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
    configured: bool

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
        thinking: bool | None = None,
    ) -> Completion: ...

    def list_models(self, *, timeout: int = 15) -> set[str]: ...


class OpenAICompatibleProvider:
    """Adapter for chat-completions APIs with the OpenAI request/response shape."""

    def __init__(self, *, name: str, base_url: str, api_key: str, model: str):
        self.name = name
        self.base_url = base_url.rstrip("/")
        self.api_key = api_key.strip()
        self.model = model
        self.configured = bool(self.base_url and self.model and (self.api_key or name == "local_openai_compatible"))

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
        thinking: bool | None = None,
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
        if self.name == "deepseek" and thinking is not None:
            payload["thinking"] = {"type": "enabled" if thinking else "disabled"}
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


def probe_agent_capabilities(provider: ModelProvider, *, timeout: int = 20) -> dict[str, dict[str, str]]:
    """Check structured JSON and function-call response contracts without executing tools or sending project data."""
    def request_status(call: Any, validate: Any) -> dict[str, str]:
        try:
            completion = call()
        except urllib.error.HTTPError as exc:
            status = "unsupported" if exc.code in (400, 404, 405, 415, 422) else "unavailable"
            return {"status": status, "detail": f"模型接口拒绝了该能力请求（HTTP {exc.code}）。" if status == "unsupported" else f"模型接口暂不可用（HTTP {exc.code}）。"}
        except (urllib.error.URLError, TimeoutError, OSError):
            return {"status": "unavailable", "detail": "请求失败或超时；无法判断模型是否支持该能力。"}
        except Exception:
            return {"status": "unavailable", "detail": "请求或响应解析失败；无法判断模型是否支持该能力。"}
        try:
            return validate(completion)
        except Exception:
            return {"status": "invalid", "detail": "模型有响应，但输出未满足 PerfPilot 的响应契约。"}

    def validate_json(completion: Completion) -> dict[str, str]:
        parsed = json.loads(completion.content or "")
        if isinstance(parsed, dict) and parsed.get("ready") is True:
            return {"status": "supported", "detail": "JSON mode 返回了可解析的结构化对象。"}
        return {"status": "invalid", "detail": "JSON mode 有响应，但内容未满足最小 JSON 契约。"}

    json_mode = request_status(
        lambda: provider.complete(
            [{"role": "system", "content": "Return only the requested JSON object."},
             {"role": "user", "content": 'Return exactly {"ready":true}.'}],
            response_format={"type": "json_object"}, max_tokens=48, temperature=0, timeout=timeout,
        ),
        validate_json,
    )

    function_name = "perfpilot_capability_probe"
    tool = {"type": "function", "function": {
        "name": function_name,
        "description": "Compatibility probe only. This function is never executed.",
        "parameters": {"type": "object", "properties": {"ready": {"type": "boolean"}},
                       "required": ["ready"], "additionalProperties": False},
    }}

    def validate_tool_call(completion: Completion) -> dict[str, str]:
        for call in completion.tool_calls:
            if call.name != function_name:
                continue
            arguments = json.loads(call.arguments)
            if isinstance(arguments, dict) and arguments.get("ready") is True:
                return {"status": "supported", "detail": "模型返回了符合 Schema 的函数调用；调用未执行。"}
        return {"status": "invalid", "detail": "模型有响应，但没有返回符合预期的函数调用。"}

    function_calling = request_status(
        lambda: provider.complete(
            [{"role": "system", "content": "Call the requested function with ready=true. Do not answer in prose."},
             {"role": "user", "content": "Run the compatibility probe."}],
            tools=[tool], tool_choice="required", max_tokens=64, temperature=0, timeout=timeout,
        ),
        validate_tool_call,
    )
    return {"json_mode": json_mode, "function_calling": function_calling}


def configured_provider() -> ModelProvider:
    """Construct the active provider from local API configuration."""
    provider = os.environ.get("PERFPILOT_MODEL_PROVIDER", "deepseek").strip().lower()
    if provider == "deepseek":
        return DeepSeekProvider(os.environ.get("DEEPSEEK_API_KEY", ""), os.environ.get("DEEPSEEK_MODEL", "deepseek-flash"))
    if provider == "local_openai_compatible":
        base_url = os.environ.get("PERFPILOT_MODEL_BASE_URL", "").strip()
        model = os.environ.get("PERFPILOT_MODEL_NAME", "").strip()
        parsed = urlparse(base_url)
        try:
            host_is_loopback = parsed.hostname == "localhost" or bool(parsed.hostname and ipaddress.ip_address(parsed.hostname).is_loopback)
        except ValueError:
            host_is_loopback = False
        if (parsed.scheme != "http" or not host_is_loopback or parsed.username or parsed.password
                or parsed.query or parsed.fragment or not (parsed.path == "/v1" or parsed.path.startswith("/v1/"))):
            raise ValueError("本地模型地址必须是 localhost/回环 IP 上不含凭证的 HTTP /v1 地址。")
        return OpenAICompatibleProvider(name=provider, base_url=base_url,
                                        api_key=os.environ.get("PERFPILOT_MODEL_API_KEY", ""), model=model)
    raise ValueError(f"Unsupported model provider: {provider}")
