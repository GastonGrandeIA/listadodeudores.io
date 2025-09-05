import os
import logging
import json
from datetime import datetime, date
from flask import Flask, render_template, request, jsonify, make_response
import requests
import pandas as pd
from io import StringIO

# Configure logging
logging.basicConfig(level=logging.DEBUG)

app = Flask(__name__)
app.secret_key = os.environ.get("SESSION_SECRET", "fallback-secret-key")

# n8n webhook URLs from environment variables
N8N_DATA_WEBHOOK = os.getenv("N8N_DATA_WEBHOOK", "https://8701a9311abe.ngrok-free.app/webhook-test/crear-clientes")
N8N_FILTER_WEBHOOK = os.getenv("N8N_FILTER_WEBHOOK", "https://8701a9311abe.ngrok-free.app/webhook-test/buscar-clientes")
N8N_REMINDER_WEBHOOK = os.getenv("N8N_REMINDER_WEBHOOK", "https://default-webhook-url.com/reminder")
N8N_SHEET_DATA_WEBHOOK = os.getenv("N8N_SHEET_DATA_WEBHOOK", "https://8701a9311abe.ngrok-free.app/webhook-test/buscar-clientes")

# Predefined client list for dropdown
PREDEFINED_CLIENTS = [
    "Juan Pérez",
    "María González",
    "Carlos Rodríguez",
    "Ana Martínez",
    "Luis García",
    "Carmen López",
    "José Hernández",
    "Isabel Sánchez",
    "Miguel Torres",
    "Lucía Morales"
]

@app.route('/')
def index():
    """Render the main application page"""
    return render_template('index.html', clients=PREDEFINED_CLIENTS)

@app.route('/api/submit-call-data', methods=['POST'])
def submit_call_data():
    """Submit call data to n8n webhook"""
    try:
        data = request.get_json()
        
        # Validate required fields
        if not data.get('fecha') or not data.get('cliente') or not data.get('email') or not data.get('telefono') or not data.get('llamadas'):
            return jsonify({'success': False, 'error': 'Todos los campos son obligatorios'}), 400
        
        # Prepare data for webhook
        webhook_data = {
            'fecha': data['fecha'],
            'cliente': data['cliente'],
            'email': data['email'],
            'telefono': data['telefono'],
            'cantidad_llamadas': int(data['llamadas']),
            'timestamp': datetime.now().isoformat()
        }
        
        # Send to n8n webhook
        response = requests.post(N8N_DATA_WEBHOOK, json=webhook_data, timeout=30)
        
        if response.status_code == 200:
            return jsonify({'success': True, 'message': 'Datos enviados correctamente'})
        else:
            app.logger.error(f"Error en webhook: {response.status_code} - {response.text}")
            return jsonify({'success': False, 'error': 'Error al enviar datos al webhook'}), 500
            
    except requests.exceptions.RequestException as e:
        app.logger.error(f"Error de conexión con webhook: {str(e)}")
        return jsonify({'success': False, 'error': 'Error de conexión con el servidor'}), 500
    except Exception as e:
        app.logger.error(f"Error inesperado: {str(e)}")
        return jsonify({'success': False, 'error': 'Error interno del servidor'}), 500

@app.route('/api/submit-filter-data', methods=['POST'])
def submit_filter_data():
    """Submit filter data to n8n webhook and get results directly from the same webhook"""
    try:
        data = request.get_json()
        
        # Prepare filter data for webhook - use field names without spaces for n8n compatibility
        filter_data = {
            'desde_fecha': data.get('desde_fecha'),
            'hasta_fecha': data.get('hasta_fecha'),
            'cliente': data.get('cliente', ''),
            'timestamp': datetime.now().isoformat()
        }
        
        # Send to n8n filter webhook and get the filtered data directly from it
        response = requests.post(N8N_FILTER_WEBHOOK, json=filter_data, timeout=30)
        
        if response.status_code == 200:
            try:
                # Get the filtered data directly from the webhook response
                webhook_data = response.json()
                
                # Check if response is an array (direct data) or object with 'data' property
                if isinstance(webhook_data, list):
                    data = webhook_data
                else:
                    data = webhook_data.get('data', [])
                
                return jsonify({
                    'success': True, 
                    'data': data,
                    'message': 'Datos filtrados obtenidos correctamente'
                })
            except ValueError as json_error:
                app.logger.error(f"Error parsing JSON response from webhook: {json_error}")
                app.logger.error(f"Response text: {response.text}")
                return jsonify({'success': False, 'error': 'Error al procesar respuesta del webhook'}), 500
        else:
            app.logger.error(f"Error en webhook de filtros: {response.status_code} - {response.text}")
            return jsonify({'success': False, 'error': 'Error al procesar filtros'}), 500
            
    except requests.exceptions.RequestException as e:
        app.logger.error(f"Error de conexión: {str(e)}")
        return jsonify({'success': False, 'error': 'Error de conexión con el servidor'}), 500
    except Exception as e:
        app.logger.error(f"Error inesperado: {str(e)}")
        return jsonify({'success': False, 'error': 'Error interno del servidor'}), 500

@app.route('/api/send-reminder', methods=['POST'])
def send_reminder():
    """Send reminder for specific client to n8n webhook"""
    try:
        data = request.get_json()
        
        # Validate required client data
        required_fields = ['fecha', 'cliente', 'email', 'telefono', 'cantidad_llamadas']
        if not all(field in data for field in required_fields):
            return jsonify({'success': False, 'error': 'Faltan datos del cliente'}), 400
        
        # Send to n8n reminder webhook
        response = requests.post(N8N_REMINDER_WEBHOOK, json=data, timeout=30)
        
        if response.status_code == 200:
            return jsonify({'success': True, 'message': 'Recordatorio enviado correctamente'})
        else:
            app.logger.error(f"Error en webhook de recordatorio: {response.status_code}")
            return jsonify({'success': False, 'error': 'Error al enviar recordatorio'}), 500
            
    except requests.exceptions.RequestException as e:
        app.logger.error(f"Error de conexión: {str(e)}")
        return jsonify({'success': False, 'error': 'Error de conexión con el servidor'}), 500
    except Exception as e:
        app.logger.error(f"Error inesperado: {str(e)}")
        return jsonify({'success': False, 'error': 'Error interno del servidor'}), 500

@app.route('/api/export-excel')
def export_excel():
    """Export filtered data to Excel - gets data from the same filter webhook"""
    try:
        # Send an empty filter request to get all data for export
        filter_data = {
            'desde_fecha': '',
            'hasta_fecha': '',
            'cliente': '',
            'timestamp': datetime.now().isoformat(),
            'export': True  # Flag to indicate this is for export
        }
        
        # Get data from filter webhook
        response = requests.post(N8N_FILTER_WEBHOOK, json=filter_data, timeout=30)
        
        if response.status_code == 200:
            try:
                webhook_data = response.json()
                
                # Check if response is an array (direct data) or object with 'data' property
                if isinstance(webhook_data, list):
                    data = webhook_data
                else:
                    data = webhook_data.get('data', [])
                
                if not data:
                    return jsonify({'success': False, 'error': 'No hay datos para exportar'}), 404
                
                # Convert to DataFrame and then to Excel
                df = pd.DataFrame(data)
                
                # Ensure proper column names in Spanish - map the actual webhook column names
                column_mapping = {
                    'Fecha': 'Fecha',
                    'Nombre': 'Cliente',
                    'E-Mail': 'Email', 
                    'Teléfono': 'Teléfono',
                    'Cant. Llamadas': 'Cantidad Llamadas'
                }
                
                df.rename(columns=column_mapping, inplace=True)
                
                # Remove row_number column if it exists
                if 'row_number' in df.columns:
                    df = df.drop('row_number', axis=1)
                
                # Create Excel file in memory
                from io import BytesIO
                output = BytesIO()
                
                # Create Excel writer with proper buffer handling
                writer = pd.ExcelWriter(output, engine='openpyxl')
                df.to_excel(writer, sheet_name='Llamadas Clientes', index=False)
                
                # Get the workbook and worksheet for formatting
                workbook = writer.book
                worksheet = writer.sheets['Llamadas Clientes']
                
                # Format headers
                from openpyxl.styles import Font, PatternFill, Alignment
                header_font = Font(bold=True, color='FFFFFF')
                header_fill = PatternFill(start_color='159947', end_color='159947', fill_type='solid')
                
                for cell in worksheet[1]:
                    cell.font = header_font
                    cell.fill = header_fill
                    cell.alignment = Alignment(horizontal='center')
                
                # Auto-adjust column widths
                for column in worksheet.columns:
                    max_length = 0
                    column = [cell for cell in column]
                    for cell in column:
                        try:
                            if len(str(cell.value)) > max_length:
                                max_length = len(str(cell.value))
                        except:
                            pass
                    adjusted_width = min(max_length + 2, 50)
                    worksheet.column_dimensions[column[0].column_letter].width = adjusted_width
                
                # Save and close the writer
                writer.close()
                
                excel_data = output.getvalue()
                
                # Create response
                response = make_response(excel_data)
                response.headers['Content-Type'] = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
                response.headers['Content-Disposition'] = f'attachment; filename=llamadas_clientes_{datetime.now().strftime("%Y%m%d_%H%M%S")}.xlsx'
                
                return response
            except ValueError as json_error:
                app.logger.error(f"Error parsing JSON response from webhook for Excel export: {json_error}")
                return jsonify({'success': False, 'error': 'Error al procesar respuesta del webhook'}), 500
        else:
            app.logger.error(f"Error al obtener datos para exportar: {response.status_code} - {response.text}")
            return jsonify({'success': False, 'error': 'Error al obtener datos para exportación'}), 500
            
    except requests.exceptions.RequestException as e:
        app.logger.error(f"Error de conexión: {str(e)}")
        return jsonify({'success': False, 'error': 'Error de conexión con el servidor'}), 500
    except Exception as e:
        app.logger.error(f"Error inesperado: {str(e)}")
        return jsonify({'success': False, 'error': 'Error interno del servidor'}), 500

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)
