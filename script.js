document.addEventListener('DOMContentLoaded', function() {
    const cityInput = document.getElementById('city-input');
    const searchBtn = document.getElementById('search-btn');
    const loading = document.getElementById('loading');
    const error = document.getElementById('error');
    const apiKeyInput = document.getElementById('api-key');
    const saveApiKeyBtn = document.getElementById('save-api-key');
    const setupGuide = document.getElementById('setup-guide');
    const showSetupBtn = document.getElementById('show-setup');
    
    // Function to hide setup guide
    function hideSetupGuide() {
        setupGuide.style.display = 'none';
        if (showSetupBtn) {
            showSetupBtn.style.display = 'inline-block';
        }
    }
    
    // Function to show setup guide
    function showSetupGuide() {
        setupGuide.style.display = 'block';
        if (showSetupBtn) {
            showSetupBtn.style.display = 'none';
        }
    }
    
    // Show/hide setup guide button
    if (showSetupBtn) {
        showSetupBtn.addEventListener('click', showSetupGuide);
        showSetupBtn.style.display = 'none'; // Hide initially
    }
    
    // Try to load saved API key
    const savedApiKey = localStorage.getItem('openweather_api_key');
    if (savedApiKey) {
        apiKeyInput.value = savedApiKey;
        // Auto-hide setup guide if API key exists
        hideSetupGuide();
        // Auto-load weather for default city if API key exists
        setTimeout(() => getWeatherData('New York'), 1000);
    }
    
    // Save API key
    saveApiKeyBtn.addEventListener('click', function() {
        const apiKey = apiKeyInput.value.trim();
        if (apiKey) {
            localStorage.setItem('openweather_api_key', apiKey);
            alert('API key saved successfully! Trying to load weather data...');
            hideSetupGuide(); // Hide setup guide after saving API key
            getWeatherData('New York');
        } else {
            alert('Please enter a valid API key');
        }
    });
    
    // Search functionality
    searchBtn.addEventListener('click', function() {
        const city = cityInput.value.trim();
        if (city) {
            getWeatherData(city);
        }
    });
    
    // Allow pressing Enter to search
    cityInput.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            const city = cityInput.value.trim();
            if (city) {
                getWeatherData(city);
            }
        }
    });
    
    function getWeatherData(city) {
        const apiKey = localStorage.getItem('openweather_api_key');
        
        if (!apiKey) {
            loading.textContent = 'Please enter your OpenWeatherMap API key first';
            loading.style.display = 'block';
            error.style.display = 'none';
            showSetupGuide(); // Show setup guide if no API key
            return;
        }
        
        loading.textContent = 'Loading weather data...';
        loading.style.display = 'block';
        error.style.display = 'none';
        
        // Try different CORS proxies
        const proxies = [
            '', // No proxy (direct call)
            'https://api.allorigins.win/raw?url=',
            'https://corsproxy.io/?',
            'https://cors-anywhere.herokuapp.com/'
        ];
        
        const apiUrl = `https://api.openweathermap.org/data/2.5/weather?q=${city}&appid=${apiKey}&units=metric`;
        
        tryProxies(proxies, apiUrl, 0);
    }
    
    function tryProxies(proxies, apiUrl, index) {
        if (index >= proxies.length) {
            loading.style.display = 'none';
            error.textContent = 'All connection methods failed. This could be due to API key activation delay (try again in 30 minutes) or network issues.';
            error.style.display = 'block';
            return;
        }
        
        const proxyUrl = proxies[index];
        const fullUrl = proxyUrl + (proxyUrl ? encodeURIComponent(apiUrl) : apiUrl);
        
        console.log(`Trying proxy ${index + 1}: ${proxyUrl || 'Direct call'}`);
        
        fetch(fullUrl)
            .then(response => {
                if (!response.ok) {
                    if (response.status === 401) {
                        throw new Error('Invalid API key. Your key may still be activating. Please wait 30 minutes and try again.');
                    } else if (response.status === 404) {
                        throw new Error('City not found. Please check the city name.');
                    } else {
                        // Try next proxy
                        throw new Error('Proxy failed, trying next...');
                    }
                }
                return response.json();
            })
            .then(data => {
                // Check if we got valid weather data
                if (data && data.weather) {
                    displayWeatherData(data);
                    loading.style.display = 'none';
                    hideSetupGuide(); // Hide setup guide when data loads successfully
                    console.log(`Success with proxy ${index + 1}`);
                } else {
                    // Try next proxy
                    tryProxies(proxies, apiUrl, index + 1);
                }
            })
            .catch(err => {
                console.log(`Proxy ${index + 1} failed:`, err.message);
                // Try next proxy
                tryProxies(proxies, apiUrl, index + 1);
            });
    }
    
    function displayWeatherData(data) {
        // Update location
        document.querySelector('.city-name').textContent = data.name;
        document.querySelector('.country').textContent = data.sys.country;
        
        // Update temperature and weather icon
        document.querySelector('.temperature').textContent = `${Math.round(data.main.temp)}°C`;
        document.querySelector('.weather-icon').src = `https://openweathermap.org/img/wn/${data.weather[0].icon}@2x.png`;
        document.querySelector('.weather-icon').alt = data.weather[0].description;
        
        // Update weather description
        document.querySelector('.weather-description').textContent = data.weather[0].description;
        
        // Update weather details
        const detailItems = document.querySelectorAll('.detail-item');
        detailItems[0].querySelector('.detail-value').textContent = `${Math.round(data.main.feels_like)}°C`;
        detailItems[1].querySelector('.detail-value').textContent = `${data.main.humidity}%`;
        detailItems[2].querySelector('.detail-value').textContent = `${data.wind.speed} m/s`;
        detailItems[3].querySelector('.detail-value').textContent = `${data.main.pressure} hPa`;
    }
});