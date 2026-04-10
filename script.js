// ============================================
// NEEMIAS-IA - VERSÃO FINAL CORRIGIDA
// Armazenamento Garantido + Apagar Funcional
// ============================================

const GEMINI_API_KEY = 'AIzaSyA5e7mk2NDALnV8kkv4LoPyeItnv0KQC3k';

const CONFIG = {
    apiUrl: `https://generativelanguage.googleapis.com/v1beta/models`,
    model: 'gemini-1.5-pro',
    temperature: 0.7,
    maxTokens: 2048,
    streamResponse: true
};

const PERSONALITIES = {
    professional: 'Você é um assistente profissional, formal e objetivo. Responda de forma clara e estruturada.',
    friendly: 'Você é um assistente amigável e caloroso. Use linguagem acolhedora e empática.',
    creative: 'Você é um assistente criativo e inspirador. Pense fora da caixa e ofereça ideias inovadoras.',
    technical: 'Você é um assistente técnico especializado. Forneça detalhes precisos e use terminologia adequada.',
    spiritual: 'Você é um assistente com perspectiva espiritual. Ofereça reflexões profundas e significativas.',
    funny: 'Você é um assistente bem-humorado. Use piadas leves e mantenha um tom divertido.'
};

let appState = {
    currentChatId: null,
    chats: [],
    messages: [],
    isGenerating: false,
    abortController: null,
    currentImage: null,
    mediaRecorder: null,
    recordingSeconds: 0,
    recordingInterval: null,
    theme: 'dark',
    bulkMode: false,
    selectedChats: new Set()
};

let userProfile = {
    name: 'Usuário',
    email: '',
    avatarColor: '#7c3aed',
    initials: 'U'
};

// ========== INICIALIZAÇÃO ==========
document.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => {
        document.getElementById('loadingScreen').classList.add('hidden');
    }, 1000);
    
    loadChats();
    loadProfile();
    loadSettings();
    initEventListeners();
    applyTheme();
});

function initEventListeners() {
    document.getElementById('menuToggle').addEventListener('click', () => toggleSidebar(true));
    document.getElementById('sidebarClose').addEventListener('click', () => toggleSidebar(false));
    document.getElementById('sidebarOverlay').addEventListener('click', () => toggleSidebar(false));
    
    document.getElementById('newChatBtn').addEventListener('click', newChat);
    document.getElementById('sendBtn').addEventListener('click', sendMessage);
    document.getElementById('messageInput').addEventListener('input', onInputChange);
    document.getElementById('messageInput').addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    });
    
    document.getElementById('uploadImageBtn').addEventListener('click', () => {
        document.getElementById('imageInput').click();
    });
    document.getElementById('imageInput').addEventListener('change', handleImageUpload);
    document.getElementById('removePreview').addEventListener('click', clearImage);
    
    document.getElementById('voiceInputBtn').addEventListener('click', startVoiceInput);
    
    document.getElementById('themeToggle').addEventListener('click', toggleTheme);
    document.getElementById('fullscreenBtn').addEventListener('click', toggleFullscreen);
    document.getElementById('settingsBtn').addEventListener('click', () => {
        document.getElementById('settingsModal').classList.add('active');
    });
    document.getElementById('closeSettingsModal').addEventListener('click', () => {
        document.getElementById('settingsModal').classList.remove('active');
    });
    
    document.getElementById('temperatureSlider').addEventListener('input', (e) => {
        document.getElementById('temperatureValue').textContent = e.target.value;
    });
    document.getElementById('saveSettingsBtn').addEventListener('click', saveSettings);
    document.getElementById('resetSettingsBtn').addEventListener('click', resetSettings);
    
    document.getElementById('searchChats').addEventListener('input', filterChats);
    
    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.addEventListener('click', () => filterChatsByType(btn.dataset.filter));
    });
    
    document.getElementById('exportBtn').addEventListener('click', exportChat);
    document.getElementById('stopGenerationBtn').addEventListener('click', stopGeneration);
    
    document.querySelectorAll('.chip').forEach(chip => {
        chip.addEventListener('click', () => {
            document.getElementById('messageInput').value = chip.dataset.prompt;
            updateCharCount();
            document.getElementById('sendBtn').disabled = false;
        });
    });
    
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            document.getElementById('settingsModal').classList.remove('active');
            document.getElementById('profileModal').classList.remove('active');
        }
    });
}

// ========== PERFIL ==========
function loadProfile() {
    const saved = localStorage.getItem('neemias_profile');
    if (saved) {
        userProfile = JSON.parse(saved);
    }
    updateProfileUI();
}

function saveProfile() {
    const nameInput = document.getElementById('profileNameInput');
    const emailInput = document.getElementById('profileEmailInput');
    const saveCheck = document.getElementById('saveProfileCheck');
    
    if (nameInput.value.trim()) {
        userProfile.name = nameInput.value.trim();
    }
    userProfile.email = emailInput.value.trim();
    
    const nameParts = userProfile.name.split(' ');
    if (nameParts.length >= 2) {
        userProfile.initials = (nameParts[0][0] + nameParts[nameParts.length - 1][0]).toUpperCase();
    } else {
        userProfile.initials = userProfile.name.substring(0, 2).toUpperCase();
    }
    
    if (saveCheck.checked) {
        localStorage.setItem('neemias_profile', JSON.stringify(userProfile));
    }
    
    updateProfileUI();
    toggleProfileModal();
}

function updateProfileUI() {
    document.getElementById('userName').textContent = userProfile.name;
    document.getElementById('userEmail').textContent = userProfile.email || 'Clique para editar';
    document.getElementById('avatarInitials').textContent = userProfile.initials;
    document.getElementById('profileInitials').textContent = userProfile.initials;
    document.getElementById('userAvatar').style.background = userProfile.avatarColor;
    document.getElementById('profileAvatar').style.background = userProfile.avatarColor;
    
    document.getElementById('profileNameInput').value = userProfile.name !== 'Usuário' ? userProfile.name : '';
    document.getElementById('profileEmailInput').value = userProfile.email;
}

function toggleProfileModal() {
    const modal = document.getElementById('profileModal');
    modal.classList.toggle('active');
    if (modal.classList.contains('active')) {
        document.getElementById('profileNameInput').value = userProfile.name !== 'Usuário' ? userProfile.name : '';
        document.getElementById('profileEmailInput').value = userProfile.email;
    }
}

function randomizeAvatarColor() {
    const colors = ['#7c3aed', '#10b981', '#ef4444', '#f59e0b', '#3b82f6', '#ec4899', '#8b5cf6', '#06b6d4'];
    const randomColor = colors[Math.floor(Math.random() * colors.length)];
    userProfile.avatarColor = randomColor;
    document.getElementById('profileAvatar').style.background = randomColor;
}

// ========== CHAT ==========
function newChat() {
    appState.currentChatId = 'chat_' + Date.now();
    appState.messages = [];
    
    document.getElementById('messagesArea').innerHTML = `
        <div class="welcome-screen">
            <div class="welcome-icon"><i class="fas fa-crown"></i></div>
            <h2>NEEMIAS-IA Profissional</h2>
            <p class="welcome-subtitle">Assistente com visão, voz e múltiplas personalidades</p>
            <div class="feature-grid">
                <div class="feature-card" onclick="document.getElementById('imageInput').click()"><i class="fas fa-image"></i><span>Análise de Imagem</span></div>
                <div class="feature-card" onclick="startVoiceInput()"><i class="fas fa-microphone"></i><span>Entrada por Voz</span></div>
                <div class="feature-card"><i class="fas fa-globe"></i><span>Multi-idioma</span></div>
                <div class="feature-card"><i class="fas fa-smile"></i><span>6 Personalidades</span></div>
            </div>
            <div class="suggestion-chips">
                <button class="chip" data-prompt="Explique o que é inteligência artificial de forma profissional"><i class="fas fa-robot"></i> O que é IA?</button>
                <button class="chip" data-prompt="Como funciona um modelo de linguagem moderno?"><i class="fas fa-brain"></i> Como funciona LLM?</button>
                <button class="chip" data-prompt="Quais são as principais tendências tecnológicas para 2026?"><i class="fas fa-chart-line"></i> Tendências 2026</button>
                <button class="chip" data-prompt="Escreva um artigo profissional sobre o futuro da IA"><i class="fas fa-pen-fancy"></i> Artigo IA</button>
            </div>
        </div>
    `;
    
    document.querySelectorAll('.chip').forEach(chip => {
        chip.addEventListener('click', () => {
            document.getElementById('messageInput').value = chip.dataset.prompt;
            updateCharCount();
            document.getElementById('sendBtn').disabled = false;
        });
    });
    
    document.getElementById('pinChatBtn').style.display = 'none';
    toggleSidebar(false);
}

function onInputChange() {
    const input = document.getElementById('messageInput');
    document.getElementById('sendBtn').disabled = input.value.trim().length === 0;
    updateCharCount();
    showSuggestions(input.value);
}

function updateCharCount() {
    const input = document.getElementById('messageInput');
    document.getElementById('charCount').textContent = `${input.value.length}/8000`;
}

async function sendMessage() {
    const input = document.getElementById('messageInput');
    const message = input.value.trim();
    const hasImage = appState.currentImage !== null;
    
    if (!message && !hasImage) return;
    if (appState.isGenerating) return;
    
    input.dataset.lastMessage = message || 'Analise esta imagem em detalhes';
    const displayMessage = message || (hasImage ? '📷 Analise esta imagem' : '');
    
    addMessage('user', displayMessage, hasImage ? appState.currentImage : null);
    
    input.value = '';
    updateCharCount();
    document.getElementById('sendBtn').disabled = true;
    document.getElementById('suggestionsDropdown').style.display = 'none';
    
    appState.isGenerating = true;
    document.getElementById('sendBtn').style.display = 'none';
    document.getElementById('stopGenerationBtn').style.display = 'flex';
    
    addTypingIndicator();
    
    // SALVA RASCUNHO IMEDIATAMENTE
    saveCurrentChat(displayMessage, hasImage);
    
    try {
        const response = await callGeminiAPI(message, hasImage);
        
        if (CONFIG.streamResponse) {
            await handleStreamResponse(response);
        } else {
            const data = await response.json();
            if (data.error) throw new Error(data.error.message);
            const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
            if (text) {
                removeTypingIndicator();
                addMessage('ai', text);
                appState.messages.push({ role: 'assistant', content: text });
            } else {
                throw new Error('Resposta vazia');
            }
        }
        
    } catch (error) {
        console.error('Erro:', error);
        removeTypingIndicator();
        await fallbackNonStream();
    } finally {
        appState.isGenerating = false;
        document.getElementById('sendBtn').style.display = 'flex';
        document.getElementById('stopGenerationBtn').style.display = 'none';
        clearImage();
        
        // ATUALIZA COM A RESPOSTA FINAL
        saveCurrentChat(displayMessage, hasImage);
    }
}

async function callGeminiAPI(message, hasImage) {
    const model = document.getElementById('modelSelect').value;
    const personality = document.getElementById('personalitySelect').value;
    const language = document.getElementById('languageSelect').value;
    
    let systemPrompt = PERSONALITIES[personality] + ` Responda sempre em ${getLanguageName(language)}.`;
    
    if (hasImage && appState.currentImage) {
        const visionModel = 'gemini-1.5-flash';
        const contents = [{
            role: 'user',
            parts: [
                { text: systemPrompt + '\n\n' + (message || 'Analise esta imagem em detalhes. Descreva tudo o que você vê: objetos, pessoas, texto, cores, ambiente e contexto.') },
                { inline_data: { mime_type: 'image/jpeg', data: appState.currentImage } }
            ]
        }];
        
        const url = `${CONFIG.apiUrl}/${visionModel}:${CONFIG.streamResponse ? 'streamGenerateContent' : 'generateContent'}?key=${GEMINI_API_KEY}`;
        
        return fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                contents: contents,
                generationConfig: {
                    temperature: CONFIG.temperature,
                    maxOutputTokens: CONFIG.maxTokens,
                    topP: 0.95,
                    topK: 40
                }
            })
        });
    } else {
        const history = appState.messages.slice(-10).map(msg => ({
            role: msg.role === 'user' ? 'user' : 'model',
            parts: [{ text: msg.content }]
        }));
        
        const contents = [
            { role: 'user', parts: [{ text: systemPrompt }] },
            ...history,
            { role: 'user', parts: [{ text: message }] }
        ];
        
        const url = `${CONFIG.apiUrl}/${model}:${CONFIG.streamResponse ? 'streamGenerateContent' : 'generateContent'}?key=${GEMINI_API_KEY}`;
        
        return fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                contents: contents,
                generationConfig: {
                    temperature: CONFIG.temperature,
                    maxOutputTokens: CONFIG.maxTokens,
                    topP: 0.95,
                    topK: 40
                }
            })
        });
    }
}

async function handleStreamResponse(response) {
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    
    removeTypingIndicator();
    
    const messageDiv = addMessage('ai', '', null, false, true);
    const contentDiv = messageDiv.querySelector('.message-content');
    
    let fullText = '';
    let buffer = '';
    let hasReceivedData = false;
    
    try {
        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n');
            buffer = lines.pop() || '';
            
            for (const line of lines) {
                if (line.startsWith('data: ')) {
                    const data = line.slice(6).trim();
                    if (data === '[DONE]') continue;
                    
                    try {
                        const json = JSON.parse(data);
                        if (json.error) throw new Error(json.error.message);
                        
                        const text = json.candidates?.[0]?.content?.parts?.[0]?.text || '';
                        if (text) {
                            hasReceivedData = true;
                            fullText += text;
                            contentDiv.innerHTML = formatMarkdown(fullText);
                            scrollToBottom();
                        }
                    } catch (e) {}
                }
            }
        }
        
        if (!hasReceivedData) {
            contentDiv.innerHTML = 'Tentando método alternativo...';
            await fallbackNonStream();
        } else {
            appState.messages.push({ role: 'assistant', content: fullText });
        }
        
    } catch (error) {
        console.error('Erro no streaming:', error);
        contentDiv.innerHTML = 'Tentando método alternativo...';
        await fallbackNonStream();
    }
}

async function fallbackNonStream() {
    try {
        removeTypingIndicator();
        addTypingIndicator();
        
        const lastUserMessage = appState.messages.filter(m => m.role === 'user').pop();
        const message = lastUserMessage ? lastUserMessage.content : 'Olá';
        const personality = document.getElementById('personalitySelect').value;
        const language = document.getElementById('languageSelect').value;
        const hasImage = appState.currentImage !== null;
        
        let systemPrompt = PERSONALITIES[personality] + ` Responda sempre em ${getLanguageName(language)}.`;
        const model = hasImage ? 'gemini-1.5-flash' : document.getElementById('modelSelect').value;
        const url = `${CONFIG.apiUrl}/${model}:generateContent?key=${GEMINI_API_KEY}`;
        
        let contents = [];
        
        if (hasImage && appState.currentImage) {
            contents = [{
                role: 'user',
                parts: [
                    { text: systemPrompt + '\n\n' + (message || 'Descreva esta imagem em detalhes') },
                    { inline_data: { mime_type: 'image/jpeg', data: appState.currentImage } }
                ]
            }];
        } else {
            contents = [{
                role: 'user',
                parts: [{ text: systemPrompt + '\n\n' + message }]
            }];
        }
        
        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                contents: contents,
                generationConfig: {
                    temperature: CONFIG.temperature,
                    maxOutputTokens: CONFIG.maxTokens,
                    topP: 0.95,
                    topK: 40
                }
            })
        });
        
        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error?.message || `HTTP ${response.status}`);
        }
        
        const data = await response.json();
        removeTypingIndicator();
        
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
        
        if (text) {
            addMessage('ai', text);
            appState.messages.push({ role: 'assistant', content: text });
        } else {
            throw new Error('Resposta vazia');
        }
        
    } catch (error) {
        console.error('Erro no fallback:', error);
        removeTypingIndicator();
        await fallbackPublicAPI();
    }
}

async function fallbackPublicAPI() {
    try {
        addTypingIndicator();
        
        const lastUserMessage = appState.messages.filter(m => m.role === 'user').pop();
        const message = lastUserMessage ? lastUserMessage.content : 'Olá';
        const hasImage = appState.currentImage !== null;
        
        let prompt = message;
        if (hasImage) {
            prompt = 'Descreva esta imagem em detalhes. ' + message;
        }
        
        const response = await fetch(`https://text.pollinations.ai/${encodeURIComponent(prompt + ' (responda em português)')}`);
        const text = await response.text();
        
        removeTypingIndicator();
        
        if (text) {
            addMessage('ai', text + (hasImage ? '\n\n⚠️ Nota: A análise de imagem foi limitada. Para melhor precisão, verifique sua chave da API Gemini.' : ''));
            appState.messages.push({ role: 'assistant', content: text });
        } else {
            throw new Error('Resposta vazia');
        }
        
    } catch (error) {
        removeTypingIndicator();
        addMessage('ai', '❌ Não foi possível obter resposta. Verifique sua conexão com a internet.', null, true);
    }
}

function stopGeneration() {
    appState.isGenerating = false;
    document.getElementById('sendBtn').style.display = 'flex';
    document.getElementById('stopGenerationBtn').style.display = 'none';
    removeTypingIndicator();
}

// ========== IMAGEM ==========
function handleImageUpload(e) {
    const file = e.target.files[0];
    if (!file) return;
    
    if (file.size > 4 * 1024 * 1024) {
        alert('Imagem muito grande. Máximo: 4MB');
        return;
    }
    
    const reader = new FileReader();
    reader.onload = (ev) => {
        appState.currentImage = ev.target.result.split(',')[1];
        document.getElementById('previewImg').src = ev.target.result;
        document.getElementById('imageFileName').textContent = file.name;
        document.getElementById('imagePreview').style.display = 'flex';
        document.getElementById('sendBtn').disabled = false;
    };
    reader.readAsDataURL(file);
}

function clearImage() {
    appState.currentImage = null;
    document.getElementById('imagePreview').style.display = 'none';
    document.getElementById('imageInput').value = '';
}

// ========== VOZ ==========
function startVoiceInput() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
        alert('Seu navegador não suporta reconhecimento de voz.');
        return;
    }
    
    const recognition = new SpeechRecognition();
    recognition.lang = document.getElementById('languageSelect').value;
    recognition.interimResults = false;
    
    document.getElementById('recordingStatus').style.display = 'flex';
    startRecordingTimer();
    
    recognition.start();
    
    recognition.onresult = (event) => {
        const text = event.results[0][0].transcript;
        document.getElementById('messageInput').value = text;
        updateCharCount();
        document.getElementById('sendBtn').disabled = false;
    };
    
    recognition.onerror = () => {
        alert('Erro no reconhecimento de voz.');
    };
    
    recognition.onend = () => {
        document.getElementById('recordingStatus').style.display = 'none';
        stopRecordingTimer();
    };
}

function startRecordingTimer() {
    appState.recordingSeconds = 0;
    appState.recordingInterval = setInterval(() => {
        appState.recordingSeconds++;
        const minutes = Math.floor(appState.recordingSeconds / 60);
        const seconds = appState.recordingSeconds % 60;
        document.getElementById('recordingTimer').textContent = 
            `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    }, 1000);
}

function stopRecordingTimer() {
    if (appState.recordingInterval) {
        clearInterval(appState.recordingInterval);
    }
}

// ========== MENSAGENS ==========
function addMessage(role, content, imageData = null, isError = false, isStreaming = false) {
    const messagesArea = document.getElementById('messagesArea');
    const welcomeScreen = messagesArea.querySelector('.welcome-screen');
    if (welcomeScreen) welcomeScreen.remove();
    
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${role}`;
    
    const avatarIcon = role === 'user' ? '<i class="fas fa-user"></i>' : '<i class="fas fa-robot"></i>';
    
    let displayContent = content;
    if (imageData) {
        displayContent += '<br><img src="data:image/jpeg;base64,' + imageData + '" style="max-width: 200px; border-radius: 8px; margin-top: 8px;">';
    }
    
    messageDiv.innerHTML = `
        <div class="message-avatar">${avatarIcon}</div>
        <div class="message-content ${isError ? 'error-message' : ''}">
            ${role === 'user' ? displayContent.replace(/\n/g, '<br>') : (content ? formatMarkdown(content) : '')}
            ${isStreaming ? '<span class="streaming-cursor"></span>' : ''}
        </div>
    `;
    
    messagesArea.appendChild(messageDiv);
    scrollToBottom();
    
    if (role === 'user') {
        appState.messages.push({ role: 'user', content: content });
    }
    
    return messageDiv;
}

function addTypingIndicator() {
    const messagesArea = document.getElementById('messagesArea');
    const welcomeScreen = messagesArea.querySelector('.welcome-screen');
    if (welcomeScreen) welcomeScreen.remove();
    
    const existing = document.getElementById('typingIndicator');
    if (existing) existing.remove();
    
    const indicator = document.createElement('div');
    indicator.className = 'message ai';
    indicator.id = 'typingIndicator';
    indicator.innerHTML = `
        <div class="message-avatar"><i class="fas fa-robot"></i></div>
        <div class="message-content">
            <div class="typing-indicator">
                <span></span><span></span><span></span>
            </div>
        </div>
    `;
    messagesArea.appendChild(indicator);
    scrollToBottom();
}

function removeTypingIndicator() {
    const indicator = document.getElementById('typingIndicator');
    if (indicator) indicator.remove();
}

function formatMarkdown(text) {
    if (!text) return '';
    
    marked.setOptions({
        highlight: (code, lang) => {
            if (lang && hljs.getLanguage(lang)) {
                return hljs.highlight(code, { language: lang }).value;
            }
            return hljs.highlightAuto(code).value;
        },
        breaks: true
    });
    
    return marked.parse(text);
}

function scrollToBottom() {
    const messagesArea = document.getElementById('messagesArea');
    messagesArea.scrollTop = messagesArea.scrollHeight;
}

// ========== HISTÓRICO ==========
function loadChats() {
    const saved = localStorage.getItem('neemias_chats');
    appState.chats = saved ? JSON.parse(saved) : [];
    renderChatList();
}

function saveChats() {
    localStorage.setItem('neemias_chats', JSON.stringify(appState.chats));
}

function saveCurrentChat(firstMessage, hasImage) {
    if (!appState.currentChatId) {
        appState.currentChatId = 'chat_' + Date.now();
    }
    
    const existingIndex = appState.chats.findIndex(c => c.id === appState.currentChatId);
    
    const chatData = {
        id: appState.currentChatId,
        title: (firstMessage || 'Nova conversa').substring(0, 40),
        preview: firstMessage || (hasImage ? 'Imagem enviada' : 'Nova conversa'),
        messages: appState.messages,
        timestamp: Date.now(),
        pinned: existingIndex >= 0 ? appState.chats[existingIndex].pinned : false
    };
    
    if (existingIndex >= 0) {
        appState.chats[existingIndex] = chatData;
    } else {
        appState.chats.unshift(chatData);
    }
    
    if (appState.chats.length > 50) {
        appState.chats = appState.chats.slice(0, 50);
    }
    
    saveChats();
    renderChatList();
    
    document.getElementById('pinChatBtn').style.display = 'flex';
    updatePinButtonState();
}

function renderChatList() {
    const container = document.getElementById('chatHistory');
    const filter = document.querySelector('.filter-btn.active')?.dataset.filter || 'all';
    const searchTerm = document.getElementById('searchChats').value.toLowerCase();
    
    let filteredChats = appState.chats.filter(chat => {
        if (filter === 'pinned') return chat.pinned;
        return true;
    });
    
    if (searchTerm) {
        filteredChats = filteredChats.filter(chat => 
            (chat.title || '').toLowerCase().includes(searchTerm) ||
            (chat.preview || '').toLowerCase().includes(searchTerm)
        );
    }
    
    filteredChats.sort((a, b) => {
        if (a.pinned && !b.pinned) return -1;
        if (!a.pinned && b.pinned) return 1;
        return b.timestamp - a.timestamp;
    });
    
    container.innerHTML = '';
    
    filteredChats.forEach(chat => {
        const item = document.createElement('div');
        item.className = `history-item ${chat.pinned ? 'pinned' : ''} ${chat.id === appState.currentChatId ? 'active' : ''}`;
        
        item.innerHTML = `
            <div class="history-content">
                <div class="history-title">${chat.title || 'Nova conversa'}</div>
                <div class="history-meta">
                    <span>${new Date(chat.timestamp).toLocaleDateString()}</span>
                    <span>${chat.messages?.length || 0} msgs</span>
                </div>
            </div>
            <div class="history-actions">
                <button class="history-action-btn pin-btn ${chat.pinned ? 'active' : ''}" data-chat-id="${chat.id}">
                    <i class="fas fa-thumbtack"></i>
                </button>
                <button class="history-action-btn delete-btn" data-chat-id="${chat.id}">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
        `;
        
        const pinBtn = item.querySelector('.pin-btn');
        const deleteBtn = item.querySelector('.delete-btn');
        
        pinBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            togglePin(chat.id);
        });
        
        deleteBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (confirm('Apagar esta conversa?')) {
                deleteChat(chat.id);
            }
        });
        
        item.addEventListener('click', (e) => {
            if (!e.target.closest('.history-action-btn')) {
                loadChat(chat.id);
            }
        });
        
        container.appendChild(item);
    });
    
    if (filteredChats.length === 0) {
        container.innerHTML = '<div style="text-align: center; padding: 20px; color: var(--text-tertiary);">Nenhuma conversa encontrada</div>';
    }
}

function loadChat(chatId) {
    const chat = appState.chats.find(c => c.id === chatId);
    if (!chat) return;
    
    appState.currentChatId = chatId;
    appState.messages = chat.messages || [];
    
    const messagesArea = document.getElementById('messagesArea');
    messagesArea.innerHTML = '';
    
    appState.messages.forEach(msg => {
        addMessage(msg.role, msg.content);
    });
    
    document.getElementById('pinChatBtn').style.display = 'flex';
    updatePinButtonState();
    renderChatList();
    toggleSidebar(false);
}

function deleteChat(chatId) {
    appState.chats = appState.chats.filter(c => c.id !== chatId);
    if (appState.currentChatId === chatId) newChat();
    saveChats();
    renderChatList();
}

function togglePin(chatId) {
    const chat = appState.chats.find(c => c.id === chatId);
    if (chat) {
        chat.pinned = !chat.pinned;
        saveChats();
        renderChatList();
        if (chatId === appState.currentChatId) updatePinButtonState();
    }
}

function updatePinButtonState() {
    const chat = appState.chats.find(c => c.id === appState.currentChatId);
    const btn = document.getElementById('pinChatBtn');
    if (chat) {
        btn.classList.toggle('active', chat.pinned);
        btn.onclick = () => togglePin(appState.currentChatId);
    }
}

function filterChats() { renderChatList(); }

function filterChatsByType(type) {
    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.filter === type);
    });
    renderChatList();
}

function exportChat() {
    if (!appState.currentChatId) {
        alert('Nenhuma conversa ativa para exportar.');
        return;
    }
    
    const chat = appState.chats.find(c => c.id === appState.currentChatId);
    if (!chat) return;
    
    let content = `# NEEMIAS-IA - Conversa Exportada\nData: ${new Date().toLocaleString()}\n\n---\n\n`;
    chat.messages.forEach(msg => {
        content += `**${msg.role === 'user' ? 'Usuário' : 'NEEMIAS-IA'}:**\n${msg.content}\n\n`;
    });
    
    const blob = new Blob([content], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `neemias-chat-${chat.id}.md`;
    a.click();
    URL.revokeObjectURL(url);
}

// ========== SUGESTÕES ==========
function showSuggestions(text) {
    if (text.length < 3) {
        document.getElementById('suggestionsDropdown').style.display = 'none';
        return;
    }
    
    const suggestions = [
        { icon: 'fa-search', text: 'Pesquisar sobre ' + text },
        { icon: 'fa-code', text: 'Escrever código para ' + text },
        { icon: 'fa-lightbulb', text: 'Explicar ' + text },
        { icon: 'fa-list', text: 'Listar tópicos sobre ' + text }
    ];
    
    const list = document.getElementById('suggestionsList');
    list.innerHTML = '';
    
    suggestions.forEach(s => {
        const item = document.createElement('div');
        item.className = 'suggestion-item';
        item.innerHTML = `<i class="fas ${s.icon}"></i> ${s.text}`;
        item.addEventListener('click', () => {
            document.getElementById('messageInput').value = s.text;
            updateCharCount();
            document.getElementById('sendBtn').disabled = false;
            document.getElementById('suggestionsDropdown').style.display = 'none';
        });
        list.appendChild(item);
    });
    
    document.getElementById('suggestionsDropdown').style.display = 'block';
}

// ========== UI ==========
function toggleSidebar(show) {
    document.getElementById('sidebar').classList.toggle('active', show);
    document.getElementById('sidebarOverlay').classList.toggle('active', show);
}

function toggleTheme() {
    appState.theme = appState.theme === 'dark' ? 'light' : 'dark';
    document.body.setAttribute('data-theme', appState.theme);
    localStorage.setItem('theme', appState.theme);
    document.querySelector('#themeToggle i').className = appState.theme === 'dark' ? 'fas fa-moon' : 'fas fa-sun';
}

function applyTheme() {
    const saved = localStorage.getItem('theme') || 'dark';
    appState.theme = saved;
    document.body.setAttribute('data-theme', saved);
    document.querySelector('#themeToggle i').className = saved === 'dark' ? 'fas fa-moon' : 'fas fa-sun';
}

function toggleFullscreen() {
    if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen();
    } else {
        document.exitFullscreen();
    }
}

function saveSettings() {
    CONFIG.temperature = parseFloat(document.getElementById('temperatureSlider').value);
    CONFIG.maxTokens = parseInt(document.getElementById('maxTokensInput').value);
    CONFIG.streamResponse = document.getElementById('streamResponseCheck').checked;
    localStorage.setItem('neemias_settings', JSON.stringify(CONFIG));
    document.getElementById('settingsModal').classList.remove('active');
}

function resetSettings() {
    document.getElementById('temperatureSlider').value = '0.7';
    document.getElementById('temperatureValue').textContent = '0.7';
    document.getElementById('maxTokensInput').value = '2048';
    document.getElementById('streamResponseCheck').checked = true;
}

function loadSettings() {
    const saved = localStorage.getItem('neemias_settings');
    if (saved) {
        const settings = JSON.parse(saved);
        CONFIG.temperature = settings.temperature || 0.7;
        CONFIG.maxTokens = settings.maxTokens || 2048;
        CONFIG.streamResponse = settings.streamResponse !== false;
        document.getElementById('temperatureSlider').value = CONFIG.temperature;
        document.getElementById('temperatureValue').textContent = CONFIG.temperature;
        document.getElementById('maxTokensInput').value = CONFIG.maxTokens;
        document.getElementById('streamResponseCheck').checked = CONFIG.streamResponse;
    }
}

function getLanguageName(code) {
    const languages = {
        'pt-BR': 'português',
        'en-US': 'inglês',
        'es-ES': 'espanhol',
        'fr-FR': 'francês'
    };
    return languages[code] || 'português';
}

// Expor funções globais necessárias
window.startVoiceInput = startVoiceInput;
window.toggleProfileModal = toggleProfileModal;
window.saveProfile = saveProfile;
window.randomizeAvatarColor = randomizeAvatarColor;