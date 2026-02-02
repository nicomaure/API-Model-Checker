"""
API Model Checker - Descubre los modelos disponibles en tus APIs de IA
Desarrollado por NicoMaure
"""

from flask import Flask, render_template, request, jsonify, session
import urllib.request
import urllib.error
import json
import os
from functools import wraps

app = Flask(__name__)
app.secret_key = os.urandom(24)

# Almacenamiento temporal de API keys (en memoria, por sesión)
# En producción, considera usar una base de datos encriptada


def make_request(
    url: str, headers: dict = None, method: str = "GET", data: bytes = None
) -> dict:
    """Realiza una petición HTTP y devuelve el JSON."""
    req = urllib.request.Request(url, data=data, method=method)

    # Headers por defecto
    req.add_header("User-Agent", "APIModelChecker/1.0")
    req.add_header("Accept", "application/json")

    if headers:
        for key, value in headers.items():
            req.add_header(key, value)

    with urllib.request.urlopen(req, timeout=15) as response:
        return json.loads(response.read().decode())


# ============== PROVEEDORES DE IA ==============


def get_anthropic_models(api_key: str) -> list[dict]:
    """Obtiene modelos de Anthropic (Claude)."""
    url = "https://api.anthropic.com/v1/models"
    headers = {"x-api-key": api_key, "anthropic-version": "2023-06-01"}
    data = make_request(url, headers)

    models = []
    for model in data.get("data", []):
        models.append(
            {
                "id": model.get("id", ""),
                "name": model.get("display_name", model.get("id", "")),
                "created": model.get("created_at", ""),
            }
        )
    return models


def get_openai_models(api_key: str) -> list[dict]:
    """Obtiene modelos de OpenAI."""
    url = "https://api.openai.com/v1/models"
    headers = {"Authorization": f"Bearer {api_key}"}
    data = make_request(url, headers)

    models = []
    for model in data.get("data", []):
        model_id = model.get("id", "")
        # Filtrar solo modelos GPT relevantes
        if any(
            x in model_id.lower()
            for x in ["gpt", "o1", "o3", "dall-e", "whisper", "tts", "embedding"]
        ):
            models.append(
                {
                    "id": model_id,
                    "name": model_id,
                    "created": model.get("created", ""),
                }
            )
    return sorted(models, key=lambda x: x["name"])


def get_gemini_models(api_key: str) -> list[dict]:
    """Obtiene modelos de Google Gemini."""
    url = f"https://generativelanguage.googleapis.com/v1beta/models?key={api_key}"
    data = make_request(url)

    models = []
    for model in data.get("models", []):
        name = model.get("name", "").replace("models/", "")
        methods = model.get("supportedGenerationMethods", [])

        if "generateContent" in methods:
            models.append(
                {
                    "id": name,
                    "name": model.get("displayName", name),
                    "description": model.get("description", ""),
                }
            )
    return models


def get_mistral_models(api_key: str) -> list[dict]:
    """Obtiene modelos de Mistral AI."""
    url = "https://api.mistral.ai/v1/models"
    headers = {"Authorization": f"Bearer {api_key}"}
    data = make_request(url, headers)

    models = []
    for model in data.get("data", []):
        models.append(
            {
                "id": model.get("id", ""),
                "name": model.get("id", ""),
                "created": model.get("created", ""),
            }
        )
    return sorted(models, key=lambda x: x["name"])


def get_groq_models(api_key: str) -> list[dict]:
    """Obtiene modelos de Groq."""
    url = "https://api.groq.com/openai/v1/models"
    headers = {"Authorization": f"Bearer {api_key}"}
    data = make_request(url, headers)

    models = []
    for model in data.get("data", []):
        models.append(
            {
                "id": model.get("id", ""),
                "name": model.get("id", ""),
                "owned_by": model.get("owned_by", ""),
            }
        )
    return sorted(models, key=lambda x: x["name"])


def get_openrouter_models(api_key: str) -> list[dict]:
    """Obtiene modelos de OpenRouter."""
    url = "https://openrouter.ai/api/v1/models"
    headers = {"Authorization": f"Bearer {api_key}"}
    data = make_request(url, headers)

    models = []
    for model in data.get("data", []):
        models.append(
            {
                "id": model.get("id", ""),
                "name": model.get("name", model.get("id", "")),
                "context_length": model.get("context_length", ""),
                "pricing": model.get("pricing", {}),
            }
        )
    return models[:50]  # Limitar a 50 modelos más relevantes


def get_cohere_models(api_key: str) -> list[dict]:
    """Obtiene modelos de Cohere."""
    url = "https://api.cohere.com/v1/models"
    headers = {"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"}
    data = make_request(url, headers)

    models = []
    for model in data.get("models", []):
        models.append(
            {
                "id": model.get("name", ""),
                "name": model.get("name", ""),
                "endpoints": model.get("endpoints", []),
            }
        )
    return models


def get_together_models(api_key: str) -> list[dict]:
    """Obtiene modelos de Together AI."""
    url = "https://api.together.xyz/v1/models"
    headers = {"Authorization": f"Bearer {api_key}"}
    data = make_request(url, headers)

    models = []
    for model in data if isinstance(data, list) else data.get("data", []):
        model_id = model.get("id", "")
        if any(
            x in model_id.lower()
            for x in ["llama", "mistral", "qwen", "gemma", "deepseek"]
        ):
            models.append(
                {
                    "id": model_id,
                    "name": model.get("display_name", model_id),
                    "type": model.get("type", ""),
                }
            )
    return sorted(models, key=lambda x: x["name"])[:50]


def get_perplexity_models(api_key: str) -> list[dict]:
    """Verifica la API key de Perplexity y devuelve modelos disponibles."""
    # Perplexity no tiene endpoint público para listar modelos
    # Verificamos la key con una petición mínima
    url = "https://api.perplexity.ai/chat/completions"
    headers = {"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"}

    test_payload = json.dumps(
        {
            "model": "sonar",
            "messages": [{"role": "user", "content": "hi"}],
            "max_tokens": 1,
        }
    ).encode()

    req = urllib.request.Request(url, data=test_payload, method="POST")
    for key, value in headers.items():
        req.add_header(key, value)

    try:
        with urllib.request.urlopen(req, timeout=15) as response:
            pass
    except urllib.error.HTTPError as e:
        if e.code == 401:
            raise
        pass

    # Lista de modelos disponibles en Perplexity
    models = [
        {
            "id": "sonar-deep-research",
            "name": "Sonar Deep Research",
            "description": "Investigación profunda con múltiples fuentes",
        },
        {
            "id": "sonar-reasoning-pro",
            "name": "Sonar Reasoning Pro",
            "description": "Razonamiento avanzado con búsqueda",
        },
        {
            "id": "sonar-reasoning",
            "name": "Sonar Reasoning",
            "description": "Razonamiento con búsqueda en tiempo real",
        },
        {
            "id": "sonar-pro",
            "name": "Sonar Pro",
            "description": "Búsqueda avanzada, respuestas detalladas",
        },
        {"id": "sonar", "name": "Sonar", "description": "Búsqueda rápida y eficiente"},
        {
            "id": "r1-1776",
            "name": "R1-1776",
            "description": "Modelo de razonamiento offline",
        },
    ]
    return models


def get_deepseek_models(api_key: str) -> list[dict]:
    """Obtiene modelos de DeepSeek."""
    url = "https://api.deepseek.com/models"
    headers = {"Authorization": f"Bearer {api_key}"}
    data = make_request(url, headers)

    models = []
    for model in data.get("data", []):
        models.append(
            {
                "id": model.get("id", ""),
                "name": model.get("id", ""),
                "owned_by": model.get("owned_by", "deepseek"),
            }
        )
    return sorted(models, key=lambda x: x["name"])


def get_xai_models(api_key: str) -> list[dict]:
    """Obtiene modelos de xAI (Grok)."""
    url = "https://api.x.ai/v1/models"
    headers = {"Authorization": f"Bearer {api_key}"}
    data = make_request(url, headers)

    models = []
    for model in data.get("data", []):
        models.append(
            {
                "id": model.get("id", ""),
                "name": model.get("id", ""),
                "owned_by": model.get("owned_by", "xai"),
            }
        )
    return sorted(models, key=lambda x: x["name"])


def get_qwen_models(api_key: str) -> list[dict]:
    """Obtiene modelos de Qwen (Alibaba DashScope)."""
    # DashScope usa un formato diferente
    url = "https://dashscope.aliyuncs.com/compatible-mode/v1/models"
    headers = {"Authorization": f"Bearer {api_key}"}
    data = make_request(url, headers)

    models = []
    for model in data.get("data", []):
        model_id = model.get("id", "")
        models.append(
            {
                "id": model_id,
                "name": model_id,
                "owned_by": model.get("owned_by", "alibaba"),
            }
        )
    return sorted(models, key=lambda x: x["name"])


# Mapa de proveedores
PROVIDERS = {
    "anthropic": {
        "name": "Anthropic (Claude)",
        "function": get_anthropic_models,
        "url": "https://console.anthropic.com/",
        "docs": "https://docs.anthropic.com/",
        "icon": "anthropic",
    },
    "openai": {
        "name": "OpenAI",
        "function": get_openai_models,
        "url": "https://platform.openai.com/",
        "docs": "https://platform.openai.com/docs/",
        "icon": "openai",
    },
    "gemini": {
        "name": "Google Gemini",
        "function": get_gemini_models,
        "url": "https://aistudio.google.com/",
        "docs": "https://ai.google.dev/docs",
        "icon": "gemini",
    },
    "mistral": {
        "name": "Mistral AI",
        "function": get_mistral_models,
        "url": "https://console.mistral.ai/",
        "docs": "https://docs.mistral.ai/",
        "icon": "mistral",
    },
    "groq": {
        "name": "Groq",
        "function": get_groq_models,
        "url": "https://console.groq.com/",
        "docs": "https://console.groq.com/docs/",
        "icon": "groq",
    },
    "openrouter": {
        "name": "OpenRouter",
        "function": get_openrouter_models,
        "url": "https://openrouter.ai/",
        "docs": "https://openrouter.ai/docs",
        "icon": "openrouter",
    },
    "cohere": {
        "name": "Cohere",
        "function": get_cohere_models,
        "url": "https://dashboard.cohere.com/",
        "docs": "https://docs.cohere.com/",
        "icon": "cohere",
    },
    "together": {
        "name": "Together AI",
        "function": get_together_models,
        "url": "https://api.together.xyz/",
        "docs": "https://docs.together.ai/",
        "icon": "together",
    },
    "perplexity": {
        "name": "Perplexity",
        "function": get_perplexity_models,
        "url": "https://www.perplexity.ai/settings/api",
        "docs": "https://docs.perplexity.ai/",
        "icon": "perplexity",
    },
    "deepseek": {
        "name": "DeepSeek",
        "function": get_deepseek_models,
        "url": "https://platform.deepseek.com/",
        "docs": "https://api-docs.deepseek.com/",
        "icon": "deepseek",
    },
    "xai": {
        "name": "xAI (Grok)",
        "function": get_xai_models,
        "url": "https://console.x.ai/",
        "docs": "https://docs.x.ai/",
        "icon": "xai",
    },
    "qwen": {
        "name": "Qwen (Alibaba)",
        "function": get_qwen_models,
        "url": "https://dashscope.console.aliyun.com/",
        "docs": "https://help.aliyun.com/zh/dashscope/",
        "icon": "qwen",
    },
}


# ============== RUTAS ==============


@app.route("/")
def index():
    """Página principal."""
    return render_template("index.html", providers=PROVIDERS)


@app.route("/api/check-models", methods=["POST"])
def check_models():
    """Endpoint para verificar modelos de un proveedor."""
    data = request.get_json()
    provider_id = data.get("provider")
    api_key = data.get("api_key", "").strip()

    if not provider_id or provider_id not in PROVIDERS:
        return jsonify({"error": "Proveedor no válido"}), 400

    if not api_key:
        return jsonify({"error": "API Key requerida"}), 400

    provider = PROVIDERS[provider_id]

    try:
        models = provider["function"](api_key)

        # Guardar la key en sesión (opcional, para futuras consultas)
        if "api_keys" not in session:
            session["api_keys"] = {}
        session["api_keys"][provider_id] = (
            api_key[:8] + "..." + api_key[-4:]
        )  # Guardar versión ofuscada
        session.modified = True

        return jsonify(
            {
                "success": True,
                "provider": provider["name"],
                "provider_url": provider["url"],
                "docs_url": provider["docs"],
                "models": models,
                "count": len(models),
            }
        )

    except urllib.error.HTTPError as e:
        error_msg = f"Error HTTP {e.code}"
        if e.code == 401:
            error_msg = "API Key inválida o sin permisos"
        elif e.code == 403:
            error_msg = "Acceso denegado - verifica tu API Key"
        elif e.code == 429:
            error_msg = "Demasiadas peticiones - intenta más tarde"
        return jsonify({"error": error_msg}), e.code

    except urllib.error.URLError as e:
        return jsonify({"error": f"Error de conexión: {e.reason}"}), 500

    except Exception as e:
        return jsonify({"error": f"Error inesperado: {str(e)}"}), 500


@app.route("/api/providers")
def get_providers():
    """Devuelve la lista de proveedores disponibles."""
    providers_list = []
    for key, value in PROVIDERS.items():
        providers_list.append(
            {
                "id": key,
                "name": value["name"],
                "url": value["url"],
                "docs": value["docs"],
                "icon": value["icon"],
            }
        )
    return jsonify(providers_list)


if __name__ == "__main__":
    app.run(debug=True, port=5000)
