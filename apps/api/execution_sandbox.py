"""Optional OS-level command isolation backends for the local Runner.

The WSL backend is deliberately limited to Linux-compatible commands and a
single writable project worktree. It does not inherit the Windows API process
environment or expose the Windows filesystem, network, user home, or GPU unless
the task explicitly selects a GPU route.
"""
from __future__ import annotations

import os
import shutil
import subprocess
import threading
import time
from pathlib import Path, PureWindowsPath
from typing import Any

_CACHE_LOCK = threading.Lock()
_CACHE: tuple[float, dict[str, Any]] | None = None
_CACHE_SECONDS = 30


def _decode_wsl(data: bytes) -> str:
    if data.startswith((b"\xff\xfe", b"\xfe\xff")) or (b"\x00" in data[:32]):
        return data.decode("utf-16", errors="replace").replace("\x00", "")
    return data.decode("utf-8", errors="replace")


def _run_wsl(arguments: list[str], timeout: float = 5) -> subprocess.CompletedProcess[bytes]:
    executable = shutil.which("wsl.exe") or shutil.which("wsl")
    if not executable:
        raise FileNotFoundError("wsl.exe is unavailable")
    return subprocess.run([executable, *arguments], stdin=subprocess.DEVNULL,
                          stdout=subprocess.PIPE, stderr=subprocess.PIPE, shell=False,
                          timeout=timeout, check=False)


def detect_wsl_bubblewrap() -> dict[str, Any]:
    """Report installed WSL tooling; namespace permission is verified per run."""
    global _CACHE
    if os.name != "nt":
        return {"available": False, "status": "unsupported_host", "reason": "WSL isolation is available only when the API runs on Windows."}
    if not (shutil.which("wsl.exe") or shutil.which("wsl")):
        return {"available": False, "status": "missing_wsl", "reason": "未检测到 wsl.exe。"}
    with _CACHE_LOCK:
        if _CACHE and time.monotonic() - _CACHE[0] < _CACHE_SECONDS:
            return dict(_CACHE[1])
        try:
            listing = _run_wsl(["--list", "--quiet"])
            if listing.returncode != 0:
                raise RuntimeError(_decode_wsl(listing.stderr).strip() or "无法列出 WSL 发行版。")
            names = [line.strip().lstrip("* ") for line in _decode_wsl(listing.stdout).splitlines() if line.strip()]
            names = [name for name in names if name.lower() not in {"docker-desktop", "docker-desktop-data"}]
            distro = next((name for name in names if name.lower().startswith("ubuntu")), names[0] if names else "")
            if not distro:
                result = {"available": False, "status": "missing_distro", "reason": "未检测到可用的 WSL Linux 发行版。"}
            else:
                probe = _run_wsl(["--distribution", distro, "--exec", "/usr/bin/bwrap", "--version"])
                if probe.returncode != 0:
                    detail = _decode_wsl(probe.stderr).strip() or "未安装 bubblewrap。"
                    result = {"available": False, "status": "missing_bubblewrap", "distro": distro,
                              "reason": f"WSL 发行版 {distro} 尚不能运行 /usr/bin/bwrap：{detail[:300]}"}
                else:
                    version = _decode_wsl(probe.stdout).strip().splitlines()[0][:80]
                    device = _run_wsl(["--distribution", distro, "--exec", "test", "-e", "/dev/dxg"])
                    result = {"available": True, "status": "installed_unverified", "distro": distro,
                              "bubblewrap_version": version,
                              "gpu_device_available": device.returncode == 0,
                              "reason": "WSL 与 bubblewrap 已安装；user/mount/network namespace 权限将在实际运行时检查，失败时不会回退到宿主执行。"}
        except (OSError, subprocess.TimeoutExpired, RuntimeError) as exc:
            result = {"available": False, "status": "probe_failed", "reason": str(exc)[:300]}
        _CACHE = (time.monotonic(), result)
        return dict(result)


def isolation_backends() -> list[dict[str, Any]]:
    wsl = detect_wsl_bubblewrap()
    return [
        {"id": "process_copy", "label": "项目副本（当前用户权限）", "available": True,
         "isolation_level": "application_copy", "reason": "仅隔离项目工作副本；进程仍拥有当前操作系统账户权限。"},
        {"id": "wsl_bubblewrap", "label": "WSL2 bubblewrap 沙箱", "available": bool(wsl.get("available")),
         "isolation_level": "os_namespace", **{key: value for key, value in wsl.items() if key != "available"}},
    ]


def _wsl_path(path: Path, distro: str) -> str:
    result = _run_wsl(["--distribution", distro, "--exec", "wslpath", "-a", str(path)])
    if result.returncode != 0:
        detail = _decode_wsl(result.stderr).strip()
        raise ValueError("sandbox_path_unavailable" + (f": {detail[:240]}" if detail else ""))
    translated = _decode_wsl(result.stdout).strip()
    if not translated.startswith("/") or "\n" in translated or "\r" in translated:
        raise ValueError("sandbox_path_translation_failed")
    return translated


def _command_path_argument(value: str, project_root: Path) -> str:
    windows_path = PureWindowsPath(value)
    if not windows_path.is_absolute():
        return value
    try:
        candidate = Path(value).resolve(strict=False)
        relative = candidate.relative_to(project_root.resolve())
    except (OSError, ValueError):
        raise ValueError("sandbox_path_outside_project: absolute Windows paths outside the isolated project are not allowed")
    return "/workspace/" + relative.as_posix()


def build_wsl_bubblewrap_command(command: list[str], cwd: Path,
                                execution_target: str = "cpu") -> tuple[list[str], str]:
    """Prepare a strict WSL+bwrap command; never run a project command on the host."""
    capability = detect_wsl_bubblewrap()
    if not capability.get("available"):
        raise ValueError("sandbox_unavailable: " + str(capability.get("reason", "WSL bubblewrap is unavailable")))
    distro = str(capability["distro"])
    root = cwd.resolve(strict=True)
    if not root.is_dir():
        raise ValueError("sandbox_project_worktree_unavailable")
    wsl_root = _wsl_path(root, distro)
    if not command or any(not isinstance(arg, str) or "\x00" in arg for arg in command):
        raise ValueError("sandbox_invalid_command")

    executable_name = PureWindowsPath(command[0]).name.lower()
    if executable_name in {"python", "python.exe", "py", "py.exe", "python3", "python3.exe"}:
        guest_command = ["python3", *command[1:]]
    elif executable_name.endswith(".exe") or PureWindowsPath(command[0]).is_absolute():
        raise ValueError("sandbox_windows_executable_unsupported: configure a Linux executable in the WSL environment")
    elif "/" in command[0] or "\\" in command[0]:
        relative_executable = Path(command[0]).as_posix().lstrip("./")
        guest_command = ["/workspace/" + relative_executable, *command[1:]]
    else:
        guest_command = [command[0], *command[1:]]

    for index, argument in enumerate(guest_command[1:], start=1):
        guest_command[index] = _command_path_argument(argument, root)

    bwrap = [
        "/usr/bin/bwrap", "--unshare-all", "--new-session", "--die-with-parent",
        "--disable-userns", "--cap-drop", "ALL", "--clearenv",
        "--setenv", "PATH", "/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin",
        "--setenv", "HOME", "/tmp/perfpilot-home", "--setenv", "TMPDIR", "/tmp",
        "--setenv", "TZ", "UTC", "--setenv", "PYTHONDONTWRITEBYTECODE", "1",
        "--setenv", "PYTHONUNBUFFERED", "1",
        "--dir", "/usr", "--ro-bind", "/usr", "/usr",
        "--symlink", "usr/bin", "/bin", "--symlink", "usr/sbin", "/sbin",
        "--symlink", "usr/lib", "/lib", "--symlink", "usr/lib64", "/lib64",
        "--dir", "/etc",
    ]
    for system_file in ("passwd", "group", "nsswitch.conf", "ld.so.cache", "os-release"):
        bwrap.extend(["--ro-bind-try", f"/etc/{system_file}", f"/etc/{system_file}"])
    bwrap.extend(["--dir", "/etc/ssl", "--ro-bind-try", "/etc/ssl/certs", "/etc/ssl/certs"])
    for private_or_ephemeral in ("/home", "/root", "/run", "/var", "/opt", "/srv", "/media", "/mnt"):
        bwrap.extend(["--tmpfs", private_or_ephemeral])
    bwrap.extend(["--tmpfs", "/tmp", "--dir", "/tmp/perfpilot-home", "--proc", "/proc", "--dev", "/dev",
                  "--dir", "/workspace", "--bind", wsl_root, "/workspace", "--chdir", "/workspace"])
    if execution_target == "gpu":
        if not capability.get("gpu_device_available"):
            raise ValueError("sandbox_gpu_device_unavailable: WSL /dev/dxg was not detected")
        bwrap.extend(["--dev-bind", "/dev/dxg", "/dev/dxg",
                      "--ro-bind-try", "/usr/lib/wsl/lib", "/usr/lib/wsl/lib"])
    wsl = shutil.which("wsl.exe") or shutil.which("wsl")
    if not wsl:
        raise ValueError("sandbox_unavailable: wsl.exe was not found")
    return [wsl, "--distribution", distro, "--exec", *bwrap, "--", *guest_command], distro
