// Global variables
let OPENWEATHER_API_KEY = '';
let lastSearchedCity = 'Manila';
let isApiKeyValid = false;

document.addEventListener('DOMContentLoaded', function() {
    initializeApp();
});

function initializeApp() {
    const apiKeyInput = document.getElementById('api-key-input');
    const saveApiKeyBtn = document.getElementById('save-api-key');
    const cityInput = document.getElementById('city-input');
    const searchBtn = document.getElementById('search-btn');
    const suggestionBtns = document.querySelectorAll('.suggestion-btn');

    // Load saved API key from localStorage
    const savedApiKey = localStorage.getItem('openweather_api_key');
    if (savedApiKey) {
        OPENWEATHER_API_KEY = savedApiKey;
        apiKeyInput.value = '•'.repeat(20); // Mask the saved key
        showWeatherWidget();
        showMessage('Using saved API key. Try searching for a city!', 'success');
    }

    // Save API key
    saveApiKeyBtn.addEventListener('click', function() {
        const apiKey = apiKeyInput.value.trim();
        
        if (apiKey && !apiKey.startsWith('•')) {
            if (apiKey.length < 20) {
                showMessage('API key seems too short. Please check your key.', 'error');
                return;
            }
            
            OPENWEATHER_API_KEY = apiKey;
            localStorage.setItem('openweather_api_key', apiKey);
            apiKeyInput.value = '•'.repeat(20); // Mask the key
            showMessage('API key saved successfully! Try searching for a city.', 'success');
            showWeatherWidget();
            isApiKeyValid = true;
        } else if (OPENWEATHER_API_KEY) {
            // Key already saved
            showWeatherWidget();
        } else {
            showMessage('Please enter a valid API key', 'error');
        }
    });

    // Search functionality
    searchBtn.addEventListener('click', handleSearch);
    
    // Enter key to search
    cityInput.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            handleSearch();
        }
    });

    // Suggestion buttons
    suggestionBtns.forEach(btn => {
        btn.addEventListener('click', function() {
            if (!OPENWEATHER_API_KEY) {
                showMessage('Please save your API key first', 'error');
                return;
            }
            const city = this.getAttribute('data-city');
            cityInput.value = city;
            getWeatherData(city);
        });
    });

    // Allow user to clear and enter new API key
    apiKeyInput.addEventListener('focus', function() {
        if (this.value.startsWith('•')) {
            this.value = OPENWEATHER_API_KEY || '';
        }
    });
}

function handleSearch() {
    if (!OPENWEATHER_API_KEY) {
        showMessage('Please save your API key first', 'error');
        return;
    }

    const cityInput = document.getElementById('city-input');
    const city = cityInput.value.trim();
    
    if (!city) {
        showError('Please enter a city name');
        return;
    }
    
    getWeatherData(city);
}

function getWeatherData(city) {
    showLoading();
    hideError();

    lastSearchedCity = city;
    
    const apiUrl = `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(city)}&appid=${OPENWEATHER_API_KEY}&units=metric`;
    
    console.log('Fetching weather for:', city);
    console.log('API Key:', OPENWEATHER_API_KEY.substring(0, 8) + '...');
    
    // Try multiple CORS proxies
    const proxies = [
        'https://api.allorigins.win/raw?url=',
        'https://cors-anywhere.herokuapp.com/',
        'https://corsproxy.io/?',
        '' // Direct call as last resort
    ];

    tryProxies(proxies, apiUrl, 0);
}

function tryProxies(proxies, apiUrl, index) {
    if (index >= proxies.length) {
        // All proxies failed, try a different approach
        hideLoading();
        showError('All connection methods failed. This could mean: 1) API key is invalid, 2) API key is not activated yet (wait 10-30 min), 3) Network issues');
        return;
    }

    const proxyUrl = proxies[index];
    const fullUrl = proxyUrl + (proxyUrl ? encodeURIComponent(apiUrl) : apiUrl);
    
    console.log(`Trying proxy ${index + 1}: ${proxyUrl || 'Direct call'}`);
    
    fetch(fullUrl, {
        method: 'GET',
        headers: {
            'Accept': 'application/json',
        },
        mode: 'cors'
    })
    .then(response => {
        console.log('Response status:', response.status, response.statusText);
        
        if (!response.ok) {
            if (response.status === 401) {
                throw new Error('Invalid API key. Please check your OpenWeatherMap API key.');
            } else if (response.status === 404) {
                throw new Error(`City "${lastSearchedCity}" not found. Please check the spelling.`);
            } else if (response.status === 429) {
                throw new Error('Too many requests. Please wait a minute and try again.');
            } else if (response.status === 403) {
                throw new Error('Access forbidden. Your API key may be blocked or invalid.');
            } else {
                throw new Error(`HTTP error ${response.status}. Please try again.`);
            }
        }
        return response.json();
    })
    .then(data => {
        console.log('Weather data received:', data);
        
        if (data && data.weather && data.main) {
            displayWeatherData(data);
            hideLoading();
            updateLastUpdateTime();
            isApiKeyValid = true;
        } else if (data && data.cod && data.message) {
            // API returned an error message
            throw new Error(`API Error: ${data.message}`);
        } else {
            // Try next proxy
            throw new Error('Invalid response format');
        }
    })
    .catch(err => {
        console.error(`Proxy ${index + 1} failed:`, err.message);
        
        if (err.message.includes('Failed to fetch') || err.message.includes('NetworkError')) {
            // Network error, try next proxy
            setTimeout(() => {
                tryProxies(proxies, apiUrl, index + 1);
            }, 500);
        } else if (err.message.includes('Invalid API key') || err.message.includes('401')) {
            // API key error, don't try other proxies
            hideLoading();
            showError(err.message + ' Get a free key from openweathermap.org');
            isApiKeyValid = false;
        } else {
            // Other error, try next proxy
            setTimeout(() => {
                tryProxies(proxies, apiUrl, index + 1);
            }, 500);
        }
    });
}

function displayWeatherData(data) {
    // Update location
    document.querySelector('.city-name').textContent = data.name;
    document.querySelector('.country').textContent = data.sys.country;
    
    // Update temperature
    document.querySelector('.temperature').textContent = `${Math.round(data.main.temp)}°`;
    
    // Update weather icon and description
    const weatherIcon = data.weather[0].icon;
    const weatherDescription = data.weather[0].description;
    document.querySelector('.weather-icon').src = `https://openweathermap.org/img/wn/${weatherIcon}@2x.png`;
    document.querySelector('.weather-icon').alt = weatherDescription;
    document.querySelector('.weather-description').textContent = weatherDescription.charAt(0).toUpperCase() + weatherDescription.slice(1);
    
    // Update weather details
    const cards = document.querySelectorAll('.weather-card');
    if (cards.length >= 4) {
        cards[0].querySelector('.card-value').textContent = `${Math.round(data.main.feels_like)}°C`;
        cards[1].querySelector('.card-value').textContent = `${data.main.humidity}%`;
        cards[2].querySelector('.card-value').textContent = `${data.wind.speed} m/s`;
        cards[3].querySelector('.card-value').textContent = `${data.main.pressure} hPa`;
    }
    
    // Add success animation
    const widget = document.querySelector('.weather-widget');
    widget.style.animation = 'none';
    setTimeout(() => {
        widget.style.animation = 'fadeIn 0.6s ease-out';
    }, 10);
}

function updateLastUpdateTime() {
    const now = new Date();
    const timeString = now.toLocaleTimeString('en-US', { 
        hour: '2-digit', 
        minute: '2-digit',
        hour12: true 
    });
    const updateElement = document.querySelector('.last-update span');
    if (updateElement) {
        updateElement.textContent = `Updated: ${timeString}`;
    }
}

function showWeatherWidget() {
    const weatherWidget = document.getElementById('weather-widget');
    weatherWidget.style.display = 'block';
    weatherWidget.style.animation = 'fadeIn 0.6s ease-out';
}

function showMessage(message, type) {
    // Remove existing messages
    const existingMessages = document.querySelectorAll('.api-message');
    existingMessages.forEach(msg => msg.remove());

    // Create message element
    const messageEl = document.createElement('div');
    messageEl.className = `api-message ${type}`;
    messageEl.innerHTML = `
        <i class="fas fa-${type === 'success' ? 'check-circle' : 'exclamation-circle'}"></i>
        <span>${message}</span>
    `;
    
    // Add styles for message
    messageEl.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: ${type === 'success' ? 'var(--success)' : 'var(--error)'};
        color: white;
        padding: 15px 20px;
        border-radius: 10px;
        display: flex;
        align-items: center;
        gap: 10px;
        z-index: 1000;
        animation: slideIn 0.3s ease-out;
        max-width: 400px;
        box-shadow: 0 10px 25px rgba(0, 0, 0, 0.3);
    `;
    
    document.body.appendChild(messageEl);
    
    // Remove after 5 seconds
    setTimeout(() => {
        if (messageEl.parentNode) {
            messageEl.style.animation = 'slideOut 0.3s ease-in';
            setTimeout(() => messageEl.remove(), 300);
        }
    }, 5000);
}

function showLoading() {
    const loading = document.getElementById('loading');
    const error = document.getElementById('error');
    
    if (loading) {
        loading.style.display = 'flex';
        loading.querySelector('p').textContent = 'Fetching weather data...';
    }
    if (error) error.style.display = 'none';
}

function hideLoading() {
    const loading = document.getElementById('loading');
    if (loading) loading.style.display = 'none';
}

function showError(message) {
    const error = document.getElementById('error');
    const errorMessage = error.querySelector('.error-message');
    
    if (error && errorMessage) {
        errorMessage.textContent = message;
        error.style.display = 'flex';
    }
}

function hideError() {
    const error = document.getElementById('error');
    if (error) error.style.display = 'none';
}

function retrySearch() {
    if (!OPENWEATHER_API_KEY) {
        showMessage('Please save your API key first', 'error');
        return;
    }
    getWeatherData(lastSearchedCity);
}

// Add slideOut animation to CSS
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from {
            transform: translateX(100%);
            opacity: 0;
        }
        to {
            transform: translateX(0);
            opacity: 1;
        }
    }
    
    @keyframes slideOut {
        from {
            transform: translateX(0);
            opacity: 1;
        }
        to {
            transform: translateX(100%);
            opacity: 0;
        }
    }
`;
document.head.appendChild(style);