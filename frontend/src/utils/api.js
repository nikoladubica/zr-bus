// API Routes
export const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

export const [LINES_ROUTES, LINES_LOCATIONS, LINES_LOCATIONS_DEPARTURES] = [
    `${API_URL}/lines-routes`,
    `${API_URL}/lines-locations`,
    `${API_URL}/lines-locations-departures`,
];

export const AUTH_LOGIN = `${API_URL}/auth/login`;
export const AUTH_PASSWORD = `${API_URL}/auth/password`;
export const AUTH_TWO_FACTOR = `${API_URL}/auth/2fa`;

export const LINES_API = `${API_URL}/lines`;
export const LOCATIONS_API = `${API_URL}/locations`;
export const LINES_LOCATIONS_API = `${API_URL}/lines-locations`;
export const DEPARTURES_API = `${API_URL}/lines-locations-departures`;

export const TIMETABLE = `${API_URL}/timetable`;
export const SUBURBAN_API = `${API_URL}/suburban`;

export const PUSH_KEY = `${API_URL}/push/key`;
export const PUSH_REMINDERS = `${API_URL}/push/reminders`;

export const LOGS_API = `${API_URL}/logs`;
export const REMINDER_FAILED = `${LOGS_API}/reminder-failed`;
export const VISITS_API = `${API_URL}/visits`;
export const VISIT_TIME = `${VISITS_API}/time`;

export const SURVEY_API = `${API_URL}/survey`;
export const OSM_API = `${API_URL}/osm`;

export const authFetch = (url, options = {}) => {
    const token = localStorage.getItem('auth_token');
    return fetch(url, {
        ...options,
        headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...(options.headers ?? {}),
        },
    });
};
