from flask import Flask, render_template, request, jsonify
import json

app = Flask(__name__)

# Unit conversion data
CONVERSIONS = {
    'length': {
        'meter': 1.0,
        'kilometer': 0.001,
        'centimeter': 100.0,
        'millimeter': 1000.0,
        'inch': 39.3701,
        'foot': 3.28084,
        'yard': 1.09361,
        'mile': 0.000621371
    },
    'weight': {
        'kilogram': 1.0,
        'gram': 1000.0,
        'pound': 2.20462,
        'ounce': 35.274,
        'ton': 0.001,
        'stone': 0.157473
    },
    'temperature': {
        # Special handling needed for temperature
    },
    'volume': {
        'liter': 1.0,
        'milliliter': 1000.0,
        'gallon': 0.264172,
        'quart': 1.05669,
        'pint': 2.11338,
        'cup': 4.22675,
        'fluid_ounce': 33.814
    },
    'area': {
        'square_meter': 1.0,
        'square_kilometer': 0.000001,
        'square_centimeter': 10000.0,
        'square_inch': 1550.0,
        'square_foot': 10.7639,
        'square_yard': 1.19599,
        'acre': 0.000247105,
        'hectare': 0.0001
    },
    'speed': {
        'meter_per_second': 1.0,
        'kilometer_per_hour': 3.6,
        'mile_per_hour': 2.23694,
        'foot_per_second': 3.28084,
        'knot': 1.94384,
        'mach': 0.00293856  # At sea level, 15°C
    },
    'energy': {
        'joule': 1.0,
        'kilojoule': 0.001,
        'calorie': 0.239006,
        'kilocalorie': 0.000239006,
        'british_thermal_unit': 0.000947817,
        'kilowatt_hour': 2.77778e-7,
        'watt_hour': 0.000277778,
        'foot_pound': 0.737562
    }
}

def convert_temperature(value, from_unit, to_unit):
    """Special function for temperature conversion"""
    # Convert to Celsius first
    if from_unit == 'fahrenheit':
        celsius = (value - 32) * 5/9
    elif from_unit == 'kelvin':
        celsius = value - 273.15
    else:  # celsius
        celsius = value
    
    # Convert from Celsius to target
    if to_unit == 'fahrenheit':
        return celsius * 9/5 + 32
    elif to_unit == 'kelvin':
        return celsius + 273.15
    else:  # celsius
        return celsius

def convert_units(value, category, from_unit, to_unit):
    """Convert between units in the same category"""
    if category == 'temperature':
        return convert_temperature(value, from_unit, to_unit)
    
    if category not in CONVERSIONS:
        raise ValueError(f"Category {category} not supported")
    
    category_data = CONVERSIONS[category]
    
    if from_unit not in category_data or to_unit not in category_data:
        raise ValueError(f"Unit not found in {category}")
    
    # Convert to base unit, then to target unit
    base_value = value / category_data[from_unit]
    result = base_value * category_data[to_unit]
    
    return result

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/convert', methods=['POST'])
def api_convert():
    try:
        data = request.get_json()
        value = float(data['value'])
        category = data['category']
        from_unit = data['from_unit']
        to_unit = data['to_unit']
        
        result = convert_units(value, category, from_unit, to_unit)
        
        return jsonify({
            'success': True,
            'result': round(result, 8),
            'formatted_result': f"{result:.6f}".rstrip('0').rstrip('.')
        })
    
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 400

@app.route('/api/units/<category>')
def get_units(category):
    """Get available units for a category"""
    if category == 'temperature':
        units = ['celsius', 'fahrenheit', 'kelvin']
    else:
        units = list(CONVERSIONS.get(category, {}).keys())
    
    return jsonify(units)

@app.route('/api/formula/<category>/<from_unit>/<to_unit>')
def get_conversion_formula(category, from_unit, to_unit):
    """Get the conversion formula/explanation"""
    formulas = {
        'temperature': {
            'celsius-fahrenheit': '°F = (°C × 9/5) + 32',
            'fahrenheit-celsius': '°C = (°F - 32) × 5/9',
            'celsius-kelvin': 'K = °C + 273.15',
            'kelvin-celsius': '°C = K - 273.15',
            'fahrenheit-kelvin': 'K = (°F + 459.67) × 5/9',
            'kelvin-fahrenheit': '°F = (K × 9/5) - 459.67'
        },
        'length': {
            'meter-foot': '1 meter = 3.28084 feet',
            'foot-meter': '1 foot = 0.3048 meters',
            'mile-kilometer': '1 mile = 1.60934 kilometers',
            'kilometer-mile': '1 kilometer = 0.621371 miles'
        },
        'weight': {
            'kilogram-pound': '1 kilogram = 2.20462 pounds',
            'pound-kilogram': '1 pound = 0.453592 kilograms'
        },
        'speed': {
            'meter_per_second-kilometer_per_hour': '1 m/s = 3.6 km/h',
            'mile_per_hour-kilometer_per_hour': '1 mph = 1.60934 km/h',
            'knot-mile_per_hour': '1 knot = 1.15078 mph'
        },
        'energy': {
            'joule-calorie': '1 joule = 0.239006 calories',
            'kilowatt_hour-joule': '1 kWh = 3,600,000 joules',
            'calorie-joule': '1 calorie = 4.184 joules'
        }
    }
    
    key = f"{from_unit}-{to_unit}"
    category_formulas = formulas.get(category, {})
    formula = category_formulas.get(key, f"Convert {from_unit} to {to_unit}")
    
    return jsonify({'formula': formula})

@app.route('/api/batch-convert', methods=['POST'])
def batch_convert():
    """Convert multiple values at once"""
    try:
        data = request.get_json()
        values = data['values']  # List of values
        category = data['category']
        from_unit = data['from_unit']
        to_unit = data['to_unit']
        
        results = []
        for value in values:
            result = convert_units(float(value), category, from_unit, to_unit)
            results.append({
                'input': value,
                'result': round(result, 8),
                'formatted_result': f"{result:.6f}".rstrip('0').rstrip('.')
            })
        
        return jsonify({
            'success': True,
            'results': results
        })
    
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 400

if __name__ == '__main__':
    import os
    port = int(os.environ.get('PORT', 5000))
    host = os.environ.get('HOST', '0.0.0.0')
    debug = os.environ.get('FLASK_DEBUG', 'False').lower() == 'true'
    app.run(debug=debug, host=host, port=port) 