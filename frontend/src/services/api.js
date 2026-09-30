import { auth } from "./firebase";


/* ============================================================
   BACKEND CONFIGURATION
============================================================ */

const API_BASE_URL =
    (
        import.meta.env.VITE_API_BASE_URL ||
        "http://localhost:8087/api"
    ).replace(/\/+$/, "");


/* ============================================================
   RESPONSE ERROR PARSER
============================================================ */

async function readResponseBody(response) {
    const contentType =
        response.headers.get("content-type") || "";

    /*
     * JSON response
     */
    if (contentType.includes("application/json")) {
        try {
            return await response.json();
        } catch {
            return null;
        }
    }

    /*
     * Plain-text / HTML response
     */
    try {
        const text = await response.text();

        return text
            ? { message: text }
            : null;

    } catch {
        return null;
    }
}


/* ============================================================
   ERROR MESSAGE EXTRACTION
============================================================ */

function extractErrorMessage(body, response) {

    if (body == null) {
        return `API ${response.status} ${response.statusText}`;
    }

    if (typeof body === "string") {
        return body;
    }

    /*
     * Spring Boot
     */
    if (typeof body.error === "string") {
        if (body.message) {
            return `${body.error}: ${body.message}`;
        }

        return body.error;
    }

    /*
     * FastAPI
     */
    if (typeof body.detail === "string") {
        return body.detail;
    }

    /*
     * Generic backend response
     */
    if (typeof body.message === "string") {
        return body.message;
    }

    if (typeof body.exception === "string") {
        return body.exception;
    }

    if (typeof body.cause === "string") {
        return body.cause;
    }

    /*
     * Validation errors / structured errors
     */
    if (body.errors) {
        return typeof body.errors === "string"
            ? body.errors
            : JSON.stringify(body.errors);
    }

    /*
     * Last resort
     */
    try {
        return JSON.stringify(body);
    } catch {
        return `API ${response.status} ${response.statusText}`;
    }
}


/* ============================================================
   GENERIC HTTP REQUEST
============================================================ */

async function request(path, options = {}) {

    let token = null;

    /*
     * Firebase authentication
     */
    try {

        token =
            auth?.currentUser
                ? await auth.currentUser.getIdToken()
                : null;

    } catch (error) {

        console.warn(
            "Unable to obtain Firebase token:",
            error
        );
    }


    const headers = {
        Accept: "application/json",
        ...(options.body !== undefined
            ? { "Content-Type": "application/json" }
            : {}),
        ...(options.headers || {}),
    };


    if (token) {
        headers.Authorization =
            `Bearer ${token}`;
    }


    /*
     * Network request
     */
    let response;

    try {

        response =
            await fetch(
                `${API_BASE_URL}${path}`,
                {
                    ...options,
                    headers,
                }
            );

    } catch (error) {

        throw new Error(
            `Unable to connect to Spring Boot backend.\n\n` +
            `Backend: ${API_BASE_URL}\n` +
            `Reason: ${error?.message || "Network error"}`
        );
    }


    /*
     * Read response
     */
    const body =
        await readResponseBody(response);


    /*
     * HTTP ERROR
     */
    if (!response.ok) {

        const message =
            extractErrorMessage(
                body,
                response
            );

        console.error(
            "Backend API error:",
            {
                url:
                    `${API_BASE_URL}${path}`,
                status:
                response.status,
                statusText:
                response.statusText,
                body,
            }
        );


        throw new Error(
            message
        );
    }


    return body;
}


/* ============================================================
   NETWORK
============================================================ */

export const getNetwork = () =>
    request("/network");


export const getNodes = () =>
    request("/nodes");


export const addNode = (node) =>
    request(
        "/nodes",
        {
            method: "POST",
            body: JSON.stringify(node),
        }
    );


/* ============================================================
   DELETE NODE
============================================================ */

export const deleteNode = (id) =>
    request(
        `/nodes/${encodeURIComponent(id)}`,
        {
            method: "DELETE",
        }
    );


/* ============================================================
   AI PREDICTION
============================================================ */

export const predictFaults = () =>
    request(
        "/ai/predict",
        {
            method: "POST",
        }
    );


/* ============================================================
   OPERATOR RECOVERY
============================================================ */

export const repairNode = (id) =>
    request(
        `/operator/repair/${encodeURIComponent(id)}`,
        {
            method: "POST",
        }
    );


/* ============================================================
   HISTORY
============================================================ */

export const getHistory = () =>
    request("/history");


/* ============================================================
   INCIDENTS
============================================================ */

export const getIncidents = () =>
    request("/incidents");


/* ============================================================
   RECOVERY
============================================================ */

export const getRecovery = () =>
    request("/recovery");


/* ============================================================
   ACTIVITY
============================================================ */

export const getActivity = () =>
    request("/activity");


/* ============================================================
   DASHBOARD
============================================================ */

export const getDashboard = () =>
    request("/dashboard");


/* ============================================================
   ANALYTICS
============================================================ */

export const getAnalytics = () =>
    request("/analytics");


/* ============================================================
   HEALTH
============================================================ */

export const getHealth = () =>
    request("/health");


/* ============================================================
   API OBJECT
============================================================ */

export const api = {

    baseUrl:
    API_BASE_URL,

    getNetwork,
    getNodes,
    addNode,
    deleteNode,

    predictFaults,

    repairNode,

    getHistory,
    getIncidents,
    getRecovery,

    getActivity,
    getDashboard,
    getAnalytics,

    getHealth,
};


export default api;