// Smart Unit Converter - Advanced JavaScript
class AdvancedSmartConverter {
    constructor() {
        this.currentCategory = 'length';
        this.currentTheme = localStorage.getItem('theme') || 'dark';
        this.history = JSON.parse(localStorage.getItem('conversionHistory')) || [];
        this.favorites = JSON.parse(localStorage.getItem('favoriteConversions')) || [];
        this.userPreferences = JSON.parse(localStorage.getItem('userPreferences')) || {
            precision: 6,
            autoConvert: true,
            notifications: true
        };
        this.isConverting = false;
        this.conversionTimeout = null;
        this.deferredPrompt = null;
        this.isOnline = navigator.onLine;
        
        this.init();
    }

    init() {
        this.setTheme(this.currentTheme);
        this.bindEvents();
        this.loadUnits();
        this.updateQuickConversions();
        this.displayHistory();
        this.displayFavorites();
        this.addWelcomeAnimation();
        this.initPWA();
        this.setupOfflineHandler();
        this.handleURLParams();
        this.initAccessibility();
    }

    // ============= CORE CONVERSION LOGIC =============
    
    parseInput(input) {
        if (!input || input.trim() === '') return null;
        
        const cleanInput = input.trim();
        
        // Handle fractions (e.g., "1/2", "3 1/4")
        if (cleanInput.includes('/')) {
            const parts = cleanInput.split(' ');
            let result = 0;
            
            for (const part of parts) {
                if (part.includes('/')) {
                    const [num, den] = part.split('/').map(Number);
                    if (!isNaN(num) && !isNaN(den) && den !== 0) {
                        result += num / den;
                    } else {
                        return null;
                    }
                } else {
                    const whole = parseFloat(part);
                    if (!isNaN(whole)) {
                        result += whole;
                    } else {
                        return null;
                    }
                }
            }
            return result;
        }
        
        // Handle scientific notation (e.g., "1.5e3", "2E-4")
        if (cleanInput.match(/^\d*\.?\d+[eE][+-]?\d+$/)) {
            const result = parseFloat(cleanInput);
            return isNaN(result) ? null : result;
        }
        
        // Handle regular numbers
        const result = parseFloat(cleanInput);
        return isNaN(result) ? null : result;
    }

    async loadUnits() {
        try {
            const response = await fetch(`/api/units/${this.currentCategory}`);
            const units = await response.json();
            
            this.populateUnitSelectors(units);
            this.populateBatchSelectors(units);
            this.populateComparisonSelector(units);
            this.performConversion();
        } catch (error) {
            if (this.isOnline) {
                this.showToast('Error loading units', 'error');
            } else {
                this.showToast('Offline mode - using cached data', 'warning');
                this.loadCachedUnits();
            }
            console.error('Error loading units:', error);
        }
    }

    loadCachedUnits() {
        const cachedUnits = {
            'length': ['meter', 'foot', 'inch', 'kilometer', 'mile'],
            'weight': ['kilogram', 'pound', 'gram', 'ounce'],
            'temperature': ['celsius', 'fahrenheit', 'kelvin'],
            'volume': ['liter', 'gallon', 'milliliter', 'cup'],
            'area': ['square_meter', 'square_foot', 'acre'],
            'speed': ['meter_per_second', 'kilometer_per_hour', 'mile_per_hour'],
            'energy': ['joule', 'calorie', 'kilowatt_hour']
        };
        
        const units = cachedUnits[this.currentCategory] || [];
        this.populateUnitSelectors(units);
    }

    populateUnitSelectors(units) {
        const selectors = ['fromUnit', 'toUnit'];
        
        selectors.forEach(selectorId => {
            const select = document.getElementById(selectorId);
            if (!select) return;
            
            select.innerHTML = '';
            
            units.forEach(unit => {
                const option = new Option(this.formatUnitName(unit), unit);
                select.appendChild(option);
            });
            
            // Set default selections
            const defaults = this.getDefaultUnits();
            if (selectorId === 'fromUnit' && defaults.from && units.includes(defaults.from)) {
                select.value = defaults.from;
            } else if (selectorId === 'toUnit' && defaults.to && units.includes(defaults.to)) {
                select.value = defaults.to;
            }
        });
    }

    formatUnitName(unit) {
        const unitNames = {
            // Length
            'meter': 'Meter (m)', 'kilometer': 'Kilometer (km)', 'centimeter': 'Centimeter (cm)',
            'millimeter': 'Millimeter (mm)', 'inch': 'Inch (in)', 'foot': 'Foot (ft)',
            'yard': 'Yard (yd)', 'mile': 'Mile (mi)',
            
            // Weight
            'kilogram': 'Kilogram (kg)', 'gram': 'Gram (g)', 'pound': 'Pound (lb)',
            'ounce': 'Ounce (oz)', 'ton': 'Ton (t)', 'stone': 'Stone (st)',
            
            // Temperature
            'celsius': 'Celsius (°C)', 'fahrenheit': 'Fahrenheit (°F)', 'kelvin': 'Kelvin (K)',
            
            // Volume
            'liter': 'Liter (L)', 'milliliter': 'Milliliter (mL)', 'gallon': 'Gallon (gal)',
            'quart': 'Quart (qt)', 'pint': 'Pint (pt)', 'cup': 'Cup', 'fluid_ounce': 'Fluid Ounce (fl oz)',
            
            // Area
            'square_meter': 'Square Meter (m²)', 'square_kilometer': 'Square Kilometer (km²)',
            'square_centimeter': 'Square Centimeter (cm²)', 'square_inch': 'Square Inch (in²)',
            'square_foot': 'Square Foot (ft²)', 'square_yard': 'Square Yard (yd²)',
            'acre': 'Acre', 'hectare': 'Hectare (ha)',
            
            // Speed
            'meter_per_second': 'Meter/Second (m/s)', 'kilometer_per_hour': 'Kilometer/Hour (km/h)',
            'mile_per_hour': 'Mile/Hour (mph)', 'foot_per_second': 'Foot/Second (ft/s)',
            'knot': 'Knot', 'mach': 'Mach',
            
            // Energy
            'joule': 'Joule (J)', 'kilojoule': 'Kilojoule (kJ)', 'calorie': 'Calorie (cal)',
            'kilocalorie': 'Kilocalorie (kcal)', 'british_thermal_unit': 'BTU',
            'kilowatt_hour': 'Kilowatt Hour (kWh)', 'watt_hour': 'Watt Hour (Wh)',
            'foot_pound': 'Foot-Pound (ft·lb)'
        };
        
        return unitNames[unit] || unit.charAt(0).toUpperCase() + unit.slice(1);
    }

    async performConversion() {
        const fromValueInput = document.getElementById('fromValue').value;
        const fromUnit = document.getElementById('fromUnit').value;
        const toUnit = document.getElementById('toUnit').value;
        const toValueField = document.getElementById('toValue');
        const resultDisplay = document.getElementById('resultDisplay');

        // Parse input value
        const fromValue = this.parseInput(fromValueInput);
        
        if (fromValue === null || !fromUnit || !toUnit) {
            resultDisplay.classList.remove('show');
            toValueField.value = '';
            return;
        }

        if (this.isConverting) return;
        
        this.isConverting = true;
        this.showLoading(true);

        try {
            const response = await fetch('/api/convert', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    value: fromValue,
                    category: this.currentCategory,
                    from_unit: fromUnit,
                    to_unit: toUnit
                })
            });

            const data = await response.json();

            if (data.success) {
                const precision = this.userPreferences.precision;
                const formattedResult = this.formatResult(data.result, precision);
                
                toValueField.value = formattedResult;
                this.updateResultDisplay(fromValueInput, fromUnit, formattedResult, toUnit, data.result);
                this.loadFormula(fromUnit, toUnit);
                this.addToHistory(fromValueInput, fromUnit, formattedResult, toUnit);
                this.updateComparison(fromValue, fromUnit);
                
                resultDisplay.classList.add('show');
                this.showToast('Conversion completed!', 'success');
            } else {
                this.showToast(data.error, 'error');
                toValueField.value = '';
                resultDisplay.classList.remove('show');
            }
        } catch (error) {
            this.showToast('Conversion failed. Please try again.', 'error');
            console.error('Conversion error:', error);
            toValueField.value = '';
            resultDisplay.classList.remove('show');
        } finally {
            this.isConverting = false;
            this.showLoading(false);
        }
    }

    formatResult(value, precision) {
        if (Math.abs(value) >= 1e6 || (Math.abs(value) < 0.001 && value !== 0)) {
            return value.toExponential(precision);
        }
        return parseFloat(value.toFixed(precision)).toString();
    }

    // ============= THEME MANAGEMENT =============
    
    setTheme(theme) {
        this.currentTheme = theme;
        document.documentElement.setAttribute('data-theme', theme);
        localStorage.setItem('theme', theme);
        
        const themeToggle = document.getElementById('themeToggle');
        if (themeToggle) {
            const icon = themeToggle.querySelector('i');
            if (icon) {
                icon.className = theme === 'dark' ? 'fas fa-sun' : 'fas fa-moon';
            }
        }
    }

    toggleTheme() {
        const newTheme = this.currentTheme === 'dark' ? 'light' : 'dark';
        this.setTheme(newTheme);
        this.showToast(`Switched to ${newTheme} theme`, 'success');
    }

    // ============= BATCH CONVERSION =============
    
    populateBatchSelectors(units) {
        const selectors = ['batchFromUnit', 'batchToUnit'];
        
        selectors.forEach(selectorId => {
            const select = document.getElementById(selectorId);
            if (!select) return;
            
            select.innerHTML = '';
            units.forEach(unit => {
                const option = new Option(this.formatUnitName(unit), unit);
                select.appendChild(option);
            });
        });
    }

    async performBatchConversion() {
        const batchInput = document.getElementById('batchInput').value.trim();
        const fromUnit = document.getElementById('batchFromUnit').value;
        const toUnit = document.getElementById('batchToUnit').value;
        const resultsContainer = document.getElementById('batchResults');
        
        if (!batchInput || !fromUnit || !toUnit) {
            this.showToast('Please fill in all batch conversion fields', 'error');
            return;
        }

        // Parse input values (comma or newline separated)
        const values = batchInput.split(/[,\n]/)
            .map(v => this.parseInput(v.trim()))
            .filter(v => v !== null);

        if (values.length === 0) {
            this.showToast('No valid values found in input', 'error');
            return;
        }

        this.showLoading(true);

        try {
            const response = await fetch('/api/batch-convert', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    values: values,
                    category: this.currentCategory,
                    from_unit: fromUnit,
                    to_unit: toUnit
                })
            });

            const data = await response.json();

            if (data.success) {
                this.displayBatchResults(data.results, fromUnit, toUnit);
                this.showToast(`Converted ${values.length} values successfully!`, 'success');
            } else {
                this.showToast(data.error, 'error');
            }
        } catch (error) {
            this.showToast('Batch conversion failed', 'error');
            console.error('Batch conversion error:', error);
        } finally {
            this.showLoading(false);
        }
    }

    displayBatchResults(results, fromUnit, toUnit) {
        const container = document.getElementById('batchResults');
        const fromUnitName = this.formatUnitName(fromUnit);
        const toUnitName = this.formatUnitName(toUnit);
        
        container.innerHTML = results.map((result, index) => `
            <div class="batch-result-item" style="animation-delay: ${index * 50}ms;">
                <div class="batch-result-text">
                    ${result.input} ${fromUnitName} = ${result.formatted_result} ${toUnitName}
                </div>
                <button class="copy-btn" onclick="converter.copyText('${result.input} ${fromUnitName} = ${result.formatted_result} ${toUnitName}')">
                    <i class="fas fa-copy"></i>
                </button>
            </div>
        `).join('');
    }

    // ============= COMPARISON MODE =============
    
    populateComparisonSelector(units) {
        const select = document.getElementById('comparisonFromUnit');
        if (!select) return;
        
        select.innerHTML = '';
        units.forEach(unit => {
            const option = new Option(this.formatUnitName(unit), unit);
            select.appendChild(option);
        });
    }

    async updateComparison(value, fromUnit) {
        if (!value || !fromUnit) return;
        
        const resultsContainer = document.getElementById('comparisonResults');
        const units = await this.getUnitsForCategory();
        const commonUnits = units.slice(0, 6); // Show top 6 units
        
        const comparisons = [];
        
        for (const unit of commonUnits) {
            if (unit === fromUnit) continue;
            
            try {
                const response = await fetch('/api/convert', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        value: value,
                        category: this.currentCategory,
                        from_unit: fromUnit,
                        to_unit: unit
                    })
                });
                
                const data = await response.json();
                if (data.success) {
                    comparisons.push({
                        unit: unit,
                        value: this.formatResult(data.result, 3),
                        unitName: this.formatUnitName(unit)
                    });
                }
            } catch (error) {
                console.error('Comparison conversion error:', error);
            }
        }
        
        resultsContainer.innerHTML = comparisons.map(comp => `
            <div class="comparison-item">
                <div class="comparison-unit">${comp.unitName}</div>
                <div class="comparison-value">${comp.value}</div>
            </div>
        `).join('');
    }

    // ============= FAVORITES MANAGEMENT =============
    
    addToFavorites() {
        const fromValue = document.getElementById('fromValue').value;
        const fromUnit = document.getElementById('fromUnit').value;
        const toUnit = document.getElementById('toUnit').value;
        
        if (!fromValue || !fromUnit || !toUnit) {
            this.showToast('Complete a conversion first', 'error');
            return;
        }

        const favorite = {
            id: Date.now().toString(),
            category: this.currentCategory,
            fromUnit: fromUnit,
            toUnit: toUnit,
            equation: `${this.formatUnitName(fromUnit)} → ${this.formatUnitName(toUnit)}`,
            timestamp: new Date().toISOString()
        };

        // Check if already exists
        const exists = this.favorites.some(fav => 
            fav.category === favorite.category && 
            fav.fromUnit === favorite.fromUnit && 
            fav.toUnit === favorite.toUnit
        );

        if (exists) {
            this.showToast('This conversion is already in favorites', 'warning');
            return;
        }

        this.favorites.unshift(favorite);
        localStorage.setItem('favoriteConversions', JSON.stringify(this.favorites));
        this.displayFavorites();
        this.updateFavoriteButton(true);
        this.showToast('Added to favorites!', 'success');
    }

    removeFromFavorites(id) {
        this.favorites = this.favorites.filter(fav => fav.id !== id);
        localStorage.setItem('favoriteConversions', JSON.stringify(this.favorites));
        this.displayFavorites();
        this.showToast('Removed from favorites', 'success');
    }

    useFavorite(favorite) {
        this.selectCategory(favorite.category);
        setTimeout(() => {
            document.getElementById('fromUnit').value = favorite.fromUnit;
            document.getElementById('toUnit').value = favorite.toUnit;
            document.getElementById('fromValue').focus();
            this.showToast('Favorite conversion loaded!', 'success');
        }, 500);
    }

    displayFavorites() {
        const container = document.getElementById('favoritesList');
        
        if (this.favorites.length === 0) {
            container.innerHTML = `
                <div class="empty-favorites">
                    <i class="fas fa-star"></i>
                    <p>No favorites yet. Star conversions to save them here!</p>
                </div>
            `;
            return;
        }
        
        container.innerHTML = this.favorites.map(fav => `
            <div class="favorite-item">
                <div class="favorite-text">
                    <div>${fav.equation}</div>
                    <div class="favorite-category">${fav.category}</div>
                </div>
                <div class="favorite-actions">
                    <button class="use-favorite-btn" onclick="converter.useFavorite(${JSON.stringify(fav).replace(/"/g, '&quot;')})">
                        Use
                    </button>
                    <button class="remove-favorite-btn" onclick="converter.removeFromFavorites('${fav.id}')">
                        Remove
                    </button>
                </div>
            </div>
        `).join('');
    }

    updateFavoriteButton(isFavorite) {
        const btn = document.getElementById('favoriteResult');
        if (!btn) return;
        
        const icon = btn.querySelector('i');
        if (isFavorite) {
            btn.classList.add('active');
            icon.className = 'fas fa-star';
        } else {
            btn.classList.remove('active');
            icon.className = 'far fa-star';
        }
    }

    // ============= FORMULA DISPLAY =============
    
    async loadFormula(fromUnit, toUnit) {
        try {
            const response = await fetch(`/api/formula/${this.currentCategory}/${fromUnit}/${toUnit}`);
            const data = await response.json();
            
            const formulaElement = document.getElementById('conversionFormula');
            if (formulaElement) {
                formulaElement.textContent = data.formula || `Convert ${fromUnit} to ${toUnit}`;
            }
        } catch (error) {
            console.error('Error loading formula:', error);
        }
    }

    showFormula() {
        const modal = document.getElementById('formulaModal');
        const display = document.getElementById('formulaDisplay');
        const formula = document.getElementById('conversionFormula').textContent;
        
        display.textContent = formula;
        modal.classList.add('show');
    }

    hideFormula() {
        const modal = document.getElementById('formulaModal');
        modal.classList.remove('show');
    }

    // ============= PWA FUNCTIONALITY =============
    
    initPWA() {
        // Handle install prompt
        window.addEventListener('beforeinstallprompt', (e) => {
            e.preventDefault();
            this.deferredPrompt = e;
            this.showInstallPrompt();
        });

        // Handle install completion
        window.addEventListener('appinstalled', () => {
            this.showToast('App installed successfully!', 'success');
            this.deferredPrompt = null;
        });
    }

    showInstallPrompt() {
        const prompt = document.createElement('div');
        prompt.className = 'install-prompt';
        prompt.innerHTML = `
            <div class="install-prompt-text">
                <strong>Install Smart Converter</strong><br>
                Get quick access and offline functionality
            </div>
            <button class="install-btn" onclick="converter.installApp()">Install</button>
            <button class="install-close" onclick="this.parentElement.remove()">✕</button>
        `;
        
        document.body.appendChild(prompt);
        setTimeout(() => prompt.classList.add('show'), 100);
    }

    async installApp() {
        if (this.deferredPrompt) {
            this.deferredPrompt.prompt();
            const result = await this.deferredPrompt.userChoice;
            
            if (result.outcome === 'accepted') {
                this.showToast('Installing...', 'success');
            }
            
            this.deferredPrompt = null;
        }
    }

    setupOfflineHandler() {
        window.addEventListener('online', () => {
            this.isOnline = true;
            this.showToast('Connection restored!', 'success');
        });

        window.addEventListener('offline', () => {
            this.isOnline = false;
            this.showToast('You are offline. Some features may be limited.', 'warning');
        });
    }

    // ============= ACCESSIBILITY ENHANCEMENTS =============
    
    initAccessibility() {
        // Add ARIA labels
        this.addAriaLabels();
        
        // Setup keyboard navigation
        this.setupKeyboardNavigation();
        
        // Add screen reader announcements
        this.setupScreenReaderSupport();
    }

    addAriaLabels() {
        const elements = [
            { id: 'fromValue', label: 'Enter value to convert from' },
            { id: 'fromUnit', label: 'Select unit to convert from' },
            { id: 'toUnit', label: 'Select unit to convert to' },
            { id: 'toValue', label: 'Conversion result' },
            { id: 'swapBtn', label: 'Swap from and to units' },
            { id: 'copyResult', label: 'Copy conversion result' },
            { id: 'favoriteResult', label: 'Add conversion to favorites' },
            { id: 'showFormula', label: 'Show conversion formula' }
        ];

        elements.forEach(({ id, label }) => {
            const element = document.getElementById(id);
            if (element) {
                element.setAttribute('aria-label', label);
            }
        });
    }

    setupKeyboardNavigation() {
        // Tab through category buttons
        document.querySelectorAll('.category-btn').forEach((btn, index) => {
            btn.setAttribute('tabindex', index === 0 ? '0' : '-1');
            btn.addEventListener('keydown', (e) => {
                if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                    e.preventDefault();
                    this.navigateCategories(e.key === 'ArrowRight' ? 1 : -1);
                }
            });
        });
    }

    navigateCategories(direction) {
        const buttons = Array.from(document.querySelectorAll('.category-btn'));
        const currentIndex = buttons.findIndex(btn => btn.getAttribute('tabindex') === '0');
        const newIndex = (currentIndex + direction + buttons.length) % buttons.length;
        
        buttons[currentIndex].setAttribute('tabindex', '-1');
        buttons[newIndex].setAttribute('tabindex', '0');
        buttons[newIndex].focus();
    }

    setupScreenReaderSupport() {
        // Create announcement area
        const announcer = document.createElement('div');
        announcer.id = 'screen-reader-announcements';
        announcer.className = 'sr-only';
        announcer.setAttribute('aria-live', 'polite');
        announcer.setAttribute('aria-atomic', 'true');
        document.body.appendChild(announcer);
    }

    announceToScreenReader(message) {
        const announcer = document.getElementById('screen-reader-announcements');
        if (announcer) {
            announcer.textContent = message;
            setTimeout(() => announcer.textContent = '', 1000);
        }
    }

    // ============= EVENT HANDLERS =============
    
    bindEvents() {
        // Category selection
        document.querySelectorAll('.category-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                this.selectCategory(e.target.closest('.category-btn').dataset.category);
            });
        });

        // Theme toggle
        const themeToggle = document.getElementById('themeToggle');
        if (themeToggle) {
            themeToggle.addEventListener('click', () => this.toggleTheme());
        }

        // Input handling with advanced parsing
        const fromValue = document.getElementById('fromValue');
        if (fromValue) {
            fromValue.addEventListener('input', () => {
                clearTimeout(this.conversionTimeout);
                this.conversionTimeout = setTimeout(() => {
                    if (this.userPreferences.autoConvert) {
                        this.performConversion();
                    }
                }, 300);
            });
        }

        // Unit selectors
        ['fromUnit', 'toUnit'].forEach(id => {
            const element = document.getElementById(id);
            if (element) {
                element.addEventListener('change', () => {
                    this.performConversion();
                    this.updateQuickConversions();
                });
            }
        });

        // Precision slider
        const precisionSlider = document.getElementById('precisionSlider');
        if (precisionSlider) {
            precisionSlider.addEventListener('input', (e) => {
                const precision = parseInt(e.target.value);
                this.userPreferences.precision = precision;
                document.getElementById('precisionValue').textContent = precision;
                localStorage.setItem('userPreferences', JSON.stringify(this.userPreferences));
                this.performConversion();
            });
        }

        // Swap button
        const swapBtn = document.getElementById('swapBtn');
        if (swapBtn) {
            swapBtn.addEventListener('click', () => this.swapUnits());
        }

        // Result actions
        const copyResult = document.getElementById('copyResult');
        if (copyResult) {
            copyResult.addEventListener('click', () => this.copyResult());
        }

        const favoriteResult = document.getElementById('favoriteResult');
        if (favoriteResult) {
            favoriteResult.addEventListener('click', () => this.addToFavorites());
        }

        const showFormula = document.getElementById('showFormula');
        if (showFormula) {
            showFormula.addEventListener('click', () => this.showFormula());
        }

        // Modal close
        const closeFormula = document.getElementById('closeFormula');
        if (closeFormula) {
            closeFormula.addEventListener('click', () => this.hideFormula());
        }

        // Batch conversion
        const batchConvertBtn = document.getElementById('batchConvertBtn');
        if (batchConvertBtn) {
            batchConvertBtn.addEventListener('click', () => this.performBatchConversion());
        }

        // Comparison mode
        const comparisonValue = document.getElementById('comparisonValue');
        if (comparisonValue) {
            comparisonValue.addEventListener('input', () => {
                clearTimeout(this.conversionTimeout);
                this.conversionTimeout = setTimeout(() => {
                    const value = this.parseInput(comparisonValue.value);
                    const unit = document.getElementById('comparisonFromUnit').value;
                    if (value && unit) {
                        this.updateComparison(value, unit);
                    }
                }, 500);
            });
        }

        const comparisonFromUnit = document.getElementById('comparisonFromUnit');
        if (comparisonFromUnit) {
            comparisonFromUnit.addEventListener('change', () => {
                const value = this.parseInput(document.getElementById('comparisonValue').value);
                const unit = comparisonFromUnit.value;
                if (value && unit) {
                    this.updateComparison(value, unit);
                }
            });
        }

        // Navigation
        document.querySelectorAll('.nav-link').forEach(link => {
            link.addEventListener('click', (e) => {
                if (link.getAttribute('href').startsWith('#')) {
                    e.preventDefault();
                    const target = document.querySelector(link.getAttribute('href'));
                    if (target) {
                        target.scrollIntoView({ behavior: 'smooth' });
                        this.updateNavActive(link);
                    }
                }
            });
        });

        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            if (e.ctrlKey || e.metaKey) {
                switch(e.key) {
                    case 'Enter':
                        e.preventDefault();
                        this.performConversion();
                        break;
                    case 's':
                        e.preventDefault();
                        this.swapUnits();
                        break;
                    case 'c':
                        if (document.getElementById('resultDisplay').classList.contains('show')) {
                            e.preventDefault();
                            this.copyResult();
                        }
                        break;
                    case 'd':
                        e.preventDefault();
                        this.toggleTheme();
                        break;
                }
            }
            
            if (e.key === 'Escape') {
                this.hideFormula();
                document.getElementById('resultDisplay').classList.remove('show');
            }
        });

        // Quick conversions
        document.addEventListener('click', (e) => {
            if (e.target.closest('.quick-item')) {
                this.useQuickConversion(e.target.closest('.quick-item'));
            }
        });

        // History management
        const clearHistory = document.getElementById('clearHistory');
        if (clearHistory) {
            clearHistory.addEventListener('click', () => this.clearHistory());
        }

        // Modal overlay click to close
        const formulaModal = document.getElementById('formulaModal');
        if (formulaModal) {
            formulaModal.addEventListener('click', (e) => {
                if (e.target === formulaModal) {
                    this.hideFormula();
                }
            });
        }
    }

    // ============= UTILITY METHODS =============
    
    async getUnitsForCategory() {
        try {
            const response = await fetch(`/api/units/${this.currentCategory}`);
            return await response.json();
        } catch (error) {
            console.error('Error fetching units:', error);
            return [];
        }
    }

    copyText(text) {
        if (navigator.clipboard) {
            navigator.clipboard.writeText(text).then(() => {
                this.showToast('Copied to clipboard!', 'success');
            });
        } else {
            this.fallbackCopyText(text);
        }
    }

    handleURLParams() {
        const params = new URLSearchParams(window.location.search);
        const category = params.get('category');
        
        if (category && ['length', 'weight', 'temperature', 'volume', 'area', 'speed', 'energy'].includes(category)) {
            this.selectCategory(category);
        }
    }

    // Include all the existing methods from the original script
    // (selectCategory, getDefaultUnits, updateResultDisplay, swapUnits, copyResult, etc.)
    // ... [Previous methods would continue here] ...

    selectCategory(category) {
        if (category === this.currentCategory) return;
        
        document.querySelectorAll('.category-btn').forEach(btn => {
            btn.classList.remove('active');
        });
        
        document.querySelector(`[data-category="${category}"]`).classList.add('active');
        this.currentCategory = category;
        this.loadUnits();
        this.animateCategoryChange();
        this.announceToScreenReader(`Switched to ${category} conversion`);
    }

    updateResultDisplay(fromValue, fromUnit, toValue, toUnit, preciseValue) {
        const resultEquation = document.getElementById('resultEquation');
        const precisionResult = document.getElementById('precisionResult');
        
        if (resultEquation && precisionResult) {
            const fromUnitFormatted = this.formatUnitName(fromUnit);
            const toUnitFormatted = this.formatUnitName(toUnit);
            
            resultEquation.textContent = `${fromValue} ${fromUnitFormatted} = ${toValue} ${toUnitFormatted}`;
            precisionResult.textContent = `Precise: ${preciseValue.toFixed(8)}`;
        }
    }

    swapUnits() {
        const fromUnit = document.getElementById('fromUnit');
        const toUnit = document.getElementById('toUnit');
        const fromValue = document.getElementById('fromValue');
        const toValue = document.getElementById('toValue');
        
        if (!fromUnit || !toUnit || !fromValue || !toValue) return;
        
        // Swap unit selections
        const tempUnit = fromUnit.value;
        fromUnit.value = toUnit.value;
        toUnit.value = tempUnit;
        
        // Swap values
        const tempValue = fromValue.value;
        fromValue.value = toValue.value;
        toValue.value = tempValue;
        
        // Animate swap button
        const swapBtn = document.getElementById('swapBtn');
        if (swapBtn) {
            swapBtn.style.transform = 'rotate(180deg) scale(1.1)';
            setTimeout(() => {
                swapBtn.style.transform = '';
            }, 300);
        }
        
        this.performConversion();
        this.updateQuickConversions();
        this.announceToScreenReader('Units swapped');
    }

    copyResult() {
        const resultText = document.getElementById('resultEquation')?.textContent;
        if (resultText) {
            this.copyText(resultText);
            this.animateCopyButton();
        }
    }

    animateCopyButton() {
        const copyBtn = document.getElementById('copyResult');
        if (copyBtn) {
            copyBtn.style.transform = 'scale(1.2)';
            copyBtn.innerHTML = '<i class="fas fa-check"></i>';
            
            setTimeout(() => {
                copyBtn.style.transform = '';
                copyBtn.innerHTML = '<i class="fas fa-copy"></i>';
            }, 1000);
        }
    }

    addToHistory(fromValue, fromUnit, toValue, toUnit) {
        const historyItem = {
            from: `${fromValue} ${this.formatUnitName(fromUnit)}`,
            to: `${toValue} ${this.formatUnitName(toUnit)}`,
            category: this.currentCategory,
            timestamp: new Date().toISOString(),
            equation: `${fromValue} ${this.formatUnitName(fromUnit)} = ${toValue} ${this.formatUnitName(toUnit)}`
        };
        
        this.history.unshift(historyItem);
        
        if (this.history.length > 50) {
            this.history = this.history.slice(0, 50);
        }
        
        localStorage.setItem('conversionHistory', JSON.stringify(this.history));
        this.displayHistory();
    }

    displayHistory() {
        const historyList = document.getElementById('historyList');
        if (!historyList) return;
        
        if (this.history.length === 0) {
            historyList.innerHTML = `
                <div class="empty-history">
                    <i class="fas fa-clock"></i>
                    <p>No conversions yet. Start converting to see your history!</p>
                </div>
            `;
            return;
        }
        
        historyList.innerHTML = this.history.map((item, index) => `
            <div class="history-item" style="animation-delay: ${index * 50}ms;">
                <div class="history-text">
                    <div>${item.equation}</div>
                    <div class="history-time">${this.formatTime(item.timestamp)}</div>
                </div>
                <button class="copy-btn" onclick="converter.copyText('${item.equation}')">
                    <i class="fas fa-copy"></i>
                </button>
            </div>
        `).join('');
    }

    clearHistory() {
        if (confirm('Are you sure you want to clear all conversion history?')) {
            this.history = [];
            localStorage.removeItem('conversionHistory');
            this.displayHistory();
            this.showToast('History cleared!', 'success');
        }
    }

    formatTime(timestamp) {
        const now = new Date();
        const date = new Date(timestamp);
        const diffMs = now - date;
        const diffMins = Math.floor(diffMs / 60000);
        const diffHours = Math.floor(diffMs / 3600000);
        const diffDays = Math.floor(diffMs / 86400000);
        
        if (diffMins < 1) return 'Just now';
        if (diffMins < 60) return `${diffMins}m ago`;
        if (diffHours < 24) return `${diffHours}h ago`;
        if (diffDays < 7) return `${diffDays}d ago`;
        return date.toLocaleDateString();
    }

    updateQuickConversions() {
        const quickGrid = document.getElementById('quickGrid');
        if (!quickGrid) return;
        
        const quickConversions = this.getQuickConversions();
        
        quickGrid.innerHTML = quickConversions.map(conversion => `
            <div class="quick-item" data-from="${conversion.from}" data-to="${conversion.to}" data-value="1">
                1 ${this.formatUnitName(conversion.from)} = ${conversion.result} ${this.formatUnitName(conversion.to)}
            </div>
        `).join('');
    }

    getQuickConversions() {
        const conversions = {
            'length': [
                { from: 'meter', to: 'foot', result: '3.28' },
                { from: 'kilometer', to: 'mile', result: '0.62' },
                { from: 'inch', to: 'centimeter', result: '2.54' },
                { from: 'yard', to: 'meter', result: '0.91' }
            ],
            'weight': [
                { from: 'kilogram', to: 'pound', result: '2.20' },
                { from: 'gram', to: 'ounce', result: '0.035' },
                { from: 'pound', to: 'kilogram', result: '0.45' },
                { from: 'ton', to: 'pound', result: '2204.62' }
            ],
            'temperature': [
                { from: 'celsius', to: 'fahrenheit', result: '32°F + (°C × 1.8)' },
                { from: 'fahrenheit', to: 'celsius', result: '(°F - 32) ÷ 1.8' },
                { from: 'celsius', to: 'kelvin', result: '°C + 273.15' },
                { from: 'kelvin', to: 'celsius', result: 'K - 273.15' }
            ],
            'volume': [
                { from: 'liter', to: 'gallon', result: '0.26' },
                { from: 'milliliter', to: 'fluid_ounce', result: '0.034' },
                { from: 'gallon', to: 'liter', result: '3.79' },
                { from: 'cup', to: 'milliliter', result: '236.59' }
            ],
            'area': [
                { from: 'square_meter', to: 'square_foot', result: '10.76' },
                { from: 'acre', to: 'square_meter', result: '4047' },
                { from: 'hectare', to: 'acre', result: '2.47' },
                { from: 'square_kilometer', to: 'acre', result: '247.11' }
            ],
            'speed': [
                { from: 'meter_per_second', to: 'kilometer_per_hour', result: '3.6' },
                { from: 'mile_per_hour', to: 'kilometer_per_hour', result: '1.61' },
                { from: 'knot', to: 'mile_per_hour', result: '1.15' },
                { from: 'mach', to: 'mile_per_hour', result: '767' }
            ],
            'energy': [
                { from: 'joule', to: 'calorie', result: '0.24' },
                { from: 'kilowatt_hour', to: 'joule', result: '3,600,000' },
                { from: 'calorie', to: 'joule', result: '4.18' },
                { from: 'british_thermal_unit', to: 'joule', result: '1055' }
            ]
        };
        
        return conversions[this.currentCategory] || [];
    }

    useQuickConversion(quickItem) {
        const fromValue = quickItem.dataset.value;
        const fromUnit = quickItem.dataset.from;
        const toUnit = quickItem.dataset.to;
        
        document.getElementById('fromValue').value = fromValue;
        document.getElementById('fromUnit').value = fromUnit;
        document.getElementById('toUnit').value = toUnit;
        
        this.performConversion();
        
        quickItem.style.transform = 'scale(1.05)';
        quickItem.style.background = 'rgba(255, 255, 255, 0.2)';
        setTimeout(() => {
            quickItem.style.transform = '';
            quickItem.style.background = '';
        }, 200);
    }

    showToast(message, type = 'success') {
        const toastContainer = document.getElementById('toastContainer');
        if (!toastContainer) return;
        
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        
        const icon = type === 'success' ? 'fa-check-circle' : 
                    type === 'error' ? 'fa-exclamation-circle' : 'fa-info-circle';
        
        toast.innerHTML = `
            <i class="fas ${icon}"></i>
            <span>${message}</span>
        `;
        
        toastContainer.appendChild(toast);
        
        setTimeout(() => toast.classList.add('show'), 10);
        
        setTimeout(() => {
            toast.classList.remove('show');
            setTimeout(() => {
                if (toastContainer.contains(toast)) {
                    toastContainer.removeChild(toast);
                }
            }, 300);
        }, 3000);
        
        this.announceToScreenReader(message);
    }

    showLoading(show) {
        const loadingOverlay = document.getElementById('loadingOverlay');
        if (loadingOverlay) {
            if (show) {
                loadingOverlay.classList.add('show');
            } else {
                loadingOverlay.classList.remove('show');
            }
        }
    }

    animateCategoryChange() {
        const converterCard = document.querySelector('.converter-card');
        if (converterCard) {
            converterCard.style.transform = 'translateY(10px)';
            converterCard.style.opacity = '0.8';
            
            setTimeout(() => {
                converterCard.style.transform = '';
                converterCard.style.opacity = '';
            }, 300);
        }
    }

    updateNavActive(activeLink) {
        document.querySelectorAll('.nav-link').forEach(link => {
            link.classList.remove('active');
        });
        activeLink.classList.add('active');
    }

    getDefaultUnits() {
        const defaults = {
            'length': { from: 'meter', to: 'foot' },
            'weight': { from: 'kilogram', to: 'pound' },
            'temperature': { from: 'celsius', to: 'fahrenheit' },
            'volume': { from: 'liter', to: 'gallon' },
            'area': { from: 'square_meter', to: 'square_foot' },
            'speed': { from: 'meter_per_second', to: 'kilometer_per_hour' },
            'energy': { from: 'joule', to: 'calorie' }
        };
        
        return defaults[this.currentCategory] || { from: null, to: null };
    }

    fallbackCopyText(text) {
        const textArea = document.createElement('textarea');
        textArea.value = text;
        document.body.appendChild(textArea);
        textArea.select();
        try {
            document.execCommand('copy');
            this.showToast('Copied to clipboard!', 'success');
        } catch (err) {
            this.showToast('Failed to copy', 'error');
        }
        document.body.removeChild(textArea);
    }

    addWelcomeAnimation() {
        document.querySelectorAll('.category-btn').forEach((btn, index) => {
            btn.style.animationDelay = `${index * 100}ms`;
            btn.style.animation = 'slideUp 0.6s ease-out forwards';
        });
        
        setTimeout(() => {
            this.showToast('Welcome to Smart Converter! 🚀', 'success');
        }, 1000);
    }
}

// Initialize the enhanced converter when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.converter = new AdvancedSmartConverter();
});

// Enhanced keyboard shortcuts and Easter eggs
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        const modal = document.getElementById('formulaModal');
        if (modal && modal.classList.contains('show')) {
            modal.classList.remove('show');
        }
        
        const resultDisplay = document.getElementById('resultDisplay');
        if (resultDisplay) {
            resultDisplay.classList.remove('show');
        }
        
        const fromValue = document.getElementById('fromValue');
        const toValue = document.getElementById('toValue');
        if (fromValue && toValue) {
            fromValue.value = '';
            toValue.value = '';
        }
    }
    
    if (e.key === 'Tab' && e.ctrlKey) {
        e.preventDefault();
        const categories = ['length', 'weight', 'temperature', 'volume', 'area', 'speed', 'energy'];
        const currentIndex = categories.indexOf(window.converter.currentCategory);
        const nextIndex = (currentIndex + 1) % categories.length;
        window.converter.selectCategory(categories[nextIndex]);
    }
});

// Enhanced Konami code with more features
let konamiSequence = [];
const konamiCode = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'KeyB', 'KeyA'];

document.addEventListener('keydown', (e) => {
    konamiSequence.push(e.code);
    if (konamiSequence.length > konamiCode.length) {
        konamiSequence.shift();
    }
    
    if (JSON.stringify(konamiSequence) === JSON.stringify(konamiCode)) {
        window.converter.showToast('🎉 Konami Code activated! Developer mode enabled!', 'success');
        
        // Enable developer features
        document.body.style.filter = 'hue-rotate(180deg)';
        localStorage.setItem('devMode', 'true');
        
        // Add some fun effects
        document.querySelectorAll('.floating-shapes .shape').forEach(shape => {
            shape.style.animationDuration = '5s';
            shape.style.filter = 'blur(5px)';
        });
        
        setTimeout(() => {
            document.body.style.filter = '';
            document.querySelectorAll('.floating-shapes .shape').forEach(shape => {
                shape.style.animationDuration = '';
                shape.style.filter = '';
            });
        }, 5000);
        
        konamiSequence = [];
    }
});

// Add smooth scroll behavior
document.documentElement.style.scrollBehavior = 'smooth';

console.log('🚀 Smart Unit Converter - Advanced Edition Loaded Successfully!'); 