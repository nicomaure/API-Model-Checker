/**
 * API Model Checker - JavaScript
 * Maneja la interactividad de la aplicación
 */

// Estado de la aplicación
const state = {
    selectedProvider: null,
    selectedProviderName: null,
    models: [],
    isLoading: false,
    history: JSON.parse(localStorage.getItem('apiModelCheckerHistory') || '[]')
};

// Elementos del DOM
const elements = {
    providerCards: document.querySelectorAll('.provider-card'),
    apikeySection: document.getElementById('apikeySection'),
    selectedProviderName: document.getElementById('selectedProviderName'),
    apiKeyInput: document.getElementById('apiKeyInput'),
    toggleVisibility: document.getElementById('toggleVisibility'),
    checkModelsBtn: document.getElementById('checkModelsBtn'),
    resultsSection: document.getElementById('resultsSection'),
    modelsGrid: document.getElementById('modelsGrid'),
    modelCount: document.getElementById('modelCount'),
    providerLink: document.getElementById('providerLink'),
    searchModels: document.getElementById('searchModels'),
    errorMessage: document.getElementById('errorMessage'),
    errorText: document.getElementById('errorText'),
    toast: document.getElementById('toast'),
    toastMessage: document.getElementById('toastMessage'),
    themeToggle: document.getElementById('themeToggle'),
    historySection: document.getElementById('historySection'),
    historyList: document.getElementById('historyList'),
    clearHistory: document.getElementById('clearHistory')
};

// ============================================
// Inicialización
// ============================================

document.addEventListener('DOMContentLoaded', () => {
    initProviderCards();
    initApiKeyInput();
    initSearchFilter();
    initExportButtons();
    initThemeToggle();
    initHistory();
});

// ============================================
// Provider Cards
// ============================================

function initProviderCards() {
    elements.providerCards.forEach(card => {
        card.addEventListener('click', () => selectProvider(card));
    });
}

function selectProvider(card) {
    // Remover selección previa
    elements.providerCards.forEach(c => c.classList.remove('selected'));
    
    // Seleccionar nuevo
    card.classList.add('selected');
    
    // Actualizar estado
    state.selectedProvider = card.dataset.provider;
    state.selectedProviderName = card.dataset.name;
    const providerName = card.dataset.name;
    
    // Mostrar sección de API Key
    elements.apikeySection.classList.remove('hidden');
    elements.selectedProviderName.textContent = providerName;
    
    // Limpiar input y resultados previos
    elements.apiKeyInput.value = '';
    elements.apiKeyInput.focus();
    elements.resultsSection.classList.add('hidden');
    
    // Scroll suave hacia la sección
    elements.apikeySection.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

// ============================================
// API Key Input
// ============================================

function initApiKeyInput() {
    // Toggle visibilidad
    elements.toggleVisibility.addEventListener('click', togglePasswordVisibility);
    
    // Enter para enviar
    elements.apiKeyInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            checkModels();
        }
    });
    
    // Botón de consultar
    elements.checkModelsBtn.addEventListener('click', checkModels);
}

function togglePasswordVisibility() {
    const input = elements.apiKeyInput;
    const eyeIcon = elements.toggleVisibility.querySelector('.eye-icon');
    const eyeOffIcon = elements.toggleVisibility.querySelector('.eye-off-icon');
    
    if (input.type === 'password') {
        input.type = 'text';
        eyeIcon.classList.add('hidden');
        eyeOffIcon.classList.remove('hidden');
    } else {
        input.type = 'password';
        eyeIcon.classList.remove('hidden');
        eyeOffIcon.classList.add('hidden');
    }
}

// ============================================
// Check Models
// ============================================

async function checkModels() {
    const apiKey = elements.apiKeyInput.value.trim();
    
    if (!apiKey) {
        showToast('Por favor ingresa tu API Key', 'error');
        elements.apiKeyInput.focus();
        return;
    }
    
    if (!state.selectedProvider) {
        showToast('Selecciona un proveedor primero', 'error');
        return;
    }
    
    setLoading(true);
    hideError();
    
    try {
        const response = await fetch('/api/check-models', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                provider: state.selectedProvider,
                api_key: apiKey
            })
        });
        
        const data = await response.json();
        
        if (!response.ok) {
            throw new Error(data.error || 'Error al consultar los modelos');
        }
        
        // Guardar modelos en estado
        state.models = data.models;
        
        // Mostrar resultados
        displayResults(data);
        
        // Guardar en historial
        addToHistory(state.selectedProvider, state.selectedProviderName, data.models, data.provider_url);
        
        showToast(`${data.count} modelos encontrados`, 'success');
        
    } catch (error) {
        showError(error.message);
        showToast(error.message, 'error');
    } finally {
        setLoading(false);
    }
}

function setLoading(loading) {
    state.isLoading = loading;
    const btn = elements.checkModelsBtn;
    const btnText = btn.querySelector('.btn-text');
    const btnLoader = btn.querySelector('.btn-loader');
    
    btn.disabled = loading;
    
    if (loading) {
        btnText.classList.add('hidden');
        btnLoader.classList.remove('hidden');
    } else {
        btnText.classList.remove('hidden');
        btnLoader.classList.add('hidden');
    }
}

// ============================================
// Display Results
// ============================================

function displayResults(data) {
    // Mostrar sección
    elements.resultsSection.classList.remove('hidden');
    
    // Actualizar contador
    elements.modelCount.textContent = `${data.count} modelo${data.count !== 1 ? 's' : ''}`;
    
    // Actualizar link del proveedor
    elements.providerLink.href = data.provider_url;
    
    // Limpiar búsqueda
    elements.searchModels.value = '';
    
    // Renderizar modelos
    renderModels(data.models);
    
    // Scroll a resultados
    elements.resultsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function renderModels(models) {
    elements.modelsGrid.innerHTML = '';
    
    if (models.length === 0) {
        elements.modelsGrid.innerHTML = `
            <div class="no-models">
                <p>No se encontraron modelos</p>
            </div>
        `;
        return;
    }
    
    models.forEach((model, index) => {
        const card = createModelCard(model, index);
        elements.modelsGrid.appendChild(card);
    });
}

function createModelCard(model, index) {
    const card = document.createElement('div');
    card.className = 'model-card';
    card.style.animationDelay = `${index * 0.05}s`;
    
    const modelId = model.id || model.name;
    
    // Construir contenido
    let content = `
        <div class="model-header">
            <div class="model-name">${escapeHtml(model.name || model.id)}</div>
            <button class="btn-copy" onclick="copyToClipboard('${escapeHtml(modelId)}')" title="Copiar ID del modelo">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
                    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
                </svg>
            </button>
        </div>`;
    
    // Agregar ID si es diferente del nombre
    if (model.id && model.id !== model.name) {
        content += `<div class="model-meta">${escapeHtml(model.id)}</div>`;
    }
    
    // Agregar descripción si existe
    if (model.description) {
        const shortDesc = model.description.length > 100 
            ? model.description.substring(0, 100) + '...' 
            : model.description;
        content += `<div class="model-meta">${escapeHtml(shortDesc)}</div>`;
    }
    
    // Agregar badges según la info disponible
    if (model.context_length) {
        content += `<span class="model-badge">${formatNumber(model.context_length)} tokens</span>`;
    }
    
    if (model.owned_by) {
        content += `<span class="model-badge">${escapeHtml(model.owned_by)}</span>`;
    }
    
    if (model.type) {
        content += `<span class="model-badge">${escapeHtml(model.type)}</span>`;
    }
    
    card.innerHTML = content;
    return card;
}

// Función para copiar al portapapeles
function copyToClipboard(text) {
    navigator.clipboard.writeText(text).then(() => {
        showToast(`Copiado: ${text}`, 'success');
    }).catch(err => {
        // Fallback para navegadores que no soportan clipboard API
        const textArea = document.createElement('textarea');
        textArea.value = text;
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand('copy');
        document.body.removeChild(textArea);
        showToast(`Copiado: ${text}`, 'success');
    });
}

// ============================================
// Search Filter
// ============================================

function initSearchFilter() {
    elements.searchModels.addEventListener('input', debounce(filterModels, 200));
}

function filterModels() {
    const query = elements.searchModels.value.toLowerCase().trim();
    
    if (!query) {
        renderModels(state.models);
        return;
    }
    
    const filtered = state.models.filter(model => {
        const name = (model.name || '').toLowerCase();
        const id = (model.id || '').toLowerCase();
        const desc = (model.description || '').toLowerCase();
        
        return name.includes(query) || id.includes(query) || desc.includes(query);
    });
    
    renderModels(filtered);
    elements.modelCount.textContent = `${filtered.length} de ${state.models.length} modelos`;
}

// ============================================
// Error Handling
// ============================================

function showError(message) {
    elements.errorMessage.classList.remove('hidden');
    elements.errorText.textContent = message;
    elements.modelsGrid.innerHTML = '';
    elements.resultsSection.classList.remove('hidden');
}

function hideError() {
    elements.errorMessage.classList.add('hidden');
}

// ============================================
// Toast Notifications
// ============================================

function showToast(message, type = 'info') {
    elements.toastMessage.textContent = message;
    elements.toast.className = `toast ${type}`;
    elements.toast.classList.add('show');
    
    setTimeout(() => {
        elements.toast.classList.remove('show');
    }, 3000);
}

// ============================================
// Utility Functions
// ============================================

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function formatNumber(num) {
    if (num >= 1000000) {
        return (num / 1000000).toFixed(1) + 'M';
    }
    if (num >= 1000) {
        return (num / 1000).toFixed(0) + 'K';
    }
    return num.toString();
}

function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

// ============================================
// Export Functions
// ============================================

function initExportButtons() {
    document.getElementById('exportJson').addEventListener('click', exportToJson);
    document.getElementById('exportCsv').addEventListener('click', exportToCsv);
}

function exportToJson() {
    if (state.models.length === 0) {
        showToast('No hay modelos para exportar', 'error');
        return;
    }
    
    const exportData = {
        provider: state.selectedProviderName,
        exported_at: new Date().toISOString(),
        total_models: state.models.length,
        models: state.models
    };
    
    const json = JSON.stringify(exportData, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const filename = `modelos_${state.selectedProvider}_${getDateString()}.json`;
    
    downloadFile(blob, filename);
    showToast(`Exportado: ${filename}`, 'success');
}

function exportToCsv() {
    if (state.models.length === 0) {
        showToast('No hay modelos para exportar', 'error');
        return;
    }
    
    // Obtener todas las columnas posibles
    const allKeys = new Set();
    state.models.forEach(model => {
        Object.keys(model).forEach(key => allKeys.add(key));
    });
    const headers = Array.from(allKeys);
    
    // Crear filas CSV
    const rows = [headers.join(',')];
    
    state.models.forEach(model => {
        const row = headers.map(header => {
            let value = model[header] || '';
            // Escapar valores con comas o comillas
            if (typeof value === 'object') {
                value = JSON.stringify(value);
            }
            value = String(value);
            if (value.includes(',') || value.includes('"') || value.includes('\n')) {
                value = `"${value.replace(/"/g, '""')}"`;
            }
            return value;
        });
        rows.push(row.join(','));
    });
    
    const csv = rows.join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const filename = `modelos_${state.selectedProvider}_${getDateString()}.csv`;
    
    downloadFile(blob, filename);
    showToast(`Exportado: ${filename}`, 'success');
}

function downloadFile(blob, filename) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}

function getDateString() {
    const now = new Date();
    return now.toISOString().split('T')[0];
}

// ============================================
// Theme Toggle
// ============================================

function initThemeToggle() {
    // Cargar tema guardado
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme === 'light') {
        document.body.classList.add('light-theme');
        updateThemeIcon(true);
    }
    
    elements.themeToggle.addEventListener('click', toggleTheme);
}

function toggleTheme() {
    const isLight = document.body.classList.toggle('light-theme');
    localStorage.setItem('theme', isLight ? 'light' : 'dark');
    updateThemeIcon(isLight);
}

function updateThemeIcon(isLight) {
    const sunIcon = elements.themeToggle.querySelector('.sun-icon');
    const moonIcon = elements.themeToggle.querySelector('.moon-icon');
    
    if (isLight) {
        sunIcon.classList.add('hidden');
        moonIcon.classList.remove('hidden');
    } else {
        sunIcon.classList.remove('hidden');
        moonIcon.classList.add('hidden');
    }
}

// ============================================
// History
// ============================================

function initHistory() {
    renderHistory();
    elements.clearHistory.addEventListener('click', clearHistory);
}

function addToHistory(provider, providerName, models, providerUrl) {
    const historyItem = {
        id: Date.now(),
        provider: provider,
        providerName: providerName,
        modelCount: models.length,
        providerUrl: providerUrl,
        timestamp: new Date().toISOString(),
        models: models
    };
    
    // Remover duplicados del mismo proveedor
    state.history = state.history.filter(item => item.provider !== provider);
    
    // Agregar al inicio
    state.history.unshift(historyItem);
    
    // Limitar a 10 elementos
    if (state.history.length > 10) {
        state.history = state.history.slice(0, 10);
    }
    
    // Guardar en localStorage
    localStorage.setItem('apiModelCheckerHistory', JSON.stringify(state.history));
    
    renderHistory();
}

function renderHistory() {
    if (state.history.length === 0) {
        elements.historySection.classList.add('hidden');
        return;
    }
    
    elements.historySection.classList.remove('hidden');
    elements.historyList.innerHTML = '';
    
    state.history.forEach(item => {
        const historyElement = createHistoryItem(item);
        elements.historyList.appendChild(historyElement);
    });
}

function createHistoryItem(item) {
    const div = document.createElement('div');
    div.className = 'history-item';
    div.onclick = () => loadFromHistory(item);
    
    const date = new Date(item.timestamp);
    const timeAgo = getTimeAgo(date);
    
    div.innerHTML = `
        <div class="history-item-info">
            <div class="history-item-icon provider-icon ${item.provider}">
                ${item.providerName[0]}
            </div>
            <div class="history-item-details">
                <span class="history-item-provider">${escapeHtml(item.providerName)}</span>
                <span class="history-item-meta">${timeAgo}</span>
            </div>
        </div>
        <span class="history-item-count">${item.modelCount} modelos</span>
    `;
    
    return div;
}

function loadFromHistory(item) {
    state.selectedProvider = item.provider;
    state.selectedProviderName = item.providerName;
    state.models = item.models;
    
    // Seleccionar visualmente el proveedor
    elements.providerCards.forEach(card => {
        card.classList.remove('selected');
        if (card.dataset.provider === item.provider) {
            card.classList.add('selected');
        }
    });
    
    // Mostrar resultados
    displayResults({
        count: item.modelCount,
        provider_url: item.providerUrl,
        models: item.models
    });
    
    showToast(`Cargado desde historial: ${item.providerName}`, 'success');
}

function clearHistory() {
    state.history = [];
    localStorage.removeItem('apiModelCheckerHistory');
    renderHistory();
    showToast('Historial limpiado', 'success');
}

function getTimeAgo(date) {
    const seconds = Math.floor((new Date() - date) / 1000);
    
    if (seconds < 60) return 'Hace un momento';
    if (seconds < 3600) return `Hace ${Math.floor(seconds / 60)} min`;
    if (seconds < 86400) return `Hace ${Math.floor(seconds / 3600)} horas`;
    if (seconds < 604800) return `Hace ${Math.floor(seconds / 86400)} días`;
    
    return date.toLocaleDateString('es-AR');
}
