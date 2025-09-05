# Overview

This is a Spanish-language Flask web application for managing sales call data and debtor client tracking. The application provides three main functionalities: data entry for recording sales calls to debtor clients, filtering capabilities for data visualization, and a dashboard for viewing filtered results with analytics. The system integrates with n8n webhooks for data processing and workflow automation, making it part of a larger business process automation ecosystem.

# User Preferences

Preferred communication style: Simple, everyday language.

# System Architecture

## Frontend Architecture
The application uses a traditional server-side rendered architecture with Flask templates. The frontend is built with:
- Bootstrap 5 for responsive UI components and styling
- Chart.js for data visualization and analytics charts
- Vanilla JavaScript for interactive functionality and API communication
- Custom CSS with CSS variables for consistent theming

The UI is organized into three main tabs/sections using Bootstrap's tab component, separating data entry, filtering, and visualization functionalities for better user experience.

## Backend Architecture
Built on Flask (Python), the application follows a simple MVC pattern:
- Single main application file (`app.py`) handling all routes and business logic
- Template rendering for server-side HTML generation
- RESTful API endpoints for AJAX communication with the frontend
- Environment variable configuration for external service URLs

The architecture prioritizes simplicity and maintainability over complex separation of concerns, suitable for a focused business application.

## Data Processing Approach
Rather than implementing local data storage, the application acts as a data collection and visualization frontend that delegates processing to external workflows:
- Form submissions trigger n8n webhooks for data processing
- Filtering requests are sent to external services for query processing
- Data visualization relies on responses from external data sources

This approach separates data management concerns from the UI application, allowing for more flexible backend processing workflows.

## Integration Architecture
The application is designed as part of a larger business process ecosystem:
- Multiple n8n webhook endpoints handle different data operations (submission, filtering, reminders, sheet data)
- Environment variable configuration allows for easy deployment across different environments
- Webhook-based communication enables loose coupling with backend processing systems

# External Dependencies

## Core Framework Dependencies
- **Flask**: Python web framework for server-side application logic and routing
- **Pandas**: Data manipulation library for CSV export functionality
- **Requests**: HTTP library for external API communication

## Frontend Libraries (CDN-based)
- **Bootstrap 5**: CSS framework for responsive design and UI components
- **Chart.js**: JavaScript library for creating interactive charts and data visualizations
- **Google Fonts**: Typography resources (Montserrat and Roboto font families)

## External Service Integrations
- **n8n Webhooks**: Four different webhook endpoints for data operations:
  - Data submission webhook for call records
  - Filtering webhook for query processing
  - Reminder webhook for client notifications
  - Sheet data webhook for data retrieval
- **Google Drive**: Image hosting for company logo display

## Configuration Dependencies
- Environment variables for webhook URLs and session management
- Configurable client lists and application settings