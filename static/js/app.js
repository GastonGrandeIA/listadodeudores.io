// App.js - Gestión de Llamadas de Ventas
class LlamadasApp {
    constructor() {
        this.chart = null;
        this.currentData = [];
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.setDefaultDates();
    }

    setupEventListeners() {
        // Carga de datos form
        document.getElementById('carga-form').addEventListener('submit', (e) => {
            this.handleCargaSubmit(e);
        });

        // Filtros form
        document.getElementById('filtros-form').addEventListener('submit', (e) => {
            this.handleFiltrosSubmit(e);
        });

        // Export Excel button
        document.getElementById('export-excel-btn').addEventListener('click', () => {
            this.handleExportExcel();
        });

        // Custom client buttons
        document.getElementById('cliente-personalizado-btn').addEventListener('click', () => {
            this.toggleCustomClient('carga');
        });


        // Tab change events
        document.querySelectorAll('[data-bs-toggle="tab"]').forEach(tab => {
            tab.addEventListener('shown.bs.tab', (e) => {
                if (e.target.id === 'filtros-tab') {
                    this.refreshVisualization();
                }
            });
        });
    }

    setDefaultDates() {
        const today = new Date().toISOString().split('T')[0];
        
        // Set default date for carga form
        document.getElementById('fecha-carga').value = today;
        
        // Set default dates for filter form
        document.getElementById('desde-fecha').value = today;
        document.getElementById('hasta-fecha').value = today;
    }

    toggleCustomClient(type) {
        const select = document.getElementById(`cliente-${type}-select`);
        const customInput = document.getElementById(`cliente-${type}-custom`);
        const button = document.getElementById(`cliente-${type === 'carga' ? 'personalizado' : 'filtro-personalizado'}-btn`);

        if (customInput.classList.contains('d-none')) {
            customInput.classList.remove('d-none');
            select.classList.add('d-none');
            button.textContent = 'Lista';
            customInput.focus();
        } else {
            customInput.classList.add('d-none');
            select.classList.remove('d-none');
            button.textContent = 'Personalizado';
            customInput.value = '';
        }
    }

    async handleCargaSubmit(e) {
        e.preventDefault();
        
        const form = e.target;
        const submitBtn = form.querySelector('button[type="submit"]');
        const messageDiv = document.getElementById('carga-message');

        try {
            // Get form data
            const fecha = document.getElementById('fecha-carga').value;
            const clienteSelect = document.getElementById('cliente-carga-select');
            const clienteCustom = document.getElementById('cliente-carga-custom');
            const cliente = clienteCustom.classList.contains('d-none') ? 
                           clienteSelect.value : clienteCustom.value;
            const email = document.getElementById('email-cliente').value;
            const telefono = document.getElementById('telefono-cliente').value;
            const llamadas = document.getElementById('llamadas-cantidad').value;

            // Validate
            if (!fecha || !cliente || !email || !telefono || !llamadas) {
                this.showMessage(messageDiv, 'Todos los campos son obligatorios', 'danger');
                return;
            }

            // Validate email format
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(email)) {
                this.showMessage(messageDiv, 'Por favor ingrese un email válido', 'danger');
                return;
            }

            // Validate phone format (basic validation for numbers, spaces, dashes, parentheses)
            const phoneRegex = /^[\d\-\+\s\(\)]{7,15}$/;
            if (!phoneRegex.test(telefono)) {
                this.showMessage(messageDiv, 'Por favor ingrese un teléfono válido (7-15 dígitos)', 'danger');
                return;
            }

            if (parseInt(llamadas) <= 0) {
                this.showMessage(messageDiv, 'La cantidad de llamadas debe ser mayor a 0', 'danger');
                return;
            }

            // Show loading state
            submitBtn.disabled = true;
            submitBtn.textContent = 'Enviando...';

            // Send data
            const response = await fetch('/api/submit-call-data', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    fecha: fecha,
                    cliente: cliente,
                    email: email,
                    telefono: telefono,
                    llamadas: llamadas
                })
            });

            const result = await response.json();

            if (result.success) {
                this.showMessage(messageDiv, result.message, 'success');
                form.reset();
                this.setDefaultDates();
            } else {
                this.showMessage(messageDiv, result.error, 'danger');
            }

        } catch (error) {
            console.error('Error al enviar datos:', error);
            this.showMessage(messageDiv, 'Error de conexión. Intente nuevamente.', 'danger');
        } finally {
            submitBtn.disabled = false;
            submitBtn.textContent = 'Registrar Llamadas';
        }
    }

    async handleFiltrosSubmit(e) {
        e.preventDefault();
        
        const form = e.target;
        const submitBtn = form.querySelector('button[type="submit"]');
        const messageDiv = document.getElementById('filtros-message');

        try {
            // Get filter data
            const desdeDate = document.getElementById('desde-fecha').value;
            const hastaDate = document.getElementById('hasta-fecha').value;
            const clienteSelect = document.getElementById('cliente-filtro-select');
            const cliente = clienteSelect.value;

            // Show loading state
            submitBtn.disabled = true;
            submitBtn.textContent = 'Aplicando...';

            // Send filter data
            const response = await fetch('/api/submit-filter-data', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    desde_fecha: desdeDate,
                    hasta_fecha: hastaDate,
                    cliente: cliente
                })
            });

            const result = await response.json();

            if (result.success) {
                this.currentData = result.data;
                this.showMessage(messageDiv, result.message, 'success');
                this.updateVisualization(result.data);
            } else {
                this.showMessage(messageDiv, result.error, 'danger');
            }

        } catch (error) {
            console.error('Error al aplicar filtros:', error);
            this.showMessage(messageDiv, 'Error de conexión. Intente nuevamente.', 'danger');
        } finally {
            submitBtn.disabled = false;
            submitBtn.textContent = 'Aplicar Filtros';
        }
    }

    async handleExportExcel() {
        const button = document.getElementById('export-excel-btn');
        const originalText = button.textContent;

        try {
            button.disabled = true;
            button.textContent = 'Exportando...';

            // Check if we have current data to export
            if (!this.currentData || this.currentData.length === 0) {
                this.showMessage(document.getElementById('filtros-message'), 
                               'No hay datos para exportar. Primero aplique filtros.', 'warning');
                return;
            }

            // Send current table data to backend for Excel export
            const response = await fetch('/api/export-excel', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    data: this.currentData
                })
            });

            if (response.ok) {
                const blob = await response.blob();
                const url = window.URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.style.display = 'none';
                a.href = url;
                a.download = `llamadas_clientes_${new Date().toISOString().split('T')[0]}.xlsx`;
                document.body.appendChild(a);
                a.click();
                window.URL.revokeObjectURL(url);
                document.body.removeChild(a);
                
                this.showMessage(document.getElementById('filtros-message'), 
                               'Archivo Excel descargado exitosamente', 'success');
            } else {
                const result = await response.json();
                this.showMessage(document.getElementById('filtros-message'), 
                               result.error || 'Error al exportar Excel', 'danger');
            }

        } catch (error) {
            console.error('Error al exportar Excel:', error);
            this.showMessage(document.getElementById('filtros-message'), 
                           'Error de conexión al exportar Excel', 'danger');
        } finally {
            button.disabled = false;
            button.textContent = originalText;
        }
    }

    updateVisualization(data) {
        this.updateChart(data);
        this.updateTable(data);
    }

    updateChart(data) {
        const chartContainer = document.getElementById('llamadas-chart');
        const noDataDiv = document.getElementById('chart-no-data');

        if (!data || data.length === 0) {
            chartContainer.style.display = 'none';
            noDataDiv.classList.remove('d-none');
            if (this.chart) {
                this.chart.destroy();
                this.chart = null;
            }
            return;
        }

        chartContainer.style.display = 'block';
        noDataDiv.classList.add('d-none');

        // Aggregate data by client
        const clientData = {};
        data.forEach(item => {
            const cliente = item.cliente || item.Nombre || item['Nombre del Cliente'] || 'Sin nombre';
            const llamadas = parseInt(item.cantidad_llamadas || item['Cant. Llamadas'] || item['Cantidad Llamadas'] || 0);
            
            if (clientData[cliente]) {
                clientData[cliente] += llamadas;
            } else {
                clientData[cliente] = llamadas;
            }
        });

        // Sort by call count and take top 10
        const sortedClients = Object.entries(clientData)
            .sort(([,a], [,b]) => b - a)
            .slice(0, 10);

        const labels = sortedClients.map(([cliente]) => cliente);
        const values = sortedClients.map(([, llamadas]) => llamadas);

        // Destroy existing chart
        if (this.chart) {
            this.chart.destroy();
        }

        // Create new chart
        const ctx = chartContainer.getContext('2d');
        this.chart = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Cantidad de Llamadas',
                    data: values,
                    backgroundColor: '#159947',
                    borderColor: '#0f7535',
                    borderWidth: 1
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: false
                    },
                    title: {
                        display: true,
                        text: 'Top 10 Clientes por Cantidad de Llamadas',
                        font: {
                            family: 'Montserrat',
                            size: 16,
                            weight: 'bold'
                        },
                        color: '#333333'
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            stepSize: 1
                        },
                        title: {
                            display: true,
                            text: 'Cantidad de Llamadas',
                            font: {
                                family: 'Roboto',
                                size: 12
                            }
                        }
                    },
                    x: {
                        ticks: {
                            maxRotation: 45,
                            minRotation: 0
                        },
                        title: {
                            display: true,
                            text: 'Clientes',
                            font: {
                                family: 'Roboto',
                                size: 12
                            }
                        }
                    }
                }
            }
        });
    }

    updateTable(data) {
        const tableBody = document.getElementById('clientes-table-body');
        const noDataRow = document.getElementById('table-no-data');

        if (!data || data.length === 0) {
            noDataRow.style.display = 'table-row';
            // Remove any existing data rows
            const dataRows = tableBody.querySelectorAll('tr:not(#table-no-data)');
            dataRows.forEach(row => row.remove());
            return;
        }

        noDataRow.style.display = 'none';

        // Clear existing data rows
        const dataRows = tableBody.querySelectorAll('tr:not(#table-no-data)');
        dataRows.forEach(row => row.remove());

        // Add new data rows
        data.forEach((item, index) => {
            const row = document.createElement('tr');
            
            const fecha = item.fecha || item.Fecha || 'N/A';
            const cliente = item.cliente || item.Nombre || item['Nombre del Cliente'] || item.Cliente || 'Sin nombre';
            const email = item.email || item['E-Mail'] || item.Email || 'No disponible';
            const telefono = item.telefono || item.Teléfono || item.Telefono || 'No disponible';
            const llamadas = item.cantidad_llamadas || item['Cant. Llamadas'] || item['Cantidad Total de Llamadas'] || item['Cantidad Llamadas'] || '0';

            row.innerHTML = `
                <td>${this.formatDate(fecha)}</td>
                <td>${cliente}</td>
                <td>${email}</td>
                <td>${telefono}</td>
                <td>${llamadas}</td>
                <td>
                    <button class="btn btn-warning btn-sm" onclick="app.sendReminder(${index})">
                        Enviar Recordatorio
                    </button>
                </td>
            `;
            
            tableBody.appendChild(row);
        });
    }

    async sendReminder(index) {
        if (!this.currentData[index]) {
            this.showMessage(document.getElementById('visualizacion-message'), 
                           'Error: datos del cliente no encontrados', 'danger');
            return;
        }

        const cliente = this.currentData[index];
        const messageDiv = document.getElementById('visualizacion-message');

        try {
            const response = await fetch('/api/send-reminder', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    fecha: cliente.fecha || cliente.Fecha,
                    cliente: cliente.cliente || cliente.Nombre || cliente['Nombre del Cliente'] || cliente.Cliente,
                    email: cliente.email || cliente['E-Mail'] || cliente.Email,
                    telefono: cliente.telefono || cliente.Teléfono || cliente.Telefono,
                    cantidad_llamadas: cliente.cantidad_llamadas || cliente['Cant. Llamadas'] || cliente['Cantidad Total de Llamadas'] || cliente['Cantidad Llamadas']
                })
            });

            const result = await response.json();

            if (result.success) {
                this.showMessage(messageDiv, result.message, 'success');
            } else {
                this.showMessage(messageDiv, result.error, 'danger');
            }

        } catch (error) {
            console.error('Error al enviar recordatorio:', error);
            this.showMessage(messageDiv, 'Error de conexión al enviar recordatorio', 'danger');
        }
    }

    refreshVisualization() {
        if (this.currentData && this.currentData.length > 0) {
            this.updateVisualization(this.currentData);
        }
    }

    formatDate(dateString) {
        if (!dateString || dateString === 'N/A') return 'N/A';
        
        try {
            // Handle different date formats
            let date;
            
            // If it's already in DD/MM/YYYY format, just return it
            if (dateString.match(/^\d{2}\/\d{2}\/\d{4}$/)) {
                return dateString;
            }
            
            // If it's in YYYY-MM-DD format (ISO), convert it
            if (dateString.match(/^\d{4}-\d{2}-\d{2}/)) {
                // Split the date and create a new Date object to avoid timezone issues
                const parts = dateString.split('-');
                date = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
            } else {
                date = new Date(dateString);
            }
            
            // Format as DD/MM/YYYY
            const day = date.getDate().toString().padStart(2, '0');
            const month = (date.getMonth() + 1).toString().padStart(2, '0');
            const year = date.getFullYear();
            
            return `${day}/${month}/${year}`;
        } catch (error) {
            return dateString;
        }
    }

    showMessage(container, message, type) {
        container.innerHTML = `
            <div class="alert alert-${type} alert-dismissible fade show" role="alert">
                ${message}
                <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
            </div>
        `;
        
        // Auto-hide success messages after 5 seconds
        if (type === 'success') {
            setTimeout(() => {
                const alert = container.querySelector('.alert');
                if (alert) {
                    const bsAlert = new bootstrap.Alert(alert);
                    bsAlert.close();
                }
            }, 5000);
        }
    }
}

// Initialize app when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    window.app = new LlamadasApp();
});
